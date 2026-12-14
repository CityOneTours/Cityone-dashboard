import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ClipboardCheck, Inbox, ListChecks } from 'lucide-react';
import { Badge, Card, Empty, PageHeader, StatCard } from '../lib/ui';
import { useDB } from '../lib/store';
import { OPS_STATUS } from '../lib/calc';
import { useNow } from '../lib/tasks';
import { addDays, fmtDate, fmtDateTime, todayStr } from '../lib/utils';

// Sales & operations dashboard.
// scope 'mine': operators and other staff see only their own work.
// scope 'all':  Admin and Manager see the whole Sales & operations picture.
// No website statistics on this page.
export default function MyWork({ scope = 'mine' }) {
  const { db, user, patch } = useDB();
  const nav = useNavigate();
  const now = useNow(30000);
  const all = scope === 'all';
  const today = todayStr();
  const weekEnd = addDays(today, 7);
  const first = user.name.split(' ')[0];

  const ops = useMemo(() => (all ? db.operations : db.operations.filter((o) => o.opsStaffId === user.id)), [db.operations, user.id, all]);
  const todayOps = useMemo(() => ops.filter((o) => o.date === today).sort(byPickup), [ops, today]);
  const upcoming = useMemo(() => ops.filter((o) => o.date > today && o.date <= weekEnd).sort((a, b) => (a.date + (a.pickupTime || '')).localeCompare(b.date + (b.pickupTime || ''))), [ops, today, weekEnd]);
  const myTasks = useMemo(() => (db.tasks || []).filter((t) => t.userId === user.id && t.status === 'Open'), [db.tasks, user.id]);
  const overdue = myTasks.filter((t) => t.dueAt < now).length;
  const enquiries = useMemo(() => (all ? db.enquiries : db.enquiries.filter((e) => e.ownerId === user.id)).slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))), [db.enquiries, user.id, all]);
  const bookings = useMemo(() => (all ? db.confirmed : db.confirmed.filter((c) => c.ownerId === user.id || c.opsStaffId === user.id)), [db.confirmed, user.id, all]);
  const unassigned = all ? db.confirmed.filter((c) => !c.opsStaffId && c.status !== 'Cancelled').length : 0;
  const invoicesDue = all ? db.invoices.filter((i) => i.status !== 'Paid' && i.dueDate && i.dueDate < today).length : 0;

  const setStatus = (row, status) =>
    patch((d) => ({ ...d, operations: d.operations.map((o) => (o.id === row.id ? { ...o, status } : o)) }));

  return (
    <div className="page">
      <PageHeader
        title={all ? 'Sales & operations overview' : `Hi ${first}, here is your work`}
        subtitle={all ? `Today is ${fmtDate(today)}. Whole team, all bookings and services.` : `Today is ${fmtDate(today)}. Only your own bookings, services and follow-ups are shown here.`}
      />

      <div className="stat-grid">
        <StatCard icon={CalendarDays} label={all ? 'Services today' : 'My services today'} value={todayOps.length} to="/operations" tone="blue" />
        <StatCard icon={CalendarDays} label="Next 7 days" value={upcoming.length} to="/operations" tone="green" />
        <StatCard icon={ListChecks} label={all ? 'Overdue invoices' : 'Open follow-ups'} value={all ? invoicesDue : myTasks.length} hint={all ? '' : overdue ? `${overdue} overdue` : 'none overdue'} to={all ? '/invoices' : '/tasks'} tone={all ? 'red' : overdue ? 'red' : 'amber'} />
        <StatCard icon={Inbox} label={all ? 'Enquiries' : 'My enquiries'} value={enquiries.length} to="/enquiries" tone="violet" />
        <StatCard icon={ClipboardCheck} label={all ? 'Confirmed bookings' : 'My bookings'} value={bookings.length} hint={all && unassigned ? `${unassigned} without ops staff` : ''} to="/confirmed" tone="teal" />
      </div>

      <Card title={all ? 'Services today (all staff)' : 'Services assigned to me today'} subtitle={fmtDate(today)} className="mt" pad={false}>
        {todayOps.length === 0 ? (
          <Empty icon={CalendarDays} title="No services today" text={all ? 'Nothing is scheduled for today.' : 'Services assigned to you appear here as soon as they are assigned.'} />
        ) : (
          <ServiceTable rows={todayOps} onStatus={setStatus} showStaff={all} />
        )}
      </Card>

      <div className="grid-2 mt">
        <Card title="Next 7 days" subtitle={all ? 'All services' : 'Services assigned to you'} action={<button className="btn sm ghost" onClick={() => nav('/operations')}>Open Daily operations</button>} pad={false}>
          {upcoming.length === 0 ? <Empty icon={CalendarDays} title="Nothing scheduled" text="No services in the next 7 days." /> : <ServiceTable rows={upcoming} onStatus={setStatus} showDate showStaff={all} />}
        </Card>

        <Card title="My follow-ups" action={<button className="btn sm ghost" onClick={() => nav('/tasks')}>Open My Tasks</button>}>
          {myTasks.length === 0 ? <p className="muted-text">No open follow-ups. Add one from Enquiries.</p> : (
            <ul className="mini-list">
              {[...myTasks].sort((a, b) => a.dueAt.localeCompare(b.dueAt)).slice(0, 8).map((t) => (
                <li key={t.id} onClick={() => nav('/tasks')}>
                  <span className="mini-icon"><ListChecks size={16} /></span>
                  <span><strong>{t.title}</strong><small>{fmtDateTime(t.dueAt)}{t.leadName ? ` · ${t.leadName}` : ''} {t.dueAt < now && <Badge tone="red">Overdue</Badge>}</small></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid-2 mt">
        <Card title={all ? 'Recent enquiries' : 'My recent enquiries'} action={<button className="btn sm ghost" onClick={() => nav('/enquiries')}>View all</button>}>
          {enquiries.length === 0 ? <p className="muted-text">No enquiries yet.</p> : (
            <ul className="mini-list">
              {enquiries.slice(0, 6).map((e) => (
                <li key={e.id} onClick={() => nav('/enquiries')}>
                  <span className="mini-icon"><Inbox size={16} /></span>
                  <span><strong>{e.name}</strong><small>{e.destination} · {fmtDate(e.createdAt)}{all && e.ownerName ? ` · ${e.ownerName}` : ''} · <Badge>{e.status}</Badge></small></span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={all ? 'Recent bookings' : 'My bookings'} action={<button className="btn sm ghost" onClick={() => nav('/confirmed')}>View all</button>}>
          {bookings.length === 0 ? <p className="muted-text">No confirmed bookings yet.</p> : (
            <ul className="mini-list">
              {bookings.slice(0, 6).map((c) => (
                <li key={c.id} onClick={() => nav('/confirmed')}>
                  <span className="mini-icon"><ClipboardCheck size={16} /></span>
                  <span><strong>{c.opNo} · {c.customer}</strong><small>{fmtDate(c.travelFrom)} – {fmtDate(c.travelTo)} · <Badge>{c.status}</Badge></small></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

const byPickup = (a, b) => (a.pickupTime || '99:99').localeCompare(b.pickupTime || '99:99');

function ServiceTable({ rows, onStatus, showDate, showStaff }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {showDate && <th>Date</th>}
            <th>Pickup</th><th>Op / Client</th><th>Pax</th><th>Service</th><th>Pickup point</th><th>Driver</th>{showStaff && <th>Ops staff</th>}<th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              {showDate && <td>{fmtDate(r.date)}</td>}
              <td>{r.pickupTime || '—'}</td>
              <td><strong>{r.opNo || '—'}</strong><div className="cell-sub">{r.clientName}</div></td>
              <td>{r.adults}A / {r.children}C</td>
              <td>{r.service || '—'}</td>
              <td>{r.pickupPoint || '—'}</td>
              <td>{r.driverName || 'Not assigned'}{r.driverContact && <div className="cell-sub">{r.driverContact}</div>}</td>
              {showStaff && <td>{r.opsStaff || 'Unassigned'}</td>}
              <td>
                <select className="input sm" value={r.status} onChange={(e) => onStatus(r, e.target.value)} aria-label="Service status">
                  {OPS_STATUS.map((v) => <option key={v}>{v}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
