import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Calculator, CheckCircle2, Copy, Download, FileText, Inbox, Plus, Save, Trash2 } from 'lucide-react';
import { PageHeader, Card, Tabs, Empty, PageHeader as PH, Badge, useConfirm, useToast } from '../lib/ui';
import { useDB, useFmt } from '../lib/store';
import { costingTotals, newRow } from '../lib/calc';
import { buildOpsFromCosting } from '../lib/ops';
import { buildInvoice, formatNo } from '../lib/invoicing';
import { openCustomerQuote } from '../components/InvoiceDoc';
import { resolveMedia } from '../components/Img';
import { buildInvoiceReminders, buildOpsReminders } from '../lib/reminders';
import { exportCosting } from '../lib/excel';
import { addDays, fmtDate, todayStr, uid } from '../lib/utils';

import { packageTemplates } from '../lib/packageTemplates';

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
    const c = add('costings', {
      opNo: formatNo('op', n), token: 'TKN-' + Math.random().toString(36).slice(2, 8).toUpperCase(), customer: '', phone: '', email: '',
      travelFrom: todayStr(), travelTo: addDays(todayStr(), 4), adults: 2, children: 0, ppBasis: 'all', businessType: 'Inbound Dubai', destinationCountry: 'UAE', activeVariant: 'dubai-4n', status: 'Draft', notes: '', variants: packageTemplates(), ownerId: user.id,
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
  const addRow = () => patchVariant({ rows: [...variant.rows, { ...newRow(`Day ${variant.rows.length + 1}`), rate: '', pax: '' }] });
  const delRow = async (rowId) => {
    if (variant.rows.length <= 1) return toast.error('A costing needs at least one row.');
    if (await confirm({ title: 'Remove this row?', message: 'This line will be removed from the costing.', confirmText: 'Remove' })) patchVariant({ rows: variant.rows.filter((r) => r.id !== rowId) });
  };

  const standardPackages = packageTemplates(costing.businessType, costing.destinationCountry);
  const replacePackages = async (businessType, destinationCountry) => {
    if (isConfirmed) return toast.error('This costing is already confirmed.');
    if (!(await confirm({ title: 'Load standard packages?', message: 'This replaces all package options, itinerary edits and rates on this costing. Continue?', confirmText: 'Load packages' }))) return;
    const variants = packageTemplates(businessType, destinationCountry);
    const first = variants[0];
    patchCosting({ businessType, destinationCountry, variants, activeVariant: first.id,
      travelTo: addDays(costing.travelFrom, first.nights), status: 'Draft',
      quotedSnapshot: null, acceptedSnapshot: null, acceptedVariant: null });
    setVariantId(first.id);
    toast.success('Standard itineraries loaded. Enter prices and pax manually.');
  };
  const loadPackage = async (templateId) => {
    const template = standardPackages.find((v) => v.id === templateId);
    if (!template || isConfirmed) return;
    if (!(await confirm({ title: 'Load itinerary?', message: 'This replaces the selected option’s itinerary and clears its prices and pax. Other options are kept.', confirmText: 'Load itinerary' }))) return;
    patchCosting({ variants: costing.variants.map((v) => v.id === variant.id ? { ...template, id: v.id } : v),
      activeVariant: variant.id, travelTo: addDays(costing.travelFrom, template.nights),
      status: 'Draft', quotedSnapshot: null, acceptedSnapshot: null, acceptedVariant: null });
    toast.success('Itinerary loaded. Every day can be edited.');
  };
  const selectVariant = (variantId) => {
    const selected = costing.variants.find((v) => v.id === variantId);
    setVariantId(variantId);
    patchCosting({ activeVariant: variantId,
      ...(selected?.nights ? { travelTo: addDays(costing.travelFrom, selected.nights) } : {}) });
  };

  const sendQuote = async () => {
    if (!costing.customer.trim() || !costing.phone.trim()) return toast.error('Add a customer name and phone number first.');
    if (t.total <= 0) return toast.error('Enter a final package rate before creating a quotation.');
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
          <div className="field"><label className="label">Package type</label><select className="input" value={costing.businessType || 'Inbound Dubai'} disabled={isConfirmed} onChange={(e) => replacePackages(e.target.value, e.target.value === 'Inbound Dubai' ? 'UAE' : 'Bali')}><option>Inbound Dubai</option><option>Outbound</option></select></div>
          {costing.businessType === 'Outbound' && <div className="field"><label className="label">Destination country</label><select className="input" disabled={isConfirmed} value={costing.destinationCountry || ''} onChange={(e) => replacePackages('Outbound', e.target.value)}><option value="" disabled>Select country</option>{costing.destinationCountry && !['Bali', 'Vietnam'].includes(costing.destinationCountry) && <option value={costing.destinationCountry}>{costing.destinationCountry} (existing)</option>}<option value="Bali">Bali (Indonesia)</option><option value="Vietnam">Vietnam</option></select></div>}
          <div className="field"><label className="label">Package duration</label><select className="input" value={variant.id} onChange={(e) => selectVariant(e.target.value)}>{costing.variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></div>
          <div className="field"><label className="label">Load standard itinerary into selected option</label><select className="input" disabled={isConfirmed} value="" onChange={(e) => loadPackage(e.target.value)}><option value="">Choose standard package…</option>{standardPackages.map((v) => <option key={v.id} value={v.id}>{v.templateCountry} — {v.label}</option>)}</select></div>
          <div className="field"><label className="label">Phone</label><input className="input" value={costing.phone} onChange={(e) => patchCosting({ phone: e.target.value })} /></div>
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

      <p className="muted-text">Standard itineraries are editable suggestions. Enter service rates and pax manually. Outbound packages use one final package price.</p>
      <Card className="mt" pad={false}>
        <div className="costing-tabs">
          <Tabs tabs={costing.variants.map((v) => ({ value: v.id, label: v.label }))} value={variant.id} onChange={selectVariant} />
        </div>
        <div className="table-wrap">
          <table className="table costing-table">
            <thead><tr><th style={{ width: 90 }}>Day</th><th>Service description</th>{costing.businessType !== 'Outbound' && <><th style={{ width: 130 }}>Rate / adult</th><th style={{ width: 90 }}>Pax</th><th style={{ width: 130 }}>Row total</th></>}<th style={{ width: 44 }} /></tr></thead>
            <tbody>
              {variant.rows.map((r) => (
                <tr key={r.id}>
                  <td><input className="input sm" value={r.day} onChange={(e) => patchRow(r.id, { day: e.target.value })} /></td>
                  <td><input className="input sm" value={r.desc} placeholder="e.g. Desert safari with BBQ dinner" onChange={(e) => patchRow(r.id, { desc: e.target.value })} /></td>
                  {costing.businessType !== 'Outbound' && <><td><input className="input sm" type="number" min={0} step="0.01" placeholder="Rate" value={r.rate ?? ''} onChange={(e) => patchRow(r.id, { rate: e.target.value })} /></td><td><input className="input sm" type="number" min={0} step="1" placeholder="Pax" value={r.pax ?? ''} onChange={(e) => patchRow(r.id, { pax: e.target.value })} /></td><td className="right">{fmt(r.rate * r.pax)}</td></>}
                  <td><button className="icon-btn danger-text" title="Remove row" aria-label="Remove row" onClick={() => delRow(r.id)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="costing-foot">
          <button className="btn sm ghost" onClick={addRow}><Plus size={14} /> Add row</button>
          {costing.businessType === 'Outbound' ? <div className="costing-totals"><label className="label">Final outbound package rate (AED) <input className="input sm markup" type="number" min="0" step="0.01" value={variant.outboundFinal ?? ''} onChange={(e) => patchVariant({ outboundFinal: e.target.value })} /></label><div className="grand"><span>Final package rate</span><b>{fmt(t.total)}</b></div></div> : <div className="costing-totals">
            <div><span>NET (land package)</span><b>{fmt(t.net)}</b></div>
            <div>
              <span>Markup %</span>
              <input className="input sm markup" type="number" min={0} value={variant.markup} onChange={(e) => patchVariant({ markup: Number(e.target.value) })} />
            </div>
            <div><span>Markup amount</span><b>{fmt(t.markupAmt)}</b></div>
            <div className="grand"><span>Total package</span><b>{fmt(t.total)}</b></div>
            <div><span>Per person</span><b>{fmt(t.pp)}</b></div>
          </div>}
        </div>
      </Card>

      <Card title="Notes" className="mt">
        <textarea className="input" rows={3} value={costing.notes} onChange={(e) => patchCosting({ notes: e.target.value })} placeholder="Internal notes about this costing…" />
      </Card>
    </div>
  );
}
