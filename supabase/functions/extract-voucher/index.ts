// Supabase Edge Function: reads a travel voucher (PDF or image) and returns its details as JSON.
// Deploy it once (see README "Vouchers"). The Anthropic key is stored as a secret, never in the website.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const PROMPT = `You read travel service vouchers (hotel, transfer, tour, flight, visa, insurance, restaurant).
Extract the details and reply with ONLY one JSON object, no other text, using these keys:
{
  "voucherType": one of "Hotel", "Transfer", "Tour", "Flight", "Visa", "Insurance", "Other",
  "supplierName": the company that issued the voucher,
  "country": the country where the service happens (English name, e.g. "United Arab Emirates", "Indonesia"),
  "opNo": any operation / booking / file number printed, or "",
  "token": any token or confirmation code printed, or "",
  "reference": the supplier's booking or voucher reference, or "",
  "customer": the lead guest name, or "",
  "pax": number of people as text, e.g. "2 adults, 1 child", or "",
  "serviceDate": start date as YYYY-MM-DD, or "",
  "serviceEndDate": end or check-out date as YYYY-MM-DD, or "",
  "amount": total amount as a number, or 0,
  "currency": currency code, e.g. "AED", or "",
  "description": short description of the service (hotel name and room, pickup and drop-off, tour name)
}
Use "" or 0 when something is not shown. Do not guess.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  try {
    const { mediaType, data } = await req.json();
    const key = Deno.env.get('ANTHROPIC_API_KEY');
    if (!key) return json({ error: 'The Anthropic key is not set on the server yet (ANTHROPIC_API_KEY).' }, 500);
    if (!data || !mediaType) return json({ error: 'No file received.' }, 400);

    const fileBlock = mediaType === 'application/pdf'
      ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } }
      : { type: 'image', source: { type: 'base64', media_type: mediaType, data } };

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-5-5',
        max_tokens: 1200,
        messages: [{ role: 'user', content: [fileBlock, { type: 'text', text: PROMPT }] }],
      }),
    });
    const reply = await res.json();
    if (!res.ok) return json({ error: reply?.error?.message || 'The AI service did not answer.' }, 502);

    const text = (reply.content || []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('');
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return json({ error: 'The AI could not read this voucher.' }, 422);
    return json(JSON.parse(match[0]));
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
