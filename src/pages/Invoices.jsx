import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Download, Inbox, Plus, Printer, Receipt, Send, Trash2 } from 'lucide-react';
import { Badge, Card, Empty, Modal, PageHeader, useConfirm, useToast } from '../lib/ui';
import { useDB, useFmt } from '../lib/store';
import { invoiceBalance, isOverdue } from '../lib/calc';
import { recalcInvoice } from '../lib/invoicing';
import { buildInvoiceReminders } from '../lib/reminders';
import { fmtDate, num, round2, todayStr, uid } from '../lib/utils';
import { InvoiceView, openInvoicePrint } from '../components/InvoiceDoc';
import { InternalInvoiceView, openInternalInvoicePrint } from '../components/InternalInvoiceDoc';
import { resolveMedia } from '../components/Img';

export default function Invoices() {
  const { db, update, remove, patch } = useDB();
  const toast = useToast();
  const confirm = useConfirm();
  const fmt = useFmt();
  const loc = useLocation();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [openId, setOpenId] = useState(loc.state?.open || null);
  const [preview, setPreview] = useState('Customer');
  useEffect(() => { if (loc.state?.open) setOpenId(loc.state.open); }, [loc.state]);

  const rows = useMemo(() => {
    let r = db.invoices.map((i) => recalcInvoice(i));
    if (q.trim()) { const n = q.trim().toLowerCase(); r = r.filter((i) => [i.invoiceNo, i.billNo, i.opNo, i.token, i.customer].some((x) => String(x).toLowerCase().includes(n))); }
    if (status) r = r.filter((i) => i.status === status);
    if (businessType) r = r.filter((i) => (i.businessType || 'Inbound Dubai') === businessType);
    return r.sort((a, b) => String(b.issueDate).localeCompare(String(a.issueDate)));
  }, [db.invoices, q, status, businessType]);

  const inv = openId ? rows.find((i) => i.id === openId) || recalcInvoice(db.invoices.find((i) => i.id === openId)) : null;

  const save = (patchObj) => {
    const next = recalcInvoice({ ...inv, ...patchObj });
    update('invoices', inv.id, next);
    // Keep the payment status on the Daily Operations rows of this invoice in step.
    patch((d) => ({ ...d, operations: d.operations.map((o) => (o.invoiceNo === next.invoiceNo ? { ...o, paymentStatus: next.status } : o)) }));
    if (patchObj.dueDate) patch((d) => ({ ...d, reminders: [...d.reminders.filter((r) => !(r.refType === 'invoice' && r.refId === inv.id && r.status === 'Scheduled')), ...buildInvoiceReminders(next, d)] }));
  };

  const addPayment = () => {
    const amount = window.prompt('Payment amount received?');
    if (!amount || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return toast.error('Enter a payment greater than zero.');
    save({ payments: [...inv.payments, { id: uid('pay'), date: todayStr(), amount: round2(Number(amount)), method: 'Bank transfer', ref: '' }] });
    toast.success('Payment recorded.');
  };
  const removePayment = (id) => save({ payments: inv.payments.filter((p) => p.id !== id) });

  const del = async (row) => {
    if (db.confirmed.some((c) => c.invoiceId === row.id)) return toast.error('This invoice belongs to a confirmed booking.');
    if (await confirm({ title: 'Delete invoice?', message: `${row.invoiceNo} for ${row.customer} will be removed permanently.`, confirmText: 'Delete' })) {
      remove('invoices', row.id);
      setOpenId(null);
      toast.success('Invoice deleted.');
    }
  };

  const logoUrl = resolveMedia(db, db.settings.logo);
  const [downloading, setDownloading] = useState(false);
  const downloadPdf = async (kind) => {
    setDownloading(true);
    try {
      if (kind === 'Internal') await openInternalInvoicePrint(inv, db.settings, logoUrl);
      else await openInvoicePrint(inv, db.settings, logoUrl);
    } catch (e) {
      toast.error('Could not generate the PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="page">
      <PageHeader icon={Receipt} title="Invoices" subtitle="Two separate PDFs: internal detailed invoice and customer invoice with one final price." />
      <Card pad={false}>
        <div className="filters">
          <div className="search"><input placeholder="Search invoice #, bill #, op #, token or customer…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status"><option value="">Status: all</option><option>Paid</option><option>Partially Paid</option><option>Pending</option></select>
          <select className="input" value={businessType} onChange={(e) => setBusinessType(e.target.value)}><option value="">Inbound + Outbound</option><option>Inbound Dubai</option><option>Outbound</option></select>
          <span className="count">{rows.length} invoices</span>
        </div>
        {rows.length === 0 ? (
          <Empty icon={Inbox} title="No invoices yet" text="Accept a quotation, then confirm the booking on Accepted Quotes." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Invoice</th><th>Customer</th><th>Operation</th><th>Total</th><th>Paid</th><th>Balance</th><th>Due date</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id} className="clickable" onClick={() => setOpenId(i.id)}>
                    <td><strong>{i.invoiceNo}</strong><div className="cell-sub">{i.billNo}</div></td>
                    <td>{i.customer}<div className="cell-sub">{i.phone}</div></td>
                    <td>{i.opNo}<div className="cell-sub">{i.token}</div></td>
                    <td><b>{fmt(i.total)}</b></td>
                    <td>{fmt(i.paid)}</td>
                    <td>{fmt(invoiceBalance(i))}</td>
                    <td>{fmtDate(i.dueDate)} {isOverdue(i) && <Badge tone="red">Overdue</Badge>}</td>
                    <td><Badge>{i.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {inv && (
        <Modal
          top size="lg" title={`${inv.invoiceNo} — ${inv.customer}`} subtitle={`${inv.opNo} · ${inv.token} · ${inv.variantLabel}`} onClose={() => setOpenId(null)}
          footer={
            <>
              <button className="btn ghost danger-text" onClick={() => del(inv)}><Trash2 size={16} /> Delete</button>
              <span className="spacer" />
              <button className="btn" disabled={downloading} onClick={() => downloadPdf('Internal')}><Printer size={16} /> Internal PDF</button>
              <button className="btn" disabled={downloading} onClick={() => downloadPdf('Customer')}><Printer size={16} /> Customer PDF</button>
              <button className="btn primary" onClick={addPayment}><Plus size={16} /> Record payment</button>
            </>
          }
        >
          <div className="field span2 mt" style={{ maxWidth: 220 }}>
            <label className="label">Due date</label>
            <input className="input sm" type="date" value={inv.dueDate || ''} onChange={(e) => save({ dueDate: e.target.value })} />
          </div>

          <div className="filters"><button className={`btn ${preview === 'Internal' ? 'primary' : ''}`} onClick={() => setPreview('Internal')}>Internal preview</button><button className={`btn ${preview === 'Customer' ? 'primary' : ''}`} onClick={() => setPreview('Customer')}>Customer preview</button></div>
          {preview === 'Internal' ? <InternalInvoiceView inv={inv} settings={db.settings} logoUrl={logoUrl} /> : <InvoiceView inv={inv} settings={db.settings} logoUrl={logoUrl} />}

          <h4 className="mt">Payments received</h4>
          {inv.payments.length === 0 ? <p className="muted-text">No payments recorded yet.</p> : (
            <div className="table-wrap">
              <table className="table sm">
                <thead><tr><th>Date</th><th>Method</th><th>Reference</th><th>Amount</th><th /></tr></thead>
                <tbody>
                  {inv.payments.map((p) => (
                    <tr key={p.id}>
                      <td><input className="input sm" type="date" value={p.date} onChange={(e) => save({ payments: inv.payments.map((x) => (x.id === p.id ? { ...x, date: e.target.value } : x)) })} /></td>
                      <td>
                        <select className="input sm" value={p.method} onChange={(e) => save({ payments: inv.payments.map((x) => (x.id === p.id ? { ...x, method: e.target.value } : x)) })}>
                          <option>Bank transfer</option><option>Cash</option><option>Card</option><option>UPI</option><option>Cheque</option>
                        </select>
                      </td>
                      <td><input className="input sm" value={p.ref} onChange={(e) => save({ payments: inv.payments.map((x) => (x.id === p.id ? { ...x, ref: e.target.value } : x)) })} /></td>
                      <td>{fmt(p.amount)}</td>
                      <td><button className="icon-btn danger-text" title="Remove payment" aria-label="Remove payment" onClick={() => removePayment(p.id)}><Trash2 size={14} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
