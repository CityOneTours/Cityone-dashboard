import { addDays, fmtDate, nowLocal, todayStr, uid, num } from './utils';
import { deliver } from './notify';

export const REMINDER_TYPES = [
  'Payment Due',
  'Before Due Date',
  'On Due Date',
  'After Due Date',
  'Follow-up',
  'Pickup Alert',
  'Morning Pickups',
  'Custom',
];
export const RECIPIENT_ROLES = ['Customer', 'Admin', 'Operator', 'Driver', 'Ops Staff'];
export const CHANNELS = ['Notification', 'Email', 'SMS', 'WhatsApp'];
export const PENDING = ['Scheduled', 'Rescheduled'];

export const toLocalInput = (d) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

const money = (settings, n) =>
  `${settings.currency?.code || ''} ${num(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`.trim();

export const makeReminder = (o) => ({
  id: uid('rem'),
  key: '',
  type: 'Custom',
  refType: 'manual',
  refId: '',
  opNo: '',
  token: '',
  customer: '',
  recipientRole: 'Customer',
  recipientName: '',
  recipientContact: '',
  channels: ['Notification'],
  message: '',
  scheduledAt: nowLocal(),
  status: 'Scheduled',
  sentAt: null,
  createdBy: 'auto',
  createdAt: new Date().toISOString(),
  ...o,
});

// ---------- builders (return reminder objects, they do not touch the database) ----------
export function buildInvoiceReminders(inv, db) {
  const s = db.settings.reminders || {};
  if (s.enabled === false || !inv.dueDate) return [];
  const now = nowLocal();
  const out = [];
  const bal = money(db.settings, num(inv.total) - num(inv.paid));
  const add = (type, date, time, role, name, contact, channels, message) => {
    const scheduledAt = `${date}T${time}`;
    if (scheduledAt < now) return; // never create reminders in the past
    out.push(
      makeReminder({
        key: `inv:${inv.id}:${type}:${role}`,
        type,
        refType: 'invoice',
        refId: inv.id,
        opNo: inv.opNo,
        token: inv.token,
        customer: inv.customer,
        recipientRole: role,
        recipientName: name,
        recipientContact: contact,
        channels,
        scheduledAt,
        message,
      })
    );
  };
  const due = inv.dueDate;
  const before = addDays(due, -(s.daysBefore ?? 3));
  const after = addDays(due, s.daysAfter ?? 2);
  const contact = inv.email || inv.phone || '';
  const cc = ['Email', 'WhatsApp'];
  add('Before Due Date', before, '10:00', 'Customer', inv.customer, contact, cc,
    `Hi ${inv.customer}, a friendly reminder: invoice ${inv.invoiceNo} (${bal} pending) is due on ${fmtDate(due)}. Token: ${inv.token}.`);
  add('On Due Date', due, '09:00', 'Customer', inv.customer, contact, cc,
    `Hi ${inv.customer}, invoice ${inv.invoiceNo} (${bal}) is due today. Please share your payment confirmation. Token: ${inv.token}.`);
  add('After Due Date', after, '10:00', 'Customer', inv.customer, contact, cc,
    `Hi ${inv.customer}, invoice ${inv.invoiceNo} (${bal}) is now overdue. Please arrange payment at the earliest. Token: ${inv.token}.`);
  add('On Due Date', due, '09:00', 'Admin', 'Admin', '', ['Notification', 'Email'],
    `Invoice ${inv.invoiceNo} for ${inv.customer} (${bal}) is due today. Op ${inv.opNo}.`);
  add('After Due Date', after, '10:00', 'Admin', 'Admin', '', ['Notification', 'Email'],
    `Overdue payment: ${inv.invoiceNo} from ${inv.customer} (${bal}). Op ${inv.opNo}.`);
  add('On Due Date', due, '09:00', 'Operator', 'Operations team', '', ['Notification'],
    `Payment due today for ${inv.customer} (${inv.opNo}). Please follow up.`);
  return out;
}

export function buildOpsReminders(row, db) {
  const s = db.settings.reminders || {};
  if (s.enabled === false || !row.date || !row.pickupTime) return [];
  const t = new Date(`${row.date}T${row.pickupTime}:00`);
  if (isNaN(t)) return [];
  t.setMinutes(t.getMinutes() - (s.pickupLeadMin ?? 60));
  const scheduledAt = toLocalInput(t);
  if (scheduledAt < nowLocal()) return [];
  const message = `Pickup at ${row.pickupTime}: ${row.clientName} (${row.adults}A/${row.children}C) from ${row.pickupPoint || 'TBC'} to ${row.dropPoint || 'TBC'}. ${row.service || ''} Vehicle: ${row.vehicleType || 'TBC'}. Op ${row.opNo}.`;
  const base = { type: 'Pickup Alert', refType: 'ops', refId: row.id, opNo: row.opNo, token: row.token, customer: row.clientName, scheduledAt, message };
  const out = [];
  if (row.driverName)
    out.push(makeReminder({ ...base, key: `ops:${row.id}:pickup:Driver`, recipientRole: 'Driver', recipientName: row.driverName, recipientContact: row.driverContact, channels: ['SMS', 'WhatsApp'] }));
  if (row.opsStaff)
    out.push(makeReminder({ ...base, key: `ops:${row.id}:pickup:Ops`, recipientRole: 'Ops Staff', recipientName: row.opsStaff, recipientContact: '', channels: ['Notification'] }));
  return out;
}

