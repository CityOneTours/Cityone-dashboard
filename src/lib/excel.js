import * as XLSX from 'xlsx';
import { blankOpsRow, OPS_COLUMNS } from './ops';
import { advanceOf, calcTotals, costingTotals, evalAmount, OPS_STATUS, optionTotals, PAY_STATUS, pricedHotel, QUOTE_NOTES, quoteFx, rowTotal, VEHICLE_TYPES } from './calc';
import { fmtDate, num, round2, toISODate, todayStr } from './utils';

const save = (wb, name) => XLSX.writeFile(wb, name);
const safeSheet = (s) => String(s).replace(/[\[\]:*?/\\]/g, ' ').slice(0, 31) || 'Sheet';

/* ------------------------------------------------------------------ */
/* Generic table export (destinations, enquiries, hotels ...)           */
/* ------------------------------------------------------------------ */
export function exportSheet(name, cols, rows, db) {
  const aoa = [cols.map((c) => c.label), ...rows.map((r) => cols.map((c) => (c.get ? c.get(r, db) : r[c.key] ?? '')))];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = cols.map((c) => ({ wch: Math.max(12, c.label.length + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, safeSheet(name));
  save(wb, `${name}-${todayStr()}.xlsx`);
}

/* ------------------------------------------------------------------ */
/* Costing  ->  Excel (same layout as the manual sheet, with formulas)  */
/* ------------------------------------------------------------------ */
// Hotel options and the customer notes printed under the costing.
function extraBlocks(costing, t) {
  const opts = optionTotals(costing, t);
  const out = [];
  if (opts.length) out.push([], ['HOTEL OPTIONS'], ['Hotel', 'Category', 'Room type / notes', 'Check-in', 'Check-out', 'Package total (AED)', 'Per person (AED)'], ...opts.map((h) => [h.hotel || '', h.category || '', h.note || '', h.checkIn || '14:00', h.checkOut || '11:59 (next day)', h.hasPrice ? h.total : '-', h.hasPrice ? h.pp : '-']));
  out.push([], ['IMPORTANT NOTES'], ...QUOTE_NOTES.map((n) => ['', n]));
  return out;
}

// [label, amount] lines for the price breakdown; the final price is always last.
function priceLines(costing, t) {
  const h = pricedHotel(costing);
  const fx = quoteFx(costing);
  const adv = advanceOf(costing, t.total);
  const lines = [];
  if (t.hotel > 0) lines.push(['Hotel – ' + (h?.hotel || 'accommodation') + ' (incl. tourism dirham)', t.hotel]);
  if (t.visaAdult > 0) lines.push([`Visa - adults (${costing.adults})`, t.visaAdult]);
  if (t.visaChild > 0) lines.push([`Visa - children (${costing.children})`, t.visaChild]);
  if (t.extraBed > 0) lines.push(['Extra bed', t.extraBed]);
  if (t.supplements > 0) lines.push(['Supplements', t.supplements]);
  lines.push(['Per person', t.pp]);
  lines.push(['FINAL PACKAGE PRICE (AED)', t.total]);
  if (fx.code !== 'AED') lines.push(['Final package price in ' + fx.code + ' (1 AED = ' + fx.rate + ' ' + fx.code + ')', round2(t.total * fx.rate)]);
  if (adv.pct > 0) lines.push(['Advance before booking (' + adv.pct + '%) in ' + fx.code, round2(adv.amount * fx.rate)]);
  return lines;
}

function costingSheet(costing, variant) {
  const t = costingTotals(costing, variant);
  const travel = fmtDate(costing.travelFrom) + ' to ' + fmtDate(costing.travelTo);
  if (costing.businessType === 'Outbound') {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Operation No', costing.opNo], ['Customer', costing.customer], ['Destination country', costing.destinationCountry || ''],
      ['Travel dates', travel], [],
      ['Day', 'Service description'], ...variant.rows.map((r) => [r.day, r.desc]), [],
      ['Land package (AED)', t.landTotal],
      ...priceLines(costing, t),
      ...extraBlocks(costing, t),
    ]);
    ws['!cols'] = [{ wch: 25 }, { wch: 65 }, { wch: 30 }];
    return ws;
  }
  const rows = variant.rows;
  const head = [
    ['Operation No', costing.opNo, '', 'Token No', costing.token],
    ['Customer', costing.customer, '', 'Contact', costing.phone || ''],
    ['Travel dates', travel, '', 'Package', variant.label],
    ['Adults', num(costing.adults), '', 'Children', num(costing.children)],
    [],
    ['Day', 'Service Description', 'Adult Rate', 'Child Rate', 'Total'],
  ];
  const start = head.length; // 0-based index of first data row
  const body = rows.map((r) => [r.day, r.desc, evalAmount(r.rate), evalAmount(r.childRate), rowTotal(r)]);
  const first = start + 1; // excel row number of first data row
  const last = start + rows.length;
  const netRow = last + 2; // excel row of the NET line
  const aoa = [
    ...head,
    ...body,
    [],
    ['', 'Total Land Package (NET)', '', '', t.net],
    ['', 'Markup %', '', '', num(variant.markup)],
    ['', 'Markup Amount', '', '', t.markupAmt],
    ['', 'Land package with markup', '', '', t.landTotal],
    ...priceLines(costing, t).map((l) => ['', l[0], '', '', l[1]]),
    ['', costing.ppBasis === 'adults' ? 'Persons (adults only)' : 'Persons (adults + children)', '', '', t.persons],
    ['', 'Per Person Price (PP)', '', '', t.pp],
    ...extraBlocks(costing, t),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  // Typed sums such as 450+350*2 are written as Excel formulas so the sheet shows the same working.
  const sumFormula = (raw) => {
    const s = String(raw ?? '').replace(/,/g, '').trim();
    return /[+\-*/()]/.test(s) && /^[0-9.+\-*/()\s]+$/.test(s) ? s : null;
  };
  rows.forEach((r, i) => {
    const n = first + i;
    const fa = sumFormula(r.rate);
    if (fa) ws['C' + n] = { t: 'n', v: evalAmount(r.rate), f: fa };
    const fc = sumFormula(r.childRate);
    if (fc) ws['D' + n] = { t: 'n', v: evalAmount(r.childRate), f: fc };
    ws['E' + n] = { t: 'n', v: rowTotal(r), f: 'C' + n + '+D' + n };
  });
  if (rows.length) ws['E' + netRow] = { t: 'n', v: t.net, f: 'SUM(E' + first + ':E' + last + ')' };
  ws['!cols'] = [{ wch: 10 }, { wch: 56 }, { wch: 14 }, { wch: 14 }, { wch: 16 }];
  return ws;
}

export function exportCosting(costing, variantId) {
  const wb = XLSX.utils.book_new();
  const list = variantId ? costing.variants.filter((v) => v.id === variantId) : costing.variants;
  list.forEach((v) => XLSX.utils.book_append_sheet(wb, costingSheet(costing, v), safeSheet(v.label)));
  save(wb, `Costing-${costing.opNo}-${costing.customer.replace(/\s+/g, '_')}.xlsx`);
}

/* ------------------------------------------------------------------ */
/* Invoice -> Excel                                                    */
/* ------------------------------------------------------------------ */
export function exportInvoice(inv, settings) {
  const c = settings.contact || {};
  const code = settings.currency?.code || '';
  const aoa = [
    [c.company || settings.siteName],
    [c.address || ''],
    [`${c.phone || ''}  ${c.email || ''}`],
    [],
    ['INVOICE'],
    ['Invoice No', inv.invoiceNo, '', 'Bill No', inv.billNo],
    ['Operation No', inv.opNo, '', 'Token No', inv.token],
    ['Issue date', fmtDate(inv.issueDate), '', 'Due date', fmtDate(inv.dueDate)],
    [],
    ['Bill to', inv.customer],
    ['Contact', `${inv.phone || ''} ${inv.email || ''}`],
    ['Travel dates', `${fmtDate(inv.travelFrom)} to ${fmtDate(inv.travelTo)}`],
    ['Travellers', `${inv.adults} adult(s), ${inv.children} child(ren)`],
    [],
    ['Day', 'Description', `Rate Per Adult (${code})`, 'No. of Pax', `Total (${code})`],
  ];
  if (inv.showBreakdown) inv.rows.forEach((r) => aoa.push([r.day, r.desc, evalAmount(r.rate), num(r.pax), rowTotal(r)]));
  else aoa.push(['', `${inv.variantLabel} — land package`, '', '', inv.net]);
  aoa.push(
    [],
    ['', 'Total Land Package (NET)', '', '', inv.net],
    ['', `Markup ${inv.markup}%`, '', '', inv.markupAmt],
    ['', 'Total Package with Markup', '', '', inv.total],
    ['', 'Per Person Price (PP)', '', '', inv.pp],
    ['', 'Amount received', '', '', inv.paid],
    ['', 'Balance due', '', '', Math.max(0, inv.total - inv.paid)],
    ['', 'Status', '', '', inv.status]
  );
  if (inv.payments?.length) {
    aoa.push([], ['Payments received'], ['Date', 'Method', 'Reference', '', 'Amount']);
    inv.payments.forEach((p) => aoa.push([fmtDate(p.date), p.method, p.ref, '', num(p.amount)]));
  }
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 14 }, { wch: 56 }, { wch: 20 }, { wch: 12 }, { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Invoice');
  save(wb, `${inv.invoiceNo}-${inv.customer.replace(/\s+/g, '_')}.xlsx`);
}

/* ------------------------------------------------------------------ */
/* Daily operations export / import                                     */
/* ------------------------------------------------------------------ */
const opsCell = (r, key) => {
  if (key === 'pax') return `${r.adults ?? 0} / ${r.children ?? 0}`;
  if (key === 'date') return r.date ? fmtDate(r.date) : '';
  return r[key] ?? '';
};

export function exportOps(rows, label = 'All') {
  const aoa = [OPS_COLUMNS.map((c) => c.label), ...rows.map((r) => OPS_COLUMNS.map((c) => opsCell(r, c.key)))];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = OPS_COLUMNS.map((c) => ({ wch: Math.max(14, c.label.length + 2) }));
  ws['!cols'][OPS_COLUMNS.findIndex((c) => c.key === 'service')] = { wch: 42 };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Daily Operations');
  save(wb, `Daily-Operations-${label}.xlsx`);
}

export function downloadOpsTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([OPS_COLUMNS.map((c) => c.label), [todayStr(), 'OP-2026-1000', 'TKN-ABC123', 'Client name', '2 / 0', 'Desert safari', '15:00', 'Hotel', 'Camp', '15:30', '+971 50 000 0000', '7 Seater', 'Driver name', '', 'Supplier', '', 'PVT', 200, 260, 'Pending', 'Ops name', 'Sales name', '', '', '', 'Upcoming']]);
  ws['!cols'] = OPS_COLUMNS.map((c) => ({ wch: Math.max(14, c.label.length + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Daily Operations');
  save(wb, 'Daily-Operations-import-template.xlsx');
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const ALIASES = {
  date: ['date', 'servicedate', 'tourdate'],
  opNo: ['operationnumber', 'operationno', 'opno', 'opnumber', 'operation', 'opsno'],
  token: ['tokennumber', 'tokenno', 'token'],
  clientName: ['clientname', 'client', 'guestname', 'customer', 'customername'],
  pax: ['adultschild', 'adultchild', 'pax', 'adultschildren'],
  service: ['serviceremarks', 'service', 'tour', 'tourname', 'servicename'],
  pickupTime: ['pickuptime', 'pickup'],
  pickupPoint: ['pickuppoint', 'pickuplocation'],
  dropPoint: ['droppoint', 'droplocation', 'drop'],
  tourTime: ['tourtime'],
  clientContact: ['clientcontact', 'contact', 'clientphone', 'phone', 'mobile'],
  vehicleType: ['vehicletype', 'vehicle', 'seater'],
  driverName: ['drivername', 'driver'],
  driverContact: ['drivercontact', 'driverphone', 'drivermobile'],
  supplier: ['suppliername', 'supplier'],
  flight: ['flightdetails', 'flight'],
  sicPvt: ['sicpvt', 'sic', 'pvt', 'tourtype'],
  supplierCost: ['suppliercost', 'cost'],
  saleAmount: ['saleamount', 'sale', 'sellingprice'],
  paymentStatus: ['paymentstatus', 'payment'],
  opsStaff: ['opsstaff', 'operator', 'opsperson'],
  salesStaff: ['salesstaff', 'salesperson', 'sales'],
  invoiceNo: ['invoicenumber', 'invoiceno', 'invoice'],
  billNo: ['billnumber', 'billno', 'bill'],
  notes: ['remarks', 'notes', 'remark'],
  status: ['status'],
};

const toDate = (v) => {
  if (v == null || v === '') return '';
  if (v instanceof Date) return toISODate(new Date(v.getTime() + 12 * 3600 * 1000)); // +12h avoids timezone drift
  if (typeof v === 'number') return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000).toISOString().slice(0, 10);
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(s);
  return isNaN(d) ? '' : toISODate(d);
};

const toTime = (v) => {
  if (v == null || v === '') return '';
  const hm = (h, m) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  if (v instanceof Date) return hm(v.getHours(), Math.round(v.getMinutes() + v.getSeconds() / 60) % 60);
  if (typeof v === 'number') {
    const mins = Math.round((v % 1) * 24 * 60);
    return hm(Math.floor(mins / 60) % 24, mins % 60);
  }
  const s = String(v).trim().toLowerCase();
  const m = s.match(/(\d{1,2})[:.](\d{2})\s*(am|pm)?/) || s.match(/(\d{1,2})\s*(am|pm)/);
  if (!m) return '';
  let h = parseInt(m[1], 10);
  const min = m[2] && /^\d+$/.test(m[2]) ? parseInt(m[2], 10) : 0;
  const ap = m[3] || (m[2] && /am|pm/.test(m[2]) ? m[2] : '');
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  return hm(h, min);
};

const pick = (list, v, fallback) => list.find((x) => x.toLowerCase() === String(v ?? '').trim().toLowerCase()) || fallback;
const toVehicle = (v) => {
  const s = String(v ?? '').trim();
  if (!s) return '';
  const n = s.match(/\d+/)?.[0];
  return VEHICLE_TYPES.find((x) => n && x.startsWith(n + ' ')) || s;
};

export async function parseOpsFile(file, db) {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const grid = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  const hIdx = grid.findIndex((row) => row.filter((c) => Object.values(ALIASES).some((a) => a.includes(norm(c)))).length >= 3);
  if (hIdx < 0) throw new Error('Could not find the header row. Please use the import template.');
  const colMap = {};
  grid[hIdx].forEach((h, i) => {
    const key = Object.keys(ALIASES).find((k) => ALIASES[k].includes(norm(h)));
    if (key && colMap[key] == null) colMap[key] = i;
  });
  const out = [];
  let skipped = 0;
  grid.slice(hIdx + 1).forEach((row) => {
    const g = (k) => (colMap[k] != null ? row[colMap[k]] : '');
    const date = toDate(g('date'));
    const client = String(g('clientName') || '').trim();
    if (!date && !client) return void (row.some((c) => c !== '') && skipped++);
    const paxStr = String(g('pax') ?? '');
    const pm = paxStr.match(/(\d+)\D+(\d+)/);
    const adults = pm ? +pm[1] : parseInt(paxStr, 10) || 0;
    const children = pm ? +pm[2] : 0;
    const driverName = String(g('driverName') || '').trim();
    const drv = db.drivers.find((d) => d.name.toLowerCase() === driverName.toLowerCase());
    out.push(
      blankOpsRow({
        date,
        opNo: String(g('opNo') || '').trim(),
        token: String(g('token') || '').trim(),
        clientName: client,
        adults,
        children,
        service: String(g('service') || '').trim(),
        pickupTime: toTime(g('pickupTime')),
        pickupPoint: String(g('pickupPoint') || '').trim(),
        dropPoint: String(g('dropPoint') || '').trim(),
        tourTime: toTime(g('tourTime')),
        clientContact: String(g('clientContact') || '').trim(),
        vehicleType: toVehicle(g('vehicleType')),
        driverId: drv?.id || '',
        driverName,
        driverContact: String(g('driverContact') || '').trim() || drv?.contact || '',
        supplier: String(g('supplier') || '').trim(),
        flight: String(g('flight') || '').trim(),
        sicPvt: /sic/i.test(String(g('sicPvt'))) ? 'SIC' : 'PVT',
        supplierCost: num(g('supplierCost')),
        saleAmount: num(g('saleAmount')),
        paymentStatus: pick(PAY_STATUS, g('paymentStatus'), 'Pending'),
        opsStaff: String(g('opsStaff') || '').trim(),
        salesStaff: String(g('salesStaff') || '').trim(),
        invoiceNo: String(g('invoiceNo') || '').trim(),
        billNo: String(g('billNo') || '').trim(),
        notes: String(g('notes') || '').trim(),
        status: pick(OPS_STATUS, g('status'), 'Upcoming'),
      })
    );
  });
  return { rows: out, skipped };
}
