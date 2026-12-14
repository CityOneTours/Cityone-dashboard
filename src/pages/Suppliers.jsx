import React, { useState } from 'react';
import { Building2 } from 'lucide-react';
import CrudPage from '../components/CrudPage';
import { useDB } from '../lib/store';
import { useToast } from '../lib/ui';
import { todayStr } from '../lib/utils';
import { countryOptions } from '../lib/countries';

export default function Suppliers() {
  const { db, add } = useDB();
  const toast = useToast();
  const [payment, setPayment] = useState({ supplierId: '', date: todayStr(), amount: '', method: 'Bank transfer', reference: '', opNo: '' });
  const record = (e) => {
    e.preventDefault();
    const supplier = (db.suppliers || []).find((s) => s.id === payment.supplierId);
    if (!supplier || !Number.isFinite(Number(payment.amount)) || Number(payment.amount) <= 0) return toast.error('Choose a supplier and enter an amount greater than zero.');
    add('supplierPayments', { ...payment, amount: Number(payment.amount), supplierName: supplier.name, businessType: supplier.businessType || 'Inbound Dubai' }, 'sp');
    setPayment({ supplierId: '', date: todayStr(), amount: '', method: 'Bank transfer', reference: '', opNo: '' });
    toast.success('Supplier payment recorded in Payment History.');
  };
  const fields = [
    { name: 'name', label: 'Supplier name', type: 'text', required: true },
    { name: 'category', label: 'Service type', type: 'select', options: ['Hotel', 'Transport', 'Tours', 'Visa', 'Flights', 'Other'] },
    { name: 'businessType', label: 'Package type', type: 'select', options: ['Inbound Dubai', 'Outbound', 'Both'] },
    { name: 'country', label: 'Country', type: 'select', required: true, options: (d) => countryOptions(d) },
    { name: 'contact', label: 'Contact person', type: 'text' },
    { name: 'phone', label: 'Phone', type: 'tel' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'notes', label: 'Notes', type: 'textarea', span: 2 },
  ];
  const countryCounts = Object.entries((db.suppliers || []).reduce((m, x) => { const k = x.country || 'No country'; m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  return <div>
    <div className="page"><div className="card" style={{ padding: 20, marginBottom: 16 }}><h3>Record supplier payment</h3>
      <form className="form-grid" onSubmit={record}>
        <div className="field"><label className="label">Supplier</label><select className="input" required value={payment.supplierId} onChange={(e) => setPayment({ ...payment, supplierId: e.target.value })}><option value="">Select supplier</option>{(db.suppliers || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <div className="field"><label className="label">Payment date</label><input className="input" required type="date" value={payment.date} onChange={(e) => setPayment({ ...payment, date: e.target.value })} /></div>
        <div className="field"><label className="label">Amount (AED)</label><input className="input" required type="number" min="0.01" step="0.01" value={payment.amount} onChange={(e) => setPayment({ ...payment, amount: e.target.value })} /></div>
        <div className="field"><label className="label">Method</label><select className="input" value={payment.method} onChange={(e) => setPayment({ ...payment, method: e.target.value })}><option>Bank transfer</option><option>Cash</option><option>Card</option><option>Cheque</option></select></div>
        <div className="field"><label className="label">Operation no. (optional)</label><input className="input" value={payment.opNo} onChange={(e) => setPayment({ ...payment, opNo: e.target.value })} /></div>
        <div className="field"><label className="label">Payment reference</label><input className="input" value={payment.reference} onChange={(e) => setPayment({ ...payment, reference: e.target.value })} /></div>
        <div className="field"><button className="btn primary" type="submit">Record payment</button></div>
      </form>
    </div></div>
    <div className="card" style={{ padding: 16, marginBottom: 16 }}>
      <strong>Suppliers by country</strong>
      <div className="chips" style={{ marginTop: 8 }}>
        {countryCounts.length === 0 && <span className="muted-text">No suppliers yet.</span>}
        {countryCounts.map(([c, n]) => <span key={c} className="chip on">{c} · {n}</span>)}
      </div>
    </div>
    <CrudPage title="Suppliers" subtitle="Keep hotels, transport, tours and other suppliers separate from customers." icon={Building2} coll="suppliers" itemName="supplier" newLabel="Add supplier"
      fields={fields} defaults={{ category: 'Transport', businessType: 'Inbound Dubai' }} searchKeys={['name', 'country', 'contact']}
      filters={[
        { key: 'country', label: 'Country', options: (d) => countryOptions(d) },
        { key: 'businessType', label: 'Package type', options: ['Inbound Dubai', 'Outbound', 'Both'] },
        { key: 'category', label: 'Service', options: ['Hotel', 'Transport', 'Tours', 'Visa', 'Flights', 'Other'] },
      ]}
      columns={[{ key: 'name', label: 'Supplier', render: (r) => <strong>{r.name}</strong>, sub: (r) => r.contact }, { key: 'category', label: 'Service' }, { key: 'businessType', label: 'Type' }, { key: 'country', label: 'Country' }, { key: 'phone', label: 'Phone' }]} />
  </div>;
}