export function digestMessage(db, date, role, name) {
  let rows = db.operations.filter((o) => o.date === date);
  if (role === 'Driver') rows = rows.filter((o) => o.driverName === name);
  if (role === 'Ops Staff') rows = rows.filter((o) => o.opsStaff === name);
  rows = [...rows].sort((a, b) => (a.pickupTime || '99').localeCompare(b.pickupTime || '99'));
  if (!rows.length) return `Good morning ${name}! No services are scheduled for ${fmtDate(date)}.`;
  const list = rows.slice(0, 6).map((o) => `${o.pickupTime || '--:--'} ${o.clientName} — ${o.service}`).join('; ');
  return `Good morning ${name}! ${rows.length} service(s) today (${fmtDate(date)}): ${list}${rows.length > 6 ? '…' : ''}`;
}

export function buildDigests(db, dates) {
  const s = db.settings.reminders || {};
  if (s.enabled === false) return [];
  const now = nowLocal();
  const out = [];
  [...new Set(dates)].filter(Boolean).forEach((date) => {
    const scheduledAt = `${date}T${s.morningTime || '07:00'}`;
    if (scheduledAt < now) return;
    const rows = db.operations.filter((o) => o.date === date);
    const mkd = (role, name, contact, channels) =>
      makeReminder({
        key: `digest:${date}:${role}:${name}`,
        type: 'Morning Pickups',
        refType: 'digest',
        refId: date,
        recipientRole: role,
        recipientName: name,
        recipientContact: contact,
        channels,
        scheduledAt,
        message: '(built when sent)',
      });
    out.push(mkd('Admin', 'Admin', '', ['Notification', 'Email']));
    [...new Set(rows.map((r) => r.opsStaff).filter(Boolean))].forEach((n) => out.push(mkd('Ops Staff', n, '', ['Notification'])));
    const drivers = new Map();
    rows.forEach((r) => r.driverName && drivers.set(r.driverName, r.driverContact));
    drivers.forEach((c, n) => out.push(mkd('Driver', n, c, ['SMS', 'WhatsApp'])));
  });
  return out;
}

// ---------- engine (pure functions: take a db, return a new db) ----------
// Same key on every computer gives the same id, so a notification is never saved twice.
const mkNotification = (key, title, body, link, tone = 'info') => ({
  id: 'ntf_' + key,
  key,
  userId: '',
  title,
  body,
  link,
  tone,
  readBy: [],
  at: new Date().toISOString(),
});

export function dispatchReminder(d, rem) {
  const message = rem.refType === 'digest' ? digestMessage(d, rem.refId, rem.recipientRole, rem.recipientName) : rem.message;
  const res = deliver({ ...rem, message });
  const at = new Date().toISOString();
  const status = res.ok ? 'Sent' : 'Failed';
  const log = {
    id: uid('log'),
    reminderId: rem.id,
    at,
    type: rem.type,
    recipientRole: rem.recipientRole,
    recipient: rem.recipientName,
    contact: rem.recipientContact,
    channels: rem.channels,
    opNo: rem.opNo,
    status,
    error: res.error || '',
    message,
  };
  const ntf = mkNotification(
    `sent:${rem.id}:${at}`,
    `${rem.type} → ${rem.recipientName || rem.recipientRole}`,
    res.ok ? message : `Could not deliver: ${res.error}`,
    '/reminders',
    res.ok ? 'info' : 'danger'
  );
  return {
    ...d,
    reminders: d.reminders.map((r) => (r.id === rem.id ? { ...r, message, status, sentAt: at } : r)),
    reminderLog: [log, ...d.reminderLog].slice(0, 500),
    notifications: [ntf, ...d.notifications].slice(0, 60),
  };
}

function dailyAlerts(d) {
  const today = todayStr();
  const soon = addDays(today, 2);
  let notifications = d.notifications;
  const seen = new Set(notifications.map((n) => n.key));
  const add = (n) => {
    if (seen.has(n.key)) return;
    seen.add(n.key);
    notifications = [n, ...notifications];
  };
  d.invoices.forEach((inv) => {
    if (inv.status === 'Paid' || !inv.dueDate) return;
    const bal = money(d.settings, num(inv.total) - num(inv.paid));
    if (inv.dueDate < today)
      add(mkNotification(`ovd:${inv.id}:${today}`, 'Payment overdue', `${inv.customer} · ${inv.invoiceNo} · ${bal} was due ${fmtDate(inv.dueDate)}`, '/invoices', 'danger'));
    else if (inv.dueDate <= soon)
      add(mkNotification(`soon:${inv.id}:${today}`, 'Payment due soon', `${inv.customer} · ${inv.invoiceNo} · ${bal} due ${fmtDate(inv.dueDate)}`, '/invoices', 'warn'));
  });
  return notifications === d.notifications ? d : { ...d, notifications: notifications.slice(0, 60) };
}

// Called every 20 s while the dashboard is open.
export function runDue(d) {
  const now = nowLocal();
  let next = d;
  const due = d.reminders.filter((r) => PENDING.includes(r.status) && r.scheduledAt <= now);
  due.forEach((r) => {
    if (r.refType === 'invoice') {
      const inv = next.invoices.find((i) => i.id === r.refId);
      if (!inv || inv.status === 'Paid') {
        next = { ...next, reminders: next.reminders.map((x) => (x.id === r.id ? { ...x, status: 'Cancelled' } : x)) };
        return;
      }
    }
    next = dispatchReminder(next, r);
  });
  return dailyAlerts(next);
}
