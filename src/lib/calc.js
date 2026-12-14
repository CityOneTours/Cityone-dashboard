import { num, round2, todayStr } from './utils';

// Row total = rate per adult x number of pax   (same as the Excel sheet)
export const rowTotal = (r) => round2(num(r.rate) * num(r.pax));

/**
 * Same maths as the Excel costing sheet:
 *   NET            = sum of all row totals
 *   Markup amount  = NET x markup%
 *   Total package  = NET + markup
 *   PP             = Total package / persons
 */
export function calcTotals(rows = [], markup = 0, adults = 1, children = 0, basis = 'all') {
  const net = round2(rows.reduce((s, r) => s + rowTotal(r), 0));
  const markupAmt = round2((net * num(markup)) / 100);
  const total = round2(net + markupAmt);
  const persons = Math.max(1, basis === 'adults' ? num(adults) : num(adults) + num(children));
  const pp = round2(total / persons);
  return { net, markupAmt, total, pp, persons };
}

export function costingTotals(costing, variant) {
  if (costing.businessType !== 'Outbound') return calcTotals(variant.rows, variant.markup, costing.adults, costing.children, costing.ppBasis);
  const total = round2(num(variant.outboundFinal));
  const persons = Math.max(1, costing.ppBasis === 'adults' ? num(costing.adults) : num(costing.adults) + num(costing.children));
  return { net: total, markupAmt: 0, total, pp: round2(total / persons), persons };
}

export const newRow = (day = 'Day 1', pax = 2) => ({
  id: 'r_' + Math.random().toString(36).slice(2, 9),
  day,
  desc: '',
  rate: 0,
  pax,
});

export const invoiceStatus = (inv) => {
  const paid = num(inv.paid);
  if (paid >= num(inv.total) && num(inv.total) > 0) return 'Paid';
  if (paid > 0) return 'Partially Paid';
  return 'Pending';
};

export const invoiceBalance = (inv) => Math.max(0, round2(num(inv.total) - num(inv.paid)));

export const isOverdue = (inv) =>
  inv.status !== 'Paid' && !!inv.dueDate && inv.dueDate < todayStr();

export const paymentStatusOfOps = (invStatus) => invStatus; // Paid | Partially Paid | Pending

export const VEHICLE_TYPES = ['5 Seater', '7 Seater', '12 Seater', '15 Seater', '25 Seater', '45 Seater Coach'];
export const OPS_STATUS = ['Upcoming', 'In Progress', 'Completed', 'Payment Pending'];
export const PAY_STATUS = ['Pending', 'Partially Paid', 'Paid'];
