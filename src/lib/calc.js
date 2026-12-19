import { num, round2, todayStr } from './utils';

// Row total = adult rate x adults + child rate x children (same as the Excel sheet)
// Printed under the customer quotation (PDF and Excel).
export const QUOTE_NOTES = [
  'All rates are subject to availability at the time of confirmation.',
  'Any additional services requested will be charged extra.',
];

// Rates may be typed as a sum, e.g. 200+200+2. Only digits, + - * / ( ) and dots are allowed.
export function evalAmount(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (!s || !/^[0-9.+\-*/()\s]+$/.test(s)) return 0;
  try {
    const result = Function('"use strict"; return (' + s + ');')();
    return Number.isFinite(result) ? round2(result) : 0;
  } catch (e) {
    return 0;
  }
}

// Row total = adult sum + child sum. Multiplications such as 75*3 are typed in the rate box.
export const rowTotal = (r) => round2(evalAmount(r.rate) + evalAmount(r.childRate));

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

// The hotel option ticked for the final price (first option if none is ticked).
export function pricedHotel(costing) {
  const list = costing.hotelOptions || [];
  return list.find((h) => h.id === costing.pricedHotelId) || list[0] || null;
}

// Hotel line: net rate + markup % + Tourism Dirham (flat, per stay).
export function hotelTotals(h) {
  if (!h) return { net: 0, markupAmt: 0, td: 0, total: 0, extraBedRate: 0 };
  const net = evalAmount(h.netRate);
  const markupAmt = round2((net * num(h.markup)) / 100);
  const td = evalAmount(h.td);
  return { net, markupAmt, td, total: round2(net + markupAmt + td), extraBedRate: evalAmount(h.extraBed) };
}

// Hotel, visa and extra beds added on top of the land package.
// One supplement line: rate per room per night x nights x rooms.
export function supplementTotal(s) {
  return round2(evalAmount(s.rate) * num(s.nights) * num(s.rooms));
}

// Hotel, visa, extra beds and supplements added on top of the land package.
export function extrasTotals(costing) {
  const h = hotelTotals(pricedHotel(costing));
  const visaAdult = round2(evalAmount(costing.visaAdult) * num(costing.adults));
  const visaChild = round2(evalAmount(costing.visaChild) * num(costing.children));
  const visa = round2(visaAdult + visaChild);
  const extraBed = round2(h.extraBedRate * num(costing.extraBeds));
  const supplements = round2((costing.supplements || []).reduce((s, x) => s + supplementTotal(x), 0));
  return { hotel: h.total, hotelDetail: h, visa, visaAdult, visaChild, extraBed, supplements, extras: round2(h.total + visa + extraBed + supplements) };
}

// Quote currency: AED, INR or USD. For INR and USD the rate is typed by staff (currency per 1 AED).
export const QUOTE_CURRENCIES = ['AED', 'INR', 'USD'];

export function quoteFx(costing) {
  const code = QUOTE_CURRENCIES.includes(costing.quoteCurrency) ? costing.quoteCurrency : 'AED';
  if (code === 'AED') return { code, rate: 1 };
  const typed = costing.fxRate ?? (code === 'INR' ? costing.inrRate : undefined);
  return { code, rate: evalAmount(typed) };
}

// Money text in the chosen currency, e.g. "INR 1,23,456.00" or "USD 1,234.00".
export function fmtCur(code, n) {
  return code + ' ' + Number(n || 0).toLocaleString(code === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Advance payment due before booking; defaults to 50% when not set.
export function advanceOf(costing, total) {
  const pct = costing.advancePct === undefined || costing.advancePct === '' ? 50 : num(costing.advancePct);
  return { pct, amount: round2((total * pct) / 100) };
}

// Whole-package price for each hotel option: land + that hotel + visa + its extra beds + supplements.
export function optionTotals(costing, t) {
  const beds = num(costing.extraBeds);
  return (costing.hotelOptions || []).map((h) => {
    const ht = hotelTotals(h);
    const hasPrice = ht.total > 0;
    const extraBed = round2(ht.extraBedRate * beds);
    const total = round2(t.landTotal + ht.total + t.visa + extraBed + t.supplements);
    return { ...h, hotelTotal: ht.total, extraBedTotal: extraBed, hasPrice, total: hasPrice ? total : 0, pp: hasPrice ? round2(total / t.persons) : 0 };
  });
}

export function costingTotals(costing, variant) {
  const e = extrasTotals(costing);
  const persons = Math.max(1, costing.ppBasis === 'adults' ? num(costing.adults) : num(costing.adults) + num(costing.children));
  let land;
  if (costing.businessType !== 'Outbound') land = calcTotals(variant.rows, variant.markup, costing.adults, costing.children, costing.ppBasis);
  else { const v = round2(num(variant.outboundFinal)); land = { net: v, markupAmt: 0, total: v }; }
  const total = round2(land.total + e.extras);
  return { net: land.net, markupAmt: land.markupAmt, landTotal: land.total, ...e, total, pp: round2(total / persons), persons };
}

export const newRow = (day = 'Day 1', pax = 2) => ({
  id: 'r_' + Math.random().toString(36).slice(2, 9),
  day,
  desc: '',
  rate: 0,
  pax,
  childRate: 0,
  childPax: 0,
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
