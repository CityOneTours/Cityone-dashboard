import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardCheck } from 'lucide-react';
import { Badge, Card, Empty, PageHeader, useConfirm, useToast } from '../lib/ui';
import { useDB, useFmt } from '../lib/store';
import { costingTotals } from '../lib/calc';
import { buildOpsFromCosting } from '../lib/ops';
import { buildInvoice, formatNo } from '../lib/invoicing';
import { buildInvoiceReminders, buildOpsReminders } from '../lib/reminders';
import { addDays, fmtDate, todayStr, uid } from '../lib/utils';

export default function AcceptedQuotes() {
  const { db, user, patch, nextNumber } = useDB();
  const confirm = useConfirm();
  const toast = useToast();
  const fmt = useFmt();
  const nav = useNavigate();
  const [type, setType] = useState('');
  const rows = db.costings.filter((c) => c.status === 'Accepted' && (!type || (c.businessType || 'Inbound Dubai') === type));

  const confirmBooking = async (c) => {
    if (db.confirmed.some((x) => x.costingId === c.id)) return toast.error('This booking is already confirmed.');
    const accepted = c.acceptedSnapshot || c;
    const v = accepted.variants.find((x) => x.id === c.acceptedVariant) || accepted.variants.find((x) => x.id === c.activeVariant);
    if (!v) return toast.error('The accepted package option is missing.');
    if (!(await confirm({ title: 'Confirm accepted booking?', message: `Create one customer invoice and ${v.rows.length} Daily Operations rows for ${c.customer}?`, confirmText: 'Confirm booking' }))) return;
    let invN, billN;
    try {
      [invN, billN] = await Promise.all([nextNumber('inv'), nextNumber('bill')]);
    } catch (e) {
      return;
    }
    const inv = buildInvoice(accepted, v, { invoiceNo: formatNo('inv', invN), billNo: formatNo('bill', billN), dueDate: addDays(todayStr(), 7) });
    const opsRows = buildOpsFromCosting(accepted, v, { invoice: inv });
    const t = costingTotals(accepted, v);
    const confirmed = {
      id: uid('cf'), costingId: c.id, opNo: c.opNo, token: c.token, customer: c.customer, phone: c.phone,
      businessType: accepted.businessType || 'Inbound Dubai', adults: accepted.adults, children: accepted.children,
      travelFrom: accepted.travelFrom, travelTo: accepted.travelTo, variantLabel: v.label, rows: v.rows.map((r) => ({ ...r })),
      markup: v.markup, ...t, invoiceId: inv.id, opsStaff: '', opsStaffId: '', salesStaff: '', ownerId: c.ownerId || user.id, status: 'Confirmed', confirmedAt: new Date().toISOString(),
    };
    patch((d) => ({
      ...d,
      invoices: [inv, ...d.invoices],
      confirmed: [confirmed, ...d.confirmed],
      operations: [...opsRows.map((r) => ({ ...r, id: uid('ops') })), ...d.operations],
      costings: d.costings.map((x) => x.id === c.id ? { ...x, status: 'Confirmed' } : x),
      reminders: [...d.reminders, ...buildInvoiceReminders(inv, d), ...opsRows.flatMap((r) => buildOpsReminders(r, d))],
    }));
    toast.success('Booking confirmed. Customer invoice and operations created.');
    nav('/invoices', { state: { open: inv.id } });
  };

  return <div className="page">
    <PageHeader icon={ClipboardCheck} title="Accepted quotes" subtitle="Only accepted quotations can be confirmed and invoiced." />
    <Card pad={false}>
      <div className="filters"><select className="input" value={type} onChange={(e) => setType(e.target.value)}><option value="">All packages</option><option>Inbound Dubai</option><option>Outbound</option></select><span className="count">{rows.length} accepted</span></div>
      {!rows.length ? <Empty icon={ClipboardCheck} title="No accepted quotations" text="Mark a customer quotation accepted from Costing first." /> :
        <div className="table-wrap"><table className="table"><thead><tr><th>Operation</th><th>Customer</th><th>Type</th><th>Dates</th><th>Accepted option</th><th>Sale price</th><th>Action</th></tr></thead><tbody>
          {rows.map((c) => { const a = c.acceptedSnapshot || c; const v = a.variants.find((x) => x.id === c.acceptedVariant) || a.variants[0]; const t = costingTotals(a, v); return <tr key={c.id}><td>{a.opNo}<div className="cell-sub">{a.token}</div></td><td>{a.customer}</td><td>{a.businessType || 'Inbound Dubai'}</td><td>{fmtDate(a.travelFrom)} – {fmtDate(a.travelTo)}</td><td>{v.label}</td><td><b>{fmt(t.total)}</b></td><td><button className="btn primary sm" onClick={() => confirmBooking(c)}>Confirm & create invoice</button></td></tr>; })}
        </tbody></table></div>}
    </Card>
  </div>;
}
