/**
 * DELIVERY HOOK
 * ------------------------------------------------------------------
 * The reminder engine (src/lib/reminders.js) calls deliver() whenever a
 * reminder becomes due or the user clicks "Send now".
 *
 * Right now it only SIMULATES delivery (so the demo works without a server).
 * When you connect a backend, replace the body with a real call, e.g.
 *
 *   await fetch('/api/reminders/send', {
 *     method: 'POST',
 *     headers: { 'Content-Type': 'application/json' },
 *     body: JSON.stringify(reminder),
 *   });
 *
 * and let your server send the email (SendGrid / SES / SMTP), SMS (Twilio /
 * MSG91) or WhatsApp Business message.
 *
 * Because a browser tab cannot run in the background when it is closed,
 * scheduled reminders should ALSO be triggered by a server-side cron job in
 * production. See README.md ("Going live").
 */
export function deliver(reminder) {
  const needsContact = (reminder.channels || []).some((c) => ['Email', 'SMS', 'WhatsApp'].includes(c));
  if (needsContact && !reminder.recipientContact) {
    return { ok: false, error: 'No email / phone number on record' };
  }
  return { ok: true };
}
