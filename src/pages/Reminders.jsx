import React, { useMemo, useState } from 'react';
import { BellRing, Check, Inbox, Plus, Send, Trash2, X } from 'lucide-react';
import { Badge, Card, Empty, Modal, PageHeader, Tabs, useToast } from '../lib/ui';
import { useDB } from '../lib/store';
import { CHANNELS, makeReminder, RECIPIENT_ROLES, REMINDER_TYPES } from '../lib/reminders';
import { fmtDateTime, nowLocal } from '../lib/utils';

export default function Reminders() {
  const { db, patch, sendReminderNow } = useDB();
  const toast = useToast();
  const [tab, setTab] = useState('upcoming');
  const [q, setQ] = useState('');
  const [newOpen, setNewOpen] = useState(false);

  const rows = useMemo(() => {
    let r = [...db.reminders];
    if (tab === 'upcoming') r = r.filter((x) => ['Scheduled', 'Rescheduled'].includes(x.status));
    else if (tab === 'sent') r = r.filter((x) => x.status === 'Sent');
    else if (tab === 'failed') r = r.filter((x) => x.status === 'Failed');
    if (q.trim()) { const n = q.trim().toLowerCase(); r = r.filter((x) => [x.customer, x.opNo, x.token, x.recipientName].some((v) => String(v || '').toLowerCase().includes(n))); }
    return r.sort((a, b) => String(b.scheduledAt).localeCompare(String(a.scheduledAt)));
  }, [db.reminders, tab, q]);

  const cancel = (r) => patch((d) => ({ ...d, reminders: d.reminders.map((x) => (x.id === r.id ? { ...x, status: 'Cancelled' } : x)) }));
  const complete = (r) => patch((d) => ({ ...d, reminders: d.reminders.map((x) => (x.id === r.id ? { ...x, status: 'Completed' } : x)) }));
  const reschedule = (r) => {
    const when = window.prompt('New date & time (YYYY-MM-DDTHH:MM)', r.scheduledAt);
    if (!when) return;
    patch((d) => ({ ...d, reminders: d.reminders.map((x) => (x.id === r.id ? { ...x, scheduledAt: when, status: 'Rescheduled' } : x)) }));
    toast.success('Reminder rescheduled.');
  };
  const sendNow = (r) => { sendReminderNow(r.id); toast.success('Reminder sent.'); };

  return (
    <div className="page">
      <PageHeader icon={BellRing} title="Reminders" subtitle="Payment, due-date, follow-up and pickup reminders — sent automatically or on demand." actions={<button className="btn primary" onClick={() => setNewOpen(true)}><Plus size={16} /> New reminder</button>} />

      <Card pad={false}>
        <div className="filters">
          <Tabs tabs={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'sent', label: 'Sent' }, { value: 'failed', label: 'Failed' }, { value: 'all', label: 'All' }]} value={tab} onChange={setTab} />
          <div className="search"><input placeholder="Search customer, op # or recipient…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
          <span className="count">{rows.length} reminders</span>
        </div>
        {rows.length === 0 ? (
          <Empty icon={Inbox} title="Nothing here" text="Reminders you create, or that the system schedules automatically, will show up here." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>When</th><th>Type</th><th>Customer / Op</th><th>Recipient</th><th>Channels</th><th>Status</th><th className="right">Actions</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{fmtDateTime(r.scheduledAt)}</td>
                    <td>{r.type}</td>
                    <td>{r.customer || '—'}<div className="cell-sub">{r.opNo} {r.token}</div></td>
                    <td>{r.recipientName || r.recipientRole}<div className="cell-sub">{r.recipientRole}</div></td>
                    <td><div className="badges">{r.channels.map((c) => <Badge key={c} tone="blue">{c}</Badge>)}</div></td>
                    <td><Badge>{r.status}</Badge></td>
                    <td className="right">
                      <div className="row-actions">
                        {['Scheduled', 'Rescheduled'].includes(r.status) && (
                          <>
                            <button className="icon-btn" title="Send now" aria-label="Send now" onClick={() => sendNow(r)}><Send size={15} /></button>
                            <button className="icon-btn" title="Mark completed" aria-label="Mark completed" onClick={() => complete(r)}><Check size={15} /></button>
                            <button className="icon-btn" title="Reschedule" aria-label="Reschedule" onClick={() => reschedule(r)}><BellRing size={15} /></button>
                            <button className="icon-btn danger-text" title="Cancel" aria-label="Cancel" onClick={() => cancel(r)}><X size={15} /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Reminder history log" className="mt">
        {db.reminderLog.length === 0 ? <p className="muted-text">No reminders have been sent yet.</p> : (
          <div className="table-wrap">
            <table className="table sm">
              <thead><tr><th>Sent at</th><th>Type</th><th>Recipient</th><th>Channels</th><th>Status</th><th>Message</th></tr></thead>
              <tbody>
                {db.reminderLog.slice(0, 40).map((l) => (
                  <tr key={l.id}><td>{fmtDateTime(l.at)}</td><td>{l.type}</td><td>{l.recipient || l.recipientRole}</td><td>{l.channels.join(', ')}</td><td><Badge>{l.status}</Badge></td><td className="truncate">{l.message}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {newOpen && <NewReminder db={db} onClose={() => setNewOpen(false)} />}
    </div>
  );
}

function NewReminder({ db, onClose }) {
  const { patch } = useDB();
  const toast = useToast();
  const [f, setF] = useState({ type: 'Custom', opNo: '', token: '', customer: '', recipientRole: 'Customer', recipientName: '', recipientContact: '', channels: ['Notification'], message: '', scheduledAt: nowLocal() });
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const toggleChannel = (c) => set('channels', f.channels.includes(c) ? f.channels.filter((x) => x !== c) : [...f.channels, c]);
  const save = () => {
    if (!f.message.trim()) return toast.error('Write a reminder message.');
    const r = makeReminder({ ...f, refType: 'manual', createdBy: 'manual' });
    patch((d) => ({ ...d, reminders: [r, ...d.reminders] }));
    toast.success('Reminder scheduled.');
    onClose();
  };
  return (
    <Modal top title="New reminder" subtitle="Create a one-off reminder for a customer, staff member or driver." onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Schedule reminder</button></>}>
      <div className="form-grid">
        <div className="field"><label className="label">Type</label><select className="input" value={f.type} onChange={(e) => set('type', e.target.value)}>{REMINDER_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="field"><label className="label">Recipient role</label><select className="input" value={f.recipientRole} onChange={(e) => set('recipientRole', e.target.value)}>{RECIPIENT_ROLES.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="field"><label className="label">Recipient name</label><input className="input" value={f.recipientName} onChange={(e) => set('recipientName', e.target.value)} /></div>
        <div className="field"><label className="label">Recipient contact</label><input className="input" value={f.recipientContact} onChange={(e) => set('recipientContact', e.target.value)} placeholder="Email or phone" /></div>
        <div className="field"><label className="label">Customer / reference</label><input className="input" value={f.customer} onChange={(e) => set('customer', e.target.value)} /></div>
        <div className="field"><label className="label">Operation no.</label><input className="input" value={f.opNo} onChange={(e) => set('opNo', e.target.value)} /></div>
        <div className="field"><label className="label">Send at</label><input className="input" type="datetime-local" value={f.scheduledAt} onChange={(e) => set('scheduledAt', e.target.value)} /></div>
        <div className="field"><label className="label">Channels</label><div className="chips">{CHANNELS.map((c) => <button type="button" key={c} className={`chip ${f.channels.includes(c) ? 'on' : ''}`} onClick={() => toggleChannel(c)}>{c}</button>)}</div></div>
        <div className="field span2"><label className="label">Message</label><textarea className="input" rows={3} value={f.message} onChange={(e) => set('message', e.target.value)} /></div>
      </div>
    </Modal>
  );
}
