import { supabase } from './supabase';

export const VOUCHER_TYPES = ['Hotel', 'Transfer', 'Tour', 'Flight', 'Visa', 'Insurance', 'Other'];
export const VOUCHER_STATUS = ['Reading', 'Ready', 'Check details'];
export const CITYONE_LOGO = '/cityone-logo.jpg';

// Sends the file to the AI reader (Supabase Edge Function) and returns clean fields.
export async function readVoucher(file, dataUrl) {
  const data = dataUrl.split(',')[1];
  const { data: out, error } = await supabase.functions.invoke('extract-voucher', { body: { mediaType: file.type, data } });
  if (error) throw new Error(error.message || 'The voucher reader is not available.');
  if (out?.error) throw new Error(out.error);
  return {
    voucherType: VOUCHER_TYPES.includes(out.voucherType) ? out.voucherType : 'Other',
    supplierName: out.supplierName || '',
    country: out.country || '',
    opNo: out.opNo || '',
    token: out.token || '',
    reference: out.reference || '',
    customer: out.customer || '',
    pax: out.pax || '',
    serviceDate: out.serviceDate || '',
    serviceEndDate: out.serviceEndDate || '',
    amount: Number(out.amount) || 0,
    currency: out.currency || 'AED',
    description: out.description || '',
  };
}

// Finds the booking this voucher belongs to, by operation number or token.
export function findBooking(db, opNo, token) {
  const o = String(opNo || '').trim().toLowerCase();
  const t = String(token || '').trim().toLowerCase();
  if (!o && !t) return null;
  return (db.confirmed || []).find((c) =>
    (o && String(c.opNo || '').toLowerCase() === o) || (t && String(c.token || '').toLowerCase() === t)
  ) || null;
}

// Opens the original uploaded file in a new tab (works for PDFs and images).
export function openOriginal(v) {
  if (!v.fileData) return;
  const [head, b64] = v.fileData.split(',');
  const type = head.match(/data:(.*?);/)?.[1] || 'application/octet-stream';
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  window.open(url, '_blank', 'noopener');
}

export const voucherNo = (v) => `VCH-${String(v.id || '').replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase()}`;
