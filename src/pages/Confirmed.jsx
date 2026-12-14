import React, { useState } from 'react';
import { ClipboardCheck, Download, FileText, Inbox } from 'lucide-react';
import { Badge, Card, Empty, PageHeader, useToast } from '../lib/ui';
import { useDB, useFmt } from '../lib/store';
import { exportSheet } from '../lib/excel';
import { fmtDate } from '../lib/utils';

export default function Confirmed() {
  const { db, patch } = useDB();
  const toast = useToast();
  const fmt = useFmt();
  const staff = db.users.filter((u) => u.active && ['Operator', 'Manager', 'Admin'].includes(u.role));

  // Assigning ops staff here also moves every Daily Operations row of this booking to that person.
  const assign = (c, userId) => {
    const who = db.users.find((u) => u.id === userId);
    patch((d) => ({
      ...d,
      confirmed: d.confirmed.map((x) => (x.id === c.id ? { ...x, opsStaffId: userId, opsStaff: who?.name || '' } : x)),
      operations: d.operations.map((o) => (o.opNo === c.opNo ? { ...o, opsStaffId: userId, opsStaff: who?.name || '' } : o)),
    }));
    toast.success(who ? `Assigned to ${who.name}.` : 'Assignment cleared.');
  };
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const rows = db.confirmed.filter((c) => (!type || (c.businessType || 'Inbound Dubai') === type) && (!q.trim() || [c.opNo, c.token, c.customer].some((x) => String(x).toLowerCase().includes(q.toLowerCase()))));

  return (
    <div className="page">
      <PageHeader
        icon={ClipboardCheck}
        title="Confirmed packages"
        subtitle="Packages confirmed from Costing — feeds Daily Operations and Invoices."
        actions={
          <button
            className="btn"
            onClick={() =>
              exportSheet(
                'confirmed-packages',
                [{ label: 'Op No', key: 'opNo' }, { label: 'Token', key: 'token' }, { label: 'Customer', key: 'customer' }, { label: 'Travel from', key: 'travelFrom' }, { label: 'Travel to', key: 'travelTo' }, { label: 'Package', key: 'variantLabel' }, { label: 'Total', key: 'total' }, { label: 'Status', key: 'status' }],
                rows,
                db
              )
            }
          >
            <Download size={16} /> Export Excel
          </button>
        }
      />
      <Card pad={false}>
        <div className="filters"><div className="search"><input placeholder="Search operation no, token or customer…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div><select className="input" value={type} onChange={(e) => setType(e.target.value)}><option value="">All packages</option><option>Inbound Dubai</option><option>Outbound</option></select><span className="count">{rows.length} confirmed</span></div>
        {rows.length === 0 ? (
          <Empty icon={Inbox} title="No confirmed packages yet" text="Confirm a costing sheet to see it listed here." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Operation</th><th>Customer</th><th>Package</th><th>Travel dates</th><th>Pax</th><th>Total</th><th>Ops / Sales</th><th>Invoice</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map((c) => {
                  const inv = db.invoices.find((i) => i.id === c.invoiceId);
                  return (
                    <tr key={c.id}>
                      <td><strong>{c.opNo}</strong><div className="cell-sub">{c.token}</div></td>
                      <td>{c.customer}<div className="cell-sub">{c.phone}</div></td>
                      <td>{c.businessType || 'Inbound Dubai'} · {c.variantLabel}</td>
                      <td>{fmtDate(c.travelFrom)} – {fmtDate(c.travelTo)}</td>
                      <td>{c.adults}A / {c.children}C</td>
                      <td><b>{fmt(c.total)}</b><div className="cell-sub">PP {fmt(c.pp)}</div></td>
                      <td><select className="input sm" value={c.opsStaffId || ''} onChange={(e) => assign(c, e.target.value)} aria-label="Ops staff"><option value="">Unassigned</option>{staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select><div className="cell-sub">Sales: {db.users.find((u) => u.id === c.ownerId)?.name || c.salesStaff || '—'}</div></td>
                      <td>{inv ? <span className="inline-flex"><FileText size={14} /> {inv.invoiceNo}</span> : '—'}</td>
                      <td><Badge>{c.status}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
