import { calcTotals, costingTotals, invoiceStatus, rowTotal } from './calc';
import { pad, todayStr, uid, round2, num } from './utils';

export const formatNo = (kind, n) => {
  if (kind === 'op') return `OP-${new Date().getFullYear()}-${pad(n)}`;
  if (kind === 'inv') return `INV-${pad(n)}`;
  if (kind === 'bill') return `BILL-${pad(n)}`;
  return String(n);
};

// Allocate the agreed selling price across days. Internal supplier rates stay in Costing.
export function customerRows(rows = [], total = 0) {
  const weights = rows.map((r) => Math.max(0, rowTotal(r)));
  const sum = weights.reduce((a, b) => a + b, 0);
  let allocated = 0;
  return rows.map((r, i) => {
    const price = i === rows.length - 1
      ? round2(total - allocated)
      : round2(sum ? total * weights[i] / sum : total / rows.length);
    allocated = round2(allocated + price);
    return { day: r.day, desc: r.desc, price };
  });
}

export function buildInvoice(costing, variant, { invoiceNo, billNo, dueDate, showBreakdown = true, notes = '' }) {
  const t = costingTotals(costing, variant);
  return {
    id: uid('inv'),
    invoiceNo,
    billNo,
    opNo: costing.opNo,
    token: costing.token,
    costingId: costing.id,
    variantLabel: variant.label,
    customer: costing.customer,
    phone: costing.phone,
    email: costing.email,
    travelFrom: costing.travelFrom,
    travelTo: costing.travelTo,
    adults: costing.adults,
    children: costing.children,
    rows: variant.rows.map((r) => ({ ...r })),
    businessType: costing.businessType || 'Inbound Dubai',
    destinationCountry: costing.destinationCountry || 'UAE',
    markup: variant.markup,
    ppBasis: costing.ppBasis || 'all',
    net: t.net,
    markupAmt: t.markupAmt,
    total: t.total,
    extras: t.extras,
    pp: t.pp,
    issueDate: todayStr(),
    dueDate,
    payments: [],
    paid: 0,
    status: 'Pending',
    showBreakdown,
    notes,
    createdAt: new Date().toISOString(),
  };
}

// Re-run the maths after the rows / markup / payments of an invoice changed.
export function recalcInvoice(inv) {
  if (inv.customerRows || inv.businessType === 'Outbound') {
    const paid = round2((inv.payments || []).reduce((s, p) => s + num(p.amount), 0));
    const next = { ...inv, paid };
    next.status = invoiceStatus(next);
    return next;
  }
  const t = calcTotals(inv.rows, inv.markup, inv.adults, inv.children, inv.ppBasis);
  const paid = round2((inv.payments || []).reduce((s, p) => s + num(p.amount), 0));
  const total = round2(t.total + num(inv.extras));
  const next = { ...inv, net: t.net, markupAmt: t.markupAmt, total, pp: round2(total / t.persons), paid };
  next.status = invoiceStatus(next);
  return next;
}
