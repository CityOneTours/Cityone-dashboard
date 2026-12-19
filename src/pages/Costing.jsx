import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Calculator, CheckCircle2, Copy, Download, FileText, Inbox, Plus, Save, Trash2 } from 'lucide-react';
import { PageHeader, Card, Empty, PageHeader as PH, Badge, useConfirm, useToast } from '../lib/ui';
import { useDB, useFmt } from '../lib/store';
import { advanceOf, costingTotals, evalAmount, fmtCur, hotelTotals, newRow, optionTotals, pricedHotel, QUOTE_CURRENCIES, quoteFx, rowTotal, supplementTotal } from '../lib/calc';
import { buildOpsFromCosting } from '../lib/ops';
import { buildInvoice, formatNo } from '../lib/invoicing';
import { openCustomerQuote } from '../components/InvoiceDoc';
import { resolveMedia } from '../components/Img';
import { buildInvoiceReminders, buildOpsReminders } from '../lib/reminders';
import { exportCosting } from '../lib/excel';
import { addDays, fmtDate, todayStr, uid } from '../lib/utils';

import { blankVariant, packageTemplates } from '../lib/packageTemplates';
import { countryOptions } from '../lib/countries';

export function CostingList() {
  const { db, user, add, remove, nextNumber } = useDB();
  const nav = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const fmt = useFmt();
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    let list = [...db.costings];
    if (n) list = list.filter((c) => [c.opNo, c.token, c.customer, c.phone].some((x) => String(x).toLowerCase().includes(n)));
    return list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }, [db.costings, q]);

  const createNew = async () => {
    let n;
    try {
      n = await nextNumber('op');
    } catch (e) {
      return;
    }
    const v0 = blankVariant();
    const c = add('costings', {
      opNo: formatNo('op', n), token: 'TKN-' + Math.random().toString(36).slice(2, 8).toUpperCase(), customer: '', phone: '', email: '',
      travelFrom: todayStr(), travelTo: addDays(todayStr(), 4), adults: 2, children: 0, ppBasis: 'all', businessType: 'Inbound Dubai', destinationCountry: 'UAE', activeVariant: v0.id, status: 'Draft', notes: '', variants: [v0], ownerId: user.id,
    });
    toast.success('New costing sheet created.');
    nav(`/costing/${c.id}`);
  };

  const del = async (row) => {
    if (db.confirmed.some((c) => c.costingId === row.id)) return toast.error('This costing is already confirmed and cannot be deleted.');
    if (await confirm({ title: 'Delete costing?', message: `“${row.opNo} · ${row.customer}” will be removed permanently.`, confirmText: 'Delete' })) {
      remove('costings', row.id);
      toast.success('Costing deleted.');
    }
  };

  return (
    <div className="page">
      <PageHeader icon={Calculator} title="Costing & quotations" subtitle="Prepare internal costs and send customer quotations. Only accepted quotes proceed to confirmation." actions={<button className="btn primary" onClick={createNew}><Plus size={16} /> New costing</button>} />
      <div className="card">
        <div className="filters">
          <div className="search"><input placeholder="Search operation no, token or customer…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
          <select className="input" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}><option value="">All packages</option><option>Inbound Dubai</option><option>Outbound</option></select>
          <span className="count">{rows.filter((c) => !typeFilter || (c.businessType || 'Inbound Dubai') === typeFilter).length} records</span>
        </div>
        {rows.length === 0 ? (
          <Empty icon={Inbox} title="No costings yet" text="Create your first day-wise costing sheet." action={<button className="btn primary" onClick={createNew}><Plus size={16} /> New costing</button>} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Operation</th><th>Customer</th><th>Travel dates</th><th>Pax</th><th>Variants</th><th>Status</th><th className="right">Actions</th></tr></thead>
              <tbody>
                {rows.filter((c) => !typeFilter || (c.businessType || 'Inbound Dubai') === typeFilter).map((c) => {
                  const v = c.variants.find((x) => x.id === c.activeVariant) || c.variants[0];
                  const t = costingTotals(c, v);
                  return (
                    <tr key={c.id} className="clickable" onClick={() => nav(`/costing/${c.id}`)}>
                      <td><strong>{c.opNo}</strong><div className="cell-sub">{c.token}</div></td>
                      <td>{c.customer}<div className="cell-sub">{c.phone}</div></td>
                      <td>{fmtDate(c.travelFrom)} – {fmtDate(c.travelTo)}</td>
                      <td>{c.adults}A / {c.children}C</td>
                      <td>{c.businessType || 'Inbound Dubai'} · {c.variants.length} · <b>{fmt(t.total)}</b></td>
                      <td><Badge>{c.status}</Badge></td>
                      <td className="right">
                        <div className="row-actions" onClick={(e) => e.stopPropagation()}>
                          <button className="icon-btn danger-text" title="Delete" aria-label="Delete" onClick={() => del(c)}><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function CostingEditor() {
  const { id } = useParams();
  const { db, update, upsertReminders, add: addColl, nextNumber, patch } = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const fmt = useFmt();
  const costing = db.costings.find((c) => c.id === id);
  const [variantId, setVariantId] = useState(costing?.activeVariant || costing?.variants[0]?.id);

  if (!costing) return <div className="page"><Card><Empty icon={Inbox} title="Costing not found" text="It may have been deleted." /></Card></div>;

  const variant = costing.variants.find((v) => v.id === variantId) || costing.variants[0];
  const t = costingTotals(costing, variant);
  const isConfirmed = db.confirmed.some((c) => c.costingId === costing.id);

  const patchCosting = (p) => update('costings', costing.id, p);
  const patchVariant = (p) => patchCosting({ variants: costing.variants.map((v) => (v.id === variant.id ? { ...v, ...p } : v)) });
  const patchRow = (rowId, p) => patchVariant({ rows: variant.rows.map((r) => (r.id === rowId ? { ...r, ...p } : r)) });
  const addRow = () => patchVariant({ rows: [...variant.rows, { ...newRow(`Day ${variant.rows.length + 1}`), rate: '', pax: '', childRate: '', childPax: '' }] });
  const delRow = async (rowId) => {
    if (variant.rows.length <= 1) return toast.error('A costing needs at least one row.');
    if (await confirm({ title: 'Remove this row?', message: 'This line will be removed from the costing.', confirmText: 'Remove' })) patchVariant({ rows: variant.rows.filter((r) => r.id !== rowId) });
  };

  const inboundPackages = packageTemplates('Inbound Dubai');
  const hasItinerary = variant.rows.some((r) => String(r.desc || '').trim() !== '');
  const switchPackageType = async (businessType) => {
    if (isConfirmed || businessType === costing.businessType) return;
    if (hasItinerary && !(await confirm({ title: 'Change package type?', message: 'The itinerary typed so far will be cleared.', confirmText: 'Change' }))) return;
    const v = blankVariant();
    patchCosting({ businessType, destinationCountry: businessType === 'Inbound Dubai' ? 'UAE' : '', variants: [v], activeVariant: v.id });
    setVariantId(v.id);
  };
  const setCountry = (destinationCountry) => patchCosting({ destinationCountry });
  const loadInboundNights = async (nights) => {
    const tpl = inboundPackages.find((p) => p.nights === Number(nights));
    if (!tpl || isConfirmed) return;
    if (hasItinerary && !(await confirm({ title: 'Load ' + tpl.label + ' itinerary?', message: 'The days typed so far will be replaced by the standard itinerary.', confirmText: 'Load itinerary' }))) return;
    const v = { ...tpl, id: variant.id, markup: variant.markup ?? 0 };
    patchCosting({ variants: [v], activeVariant: v.id, travelTo: addDays(costing.travelFrom, tpl.nights) });
  };
  const setNights = (value) => {
    const n = Math.max(0, Number(value) || 0);
    patchVariant({ nights: n, days: n + 1 });
    if (n) patchCosting({ travelTo: addDays(costing.travelFrom, n) });
  };

  const hotels = costing.hotelOptions || [];
  const addHotel = () => patchCosting({ hotelOptions: [...hotels, { id: uid('h'), hotel: '', category: '', note: '', checkIn: '14:00', checkOut: '11:59', netRate: '', markup: 0, td: '', extraBed: '' }] });
  const patchHotel = (hid, p) => patchCosting({ hotelOptions: hotels.map((h) => (h.id === hid ? { ...h, ...p } : h)) });
  const delHotel = (hid) => patchCosting({ hotelOptions: hotels.filter((h) => h.id !== hid) });
  const supps = costing.supplements || [];
  const addSupp = () => patchCosting({ supplements: [...supps, { id: uid('s'), name: '', rate: '', nights: variant.nights || 0, rooms: 1 }] });
  const patchSupp = (sid, p) => patchCosting({ supplements: supps.map((x) => (x.id === sid ? { ...x, ...p } : x)) });
  const delSupp = (sid) => patchCosting({ supplements: supps.filter((x) => x.id !== sid) });
  const suppNum = (s) => (
    <input className="input sm" type="text" inputMode="decimal" placeholder="Rate (AED)" value={s.rate ?? ''} disabled={isConfirmed}
      onChange={(e) => patchSupp(s.id, { rate: e.target.value })} />
  );
  const fx = quoteFx(costing);
  const adv = advanceOf(costing, t.total);
  const priced = pricedHotel(costing);
  const optT = optionTotals(costing, t);
  const hotelNum = (h, key, ph) => (
    <input className="input sm" type="text" inputMode="decimal" placeholder={ph} value={h[key] ?? ''} disabled={isConfirmed}
      onChange={(e) => patchHotel(h.id, { [key]: e.target.value })} />
  );

  const sendQuote = async () => {
    if (!costing.customer.trim()) return toast.error('Add a customer name first.');
    if (t.total <= 0) return toast.error('Enter a final package rate before creating a quotation.');
    if (quoteFx(costing).code !== 'AED' && !(quoteFx(costing).rate > 0)) return toast.error('Type the exchange rate for ' + quoteFx(costing).code + ' first.');
    if (costing.businessType === 'Outbound' && !costing.destinationCountry?.trim()) return toast.error('Enter the outbound destination country.');
    try {
      await openCustomerQuote(costing, variant, db.settings, resolveMedia(db, db.settings.logo));
      patchCosting({ status: 'Prepared', activeVariant: variant.id, quotedSnapshot: { ...costing, activeVariant: variant.id, variants: costing.variants.map((v) => ({ ...v, rows: v.rows.map((r) => ({ ...r })) })) } });
      toast.success('Quotation downloaded. Send the PDF, then mark it sent.');
    } catch (e) { toast.error('Could not create the quotation PDF.'); }
  };

  const markAccepted = async () => {
    if (costing.status !== 'Quote Sent') return toast.error('Download the customer quotation first.');
    if (!(await confirm({ title: 'Customer accepted?', message: 'Mark this quotation accepted and move it to Accepted Quotes?', confirmText: 'Mark accepted' }))) return;
    const quoted = costing.quotedSnapshot || costing;
    patchCosting({ status: 'Accepted', acceptedVariant: quoted.activeVariant, activeVariant: quoted.activeVariant, acceptedSnapshot: quoted, acceptedAt: new Date().toISOString() });
    nav('/accepted');
  };
  const markDeclined = () => patchCosting({ status: 'Declined', declinedAt: new Date().toISOString() });

  return (
    <div className="page">
      <PH
        icon={Calculator}
        title={`${costing.opNo} — ${costing.customer}`}
        subtitle={`${costing.token} · ${fmtDate(costing.travelFrom)} to ${fmtDate(costing.travelTo)}`}
        actions={
          <>
            <button className="btn" onClick={() => exportCosting(costing, variant.id)}><Download size={16} /> Download Excel</button>
            {!isConfirmed && <button className="btn" onClick={sendQuote}><FileText size={16} /> Download customer quotation</button>}
            {!isConfirmed && costing.status === 'Prepared' && <button className="btn" onClick={() => patchCosting({ status: 'Quote Sent', quotedAt: new Date().toISOString() })}>Mark quotation sent</button>}
            {!isConfirmed && costing.status === 'Quote Sent' && <button className="btn primary" onClick={markAccepted}><CheckCircle2 size={16} /> Customer accepted</button>}
            {!isConfirmed && costing.status === 'Quote Sent' && <button className="btn" onClick={markDeclined}>Customer declined</button>}
            {!isConfirmed && costing.status === 'Accepted' && <Badge tone="green">Accepted — confirm on Accepted Quotes page</Badge>}
            {isConfirmed && <Badge tone="green">Confirmed</Badge>}
          </>
        }
      />

      <Card>
        <div className="form-grid">
          <div className="field"><label className="label">Customer name</label><input className="input" value={costing.customer || ''} placeholder="Enter customer name" onChange={(e) => patchCosting({ customer: e.target.value })} /></div>
          <div className="field"><label className="label">Package type</label><select className="input" value={costing.businessType || 'Inbound Dubai'} disabled={isConfirmed} onChange={(e) => switchPackageType(e.target.value)}><option>Inbound Dubai</option><option>Outbound</option></select></div>
          {costing.businessType === 'Outbound' ? (
            <>
              <div className="field"><label className="label">Destination country</label><input className="input" list="country-list" disabled={isConfirmed} value={costing.destinationCountry || ''} placeholder="Type or pick a country" onChange={(e) => setCountry(e.target.value)} /><datalist id="country-list">{countryOptions(db).map((c) => <option key={c} value={c} />)}</datalist></div>
              <div className="field"><label className="label">Number of nights</label><input className="input" type="number" min={0} value={variant.nights ?? 0} disabled={isConfirmed} onChange={(e) => setNights(e.target.value)} /></div>
            </>
          ) : (
            <div className="field"><label className="label">Nights (Inbound Dubai)</label><select className="input" value={variant.nights || ''} disabled={isConfirmed} onChange={(e) => loadInboundNights(e.target.value)}><option value="">Select nights</option>{inboundPackages.map((p) => <option key={p.nights} value={p.nights}>{p.label}</option>)}</select></div>
          )}
          <div className="field"><label className="label">Mobile number (optional)</label><input className="input" value={costing.phone || ''} onChange={(e) => patchCosting({ phone: e.target.value })} /></div>
          <div className="field"><label className="label">Email</label><input className="input" type="email" value={costing.email} onChange={(e) => patchCosting({ email: e.target.value })} /></div>
          <div className="field"><label className="label">Travel from</label><input className="input" type="date" value={costing.travelFrom} onChange={(e) => patchCosting({ travelFrom: e.target.value, ...(variant.nights ? { travelTo: addDays(e.target.value, variant.nights) } : {}) })} /></div>
          <div className="field"><label className="label">Travel to</label><input className="input" type="date" value={costing.travelTo} onChange={(e) => patchCosting({ travelTo: e.target.value })} /></div>
          <div className="field"><label className="label">Adults</label><input className="input" type="number" min={1} value={costing.adults} onChange={(e) => patchCosting({ adults: Number(e.target.value) })} /></div>
          <div className="field"><label className="label">Children</label><input className="input" type="number" min={0} value={costing.children} onChange={(e) => patchCosting({ children: Number(e.target.value) })} /></div>
          <div className="field">
            <label className="label">Per-person basis</label>
            <select className="input" value={costing.ppBasis} onChange={(e) => patchCosting({ ppBasis: e.target.value })}>
              <option value="all">Adults + children</option>
              <option value="adults">Adults only</option>
            </select>
          </div>
        </div>
      </Card>

      <p className="muted-text">Type each rate with its multiplication, e.g. 140+180+75*3 (adults) and 130*2 (children). The row total is the full price for that day. Outbound packages use one final package price.</p>
      <Card className="mt" pad={false}>
        <div className="table-wrap">
          <table className="table costing-table">
            <thead><tr><th style={{ width: 90 }}>Day</th><th>Service description</th>{costing.businessType !== 'Outbound' && <><th>Adult rate</th><th style={{ width: 200 }}>Child rate</th><th style={{ width: 150 }}>Row total</th></>}<th style={{ width: 44 }} /></tr></thead>
            <tbody>
              {variant.rows.map((r) => (
                <tr key={r.id}>
                  <td><input className="input sm" value={r.day} onChange={(e) => patchRow(r.id, { day: e.target.value })} /></td>
                  <td><input className="input sm" value={r.desc} placeholder="e.g. Desert safari with BBQ dinner" onChange={(e) => patchRow(r.id, { desc: e.target.value })} /></td>
                  {costing.businessType !== 'Outbound' && <><td><input className="input sm" type="text" inputMode="decimal" placeholder="e.g. 200+200+2" value={r.rate ?? ''} onChange={(e) => patchRow(r.id, { rate: e.target.value })} /></td><td><input className="input sm" type="text" inputMode="decimal" placeholder="e.g. 130" value={r.childRate ?? ''} onChange={(e) => patchRow(r.id, { childRate: e.target.value })} /></td><td className="right">{fmt(rowTotal(r))}</td></>}
                  <td><button className="icon-btn danger-text" title="Remove row" aria-label="Remove row" onClick={() => delRow(r.id)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="costing-foot">
          <button className="btn sm ghost" onClick={addRow}><Plus size={14} /> Add day</button>
          {costing.businessType === 'Outbound' ? <div className="costing-totals"><label className="label">Final outbound package rate (AED) <input className="input sm markup" type="number" min="0" step="0.01" value={variant.outboundFinal ?? ''} onChange={(e) => patchVariant({ outboundFinal: e.target.value })} /></label><div><span>Hotel (incl. TD)</span><b>{fmt(t.hotel)}</b></div><div><span>Visa – adults</span><b>{fmt(t.visaAdult)}</b></div><div><span>Visa – children</span><b>{fmt(t.visaChild)}</b></div><div><span>Supplements</span><b>{fmt(t.supplements)}</b></div><div><span>Extra bed</span><b>{fmt(t.extraBed)}</b></div><div className="grand"><span>Final package price</span><b>{fmt(t.total)}</b></div></div> : <div className="costing-totals">
            <div><span>NET (land package)</span><b>{fmt(t.net)}</b></div>
            <div>
              <span>Markup %</span>
              <input className="input sm markup" type="number" min={0} value={variant.markup} onChange={(e) => patchVariant({ markup: Number(e.target.value) })} />
            </div>
            <div><span>Markup amount</span><b>{fmt(t.markupAmt)}</b></div>
            <div><span>Land with markup</span><b>{fmt(t.landTotal)}</b></div><div><span>Hotel (incl. TD)</span><b>{fmt(t.hotel)}</b></div><div><span>Visa – adults</span><b>{fmt(t.visaAdult)}</b></div><div><span>Visa – children</span><b>{fmt(t.visaChild)}</b></div><div><span>Supplements</span><b>{fmt(t.supplements)}</b></div><div><span>Extra bed</span><b>{fmt(t.extraBed)}</b></div><div className="grand"><span>Final package price</span><b>{fmt(t.total)}</b></div>
            <div><span>Per person</span><b>{fmt(t.pp)}</b></div>
          </div>}
        </div>
      </Card>

      <Card title="Visa" className="mt">
        <div className="form-grid">
          <div className="field"><label className="label">Visa per adult (AED)</label><input className="input" type="text" inputMode="decimal" placeholder="e.g. 300" value={costing.visaAdult ?? ''} disabled={isConfirmed} onChange={(e) => patchCosting({ visaAdult: e.target.value })} /></div>
          <div className="field"><label className="label">Visa per child (AED)</label><input className="input" type="text" inputMode="decimal" placeholder="e.g. 150" value={costing.visaChild ?? ''} disabled={isConfirmed} onChange={(e) => patchCosting({ visaChild: e.target.value })} /></div>
        </div>
        <p className="muted-text">Visa is charged per person: adults at the adult rate and children at the child rate.</p>
      </Card>

      <Card title="Hotel" className="mt">
        <div className="form-grid">
          <div className="field"><label className="label">Extra beds (number)</label><input className="input" type="number" min={0} value={costing.extraBeds ?? 0} disabled={isConfirmed} onChange={(e) => patchCosting({ extraBeds: Number(e.target.value) || 0 })} /></div>
        </div>
        <p className="muted-text">Tick the hotel option that goes into the final price. Check-in is 2 pm and check-out is 11:59 am the next day. Tourism Dirham (TD) is added once per stay. Extra bed price is per bed for the stay.</p>
        <div className="table-wrap">
          <table className="table costing-table">
            <thead><tr><th style={{ width: 60 }}>Priced</th><th>Hotel name</th><th style={{ width: 110 }}>Category</th><th>Room type / notes</th><th style={{ width: 100 }}>Check-in</th><th style={{ width: 110 }}>Check-out</th><th style={{ width: 130 }}>Net rate (AED)</th><th style={{ width: 90 }}>Markup %</th><th style={{ width: 110 }}>TD (AED)</th><th style={{ width: 120 }}>Extra bed (AED)</th><th style={{ width: 190 }}>Hotel total (room + TD + extra beds)</th><th style={{ width: 130 }}>Package total</th><th style={{ width: 120 }}>Per person</th><th style={{ width: 44 }} /></tr></thead>
            <tbody>
              {hotels.map((h) => (
                <tr key={h.id}>
                  <td><input type="radio" name="priced-hotel" aria-label="Use this hotel in the final price" checked={priced?.id === h.id} disabled={isConfirmed} onChange={() => patchCosting({ pricedHotelId: h.id })} /></td>
                  <td><input className="input sm" value={h.hotel || ''} disabled={isConfirmed} placeholder="Hotel name" onChange={(e) => patchHotel(h.id, { hotel: e.target.value })} /></td>
                  <td><input className="input sm" value={h.category || ''} disabled={isConfirmed} placeholder="e.g. 4 star" onChange={(e) => patchHotel(h.id, { category: e.target.value })} /></td>
                  <td><input className="input sm" value={h.note || ''} disabled={isConfirmed} placeholder="e.g. Deluxe room, breakfast" onChange={(e) => patchHotel(h.id, { note: e.target.value })} /></td>
                  <td><input className="input sm" type="time" value={h.checkIn || '14:00'} disabled={isConfirmed} onChange={(e) => patchHotel(h.id, { checkIn: e.target.value })} /></td>
                  <td><input className="input sm" type="time" value={h.checkOut || '11:59'} disabled={isConfirmed} onChange={(e) => patchHotel(h.id, { checkOut: e.target.value })} /></td>
                  <td>{hotelNum(h, 'netRate', 'Net rate')}</td>
                  <td><input className="input sm" type="number" min={0} step="0.01" value={h.markup ?? 0} disabled={isConfirmed} onChange={(e) => patchHotel(h.id, { markup: Number(e.target.value) || 0 })} /></td>
                  <td>{hotelNum(h, 'td', 'TD')}</td>
                  <td>{hotelNum(h, 'extraBed', 'Extra bed')}</td>
                  <td className="right">{fmt(hotelTotals(h).total + hotelTotals(h).extraBedRate * (Number(costing.extraBeds) || 0))}</td><td className="right">{optT.find((o) => o.id === h.id)?.hasPrice ? fmt(optT.find((o) => o.id === h.id).total) : '-'}</td><td className="right">{optT.find((o) => o.id === h.id)?.hasPrice ? fmt(optT.find((o) => o.id === h.id).pp) : '-'}</td>
                  <td><button className="icon-btn danger-text" title="Remove hotel" aria-label="Remove hotel" disabled={isConfirmed} onClick={() => delHotel(h.id)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="costing-foot">
          <button className="btn sm ghost" disabled={isConfirmed} onClick={addHotel}><Plus size={14} /> Add hotel option</button>
        </div>
      </Card>

      <Card title="Supplements" className="mt">
        <div className="table-wrap">
          <table className="table costing-table">
            <thead><tr><th>Supplement</th><th style={{ width: 170 }}>Rate per room per night (AED)</th><th style={{ width: 100 }}>Nights</th><th style={{ width: 90 }}>Rooms</th><th style={{ width: 130 }}>Total (AED)</th><th style={{ width: 44 }} /></tr></thead>
            <tbody>
              {supps.map((s) => (
                <tr key={s.id}>
                  <td><input className="input sm" value={s.name || ''} disabled={isConfirmed} placeholder="e.g. Single supplement" onChange={(e) => patchSupp(s.id, { name: e.target.value })} /></td>
                  <td>{suppNum(s)}</td>
                  <td><input className="input sm" type="number" min={0} value={s.nights ?? 0} disabled={isConfirmed} onChange={(e) => patchSupp(s.id, { nights: Number(e.target.value) || 0 })} /></td>
                  <td><input className="input sm" type="number" min={0} value={s.rooms ?? 1} disabled={isConfirmed} onChange={(e) => patchSupp(s.id, { rooms: Number(e.target.value) || 0 })} /></td>
                  <td className="right">{fmt(supplementTotal(s))}</td>
                  <td><button className="icon-btn danger-text" title="Remove supplement" aria-label="Remove supplement" disabled={isConfirmed} onClick={() => delSupp(s.id)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="costing-foot">
          <button className="btn sm ghost" disabled={isConfirmed} onClick={addSupp}><Plus size={14} /> Add supplement</button>
        </div>
      </Card>

      <Card title="Quote currency & advance payment" className="mt">
        <div className="form-grid">
          <div className="field"><label className="label">Quote currency</label><select className="input" value={fx.code} disabled={isConfirmed} onChange={(e) => patchCosting({ quoteCurrency: e.target.value })}>{QUOTE_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div className="field"><label className="label">{fx.code === 'AED' ? 'Exchange rate (not needed for AED)' : 'Exchange rate (' + fx.code + ' for 1 AED)'}</label><input className="input" type="text" inputMode="decimal" placeholder={fx.code === 'AED' ? '' : 'Type the rate'} disabled={isConfirmed || fx.code === 'AED'} value={fx.code === 'AED' ? '' : (costing.fxRate ?? costing.inrRate ?? '')} onChange={(e) => patchCosting({ fxRate: e.target.value })} /></div>
          <div className="field"><label className="label">Advance before booking (%)</label><input className="input" type="number" min={0} max={100} value={costing.advancePct ?? 50} disabled={isConfirmed} onChange={(e) => patchCosting({ advancePct: Number(e.target.value) || 0 })} /></div>
        </div>
        <p className="muted-text">The quotation shows every amount in {fx.code}. Type the rate yourself; it is not fetched automatically. Advance {adv.pct}%: {fmtCur(fx.code, adv.amount * fx.rate)} due before booking.</p>
      </Card>

      <Card title="Inclusions & exclusions (optional)" className="mt">
        <div className="form-grid">
          <div className="field"><label className="label">Inclusions (one per line)</label><textarea className="input" rows={4} disabled={isConfirmed} value={costing.inclusions || ''} placeholder="e.g. Airport transfers" onChange={(e) => patchCosting({ inclusions: e.target.value })} /></div>
          <div className="field"><label className="label">Exclusions (one per line)</label><textarea className="input" rows={4} disabled={isConfirmed} value={costing.exclusions || ''} placeholder="e.g. International flights" onChange={(e) => patchCosting({ exclusions: e.target.value })} /></div>
        </div>
        <p className="muted-text">Optional. Filled lines are printed on the customer quotation.</p>
      </Card>

      <Card title="Notes" className="mt">
        <textarea className="input" rows={3} value={costing.notes} onChange={(e) => patchCosting({ notes: e.target.value })} placeholder="Internal notes about this costing…" />
      </Card>
    </div>
  );
}
