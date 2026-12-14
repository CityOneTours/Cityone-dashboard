import React, { useMemo, useState } from 'react';
import { Wallet } from 'lucide-react';
import { Card, Empty, PageHeader } from '../lib/ui';
import { useDB, useFmt } from '../lib/store';
import { fmtDate, num } from '../lib/utils';

export default function PaymentHistory() {
  const { db } = useDB();
  const fmt = useFmt();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState('');
  const [type, setType] = useState('');
  const [kind, setKind] = useState('Customer receipts');
  const all = useMemo(() => kind === 'Customer receipts'
    ? db.invoices.flatMap((inv) => (inv.payments || []).map((p) => ({ ...p, document: inv.invoiceNo, party: inv.customer, reference: p.ref, businessType: inv.businessType || 'Inbound Dubai' })))
    : (db.supplierPayments || []).map((p) => ({ ...p, document: p.opNo || '—', party: p.supplierName, reference: p.reference, businessType: p.businessType || 'Inbound Dubai' })), [db.invoices, db.supplierPayments, kind]);
  const years = [...new Set([String(new Date().getFullYear()), ...all.map((p) => String(p.date || '').slice(0, 4)).filter(Boolean)])].sort().reverse();
  const rows = all.filter((p) => (!year || String(p.date).startsWith(year)) && (!month || String(p.date).slice(5, 7) === month) && (!type || p.businessType === type)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const received = rows.reduce((sum, p) => sum + num(p.amount), 0);
  const monthly = Array.from({ length: 12 }, (_, i) => ({ month: new Date(2020, i).toLocaleString('en-US', { month: 'long' }), amount: all.filter((p) => String(p.date).startsWith(`${year}-${String(i + 1).padStart(2, '0')}`) && (!type || p.businessType === type)).reduce((sum, p) => sum + num(p.amount), 0) }));
  return <div className="page"><PageHeader icon={Wallet} title="Payment history" subtitle="Customer receipts and supplier payouts, grouped separately by month and year." />
    <Card><div className="filters"><select className="input" value={kind} onChange={(e) => setKind(e.target.value)}><option>Customer receipts</option><option>Supplier payouts</option></select><select className="input" value={year} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y}>{y}</option>)}</select><select className="input" value={month} onChange={(e) => setMonth(e.target.value)}><option value="">Whole year</option>{monthly.map((m, i) => <option key={i} value={String(i + 1).padStart(2, '0')}>{m.month}</option>)}</select><select className="input" value={type} onChange={(e) => setType(e.target.value)}><option value="">Inbound + Outbound</option><option>Inbound Dubai</option><option>Outbound</option><option>Both</option></select><strong>{kind === 'Customer receipts' ? 'Received' : 'Paid'}: {fmt(received)}</strong></div>
      <h3>Monthly totals for {year}</h3><div className="table-wrap"><table className="table sm"><thead><tr><th>Month</th><th>Received</th></tr></thead><tbody>{monthly.map((m) => <tr key={m.month}><td>{m.month}</td><td>{fmt(m.amount)}</td></tr>)}</tbody></table></div>
      <h3 className="mt">Payment entries</h3>{!rows.length ? <Empty icon={Wallet} title="No payments for this period" /> : <div className="table-wrap"><table className="table"><thead><tr><th>Date</th><th>{kind === 'Customer receipts' ? 'Invoice' : 'Operation'}</th><th>{kind === 'Customer receipts' ? 'Customer' : 'Supplier'}</th><th>Type</th><th>Method</th><th>Reference</th><th>Amount</th></tr></thead><tbody>{rows.map((p, i) => <tr key={`${p.id}-${i}`}><td>{fmtDate(p.date)}</td><td>{p.document}</td><td>{p.party}</td><td>{p.businessType}</td><td>{p.method}</td><td>{p.reference || '—'}</td><td><b>{fmt(p.amount)}</b></td></tr>)}</tbody></table></div>}
    </Card></div>;
}
