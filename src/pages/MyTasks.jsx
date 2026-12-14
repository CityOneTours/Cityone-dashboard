import React, { useMemo, useState } from 'react';
import { BellRing, Check, ListChecks, MessageCircle, Pencil, Phone, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Badge, Card, Empty, PageHeader, Tabs, useConfirm, useToast } from '../lib/ui';
import { useDB } from '../lib/store';
import { DUE_PRESETS, groupOpen, relLabel, useNow } from '../lib/tasks';
import { clsx, fmtDateTime, waLink } from '../lib/utils';
import TaskModal from '../components/TaskModal';

// Each user's own task bar. Users only ever see their own tasks.
export default function MyTasks() {
  const { db, user, patch } = useDB();
  const toast = useToast();
  const confirm = useConfirm();
  const now = useNow(15000);
  const [tab, setTab] = useState('open');
  const [editing, setEditing] = useState(null); // null | 'new' | task
  const [perm, setPerm] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'));

  const mine = useMemo(() => (db.tasks || []).filter((t) => t.userId === user.id), [db.tasks, user.id]);
  const open = useMemo(() => mine.filter((t) => t.status === 'Open'), [mine]);
  const doneList = useMemo(() => mine.filter((t) => t.status === 'Done').sort((a, b) => String(b.doneAt).localeCompare(String(a.doneAt))), [mine]);
  const groups = useMemo(() => groupOpen(open, now), [open, now]);

  const update = (id, change) => patch((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...change } : t)) }));
  const done = (t) => { update(t.id, { status: 'Done', doneAt: new Date().toISOString() }); toast.success('Task marked done.'); };
  const reopen = (t) => update(t.id, { status: 'Open', doneAt: null });
  const snooze = (t, label) => {
    const p = DUE_PRESETS.find((x) => x.label === label);
    if (p) update(t.id, { dueAt: p.at() });
  };
  const remove = async (t) => {
    if (await confirm({ title: 'Delete task?', message: `"${t.title}" will be removed.`, confirmText: 'Delete', danger: true })) {
      patch((d) => ({ ...d, tasks: d.tasks.filter((x) => x.id !== t.id) }));
      toast.success('Task deleted.');
    }
  };
  const askNotif = async () => {
    const p = await Notification.requestPermission();
    setPerm(p);
    toast[p === 'granted' ? 'success' : 'info'](p === 'granted' ? 'Desktop alerts are on.' : 'Desktop alerts stay off. Pop-up reminders still show in the dashboard.');
  };

  const counts = { overdue: groups.overdue.length, today: groups.today.length };

  return (
    <div className="page">
      <PageHeader
        icon={ListChecks}
        title="My Tasks"
        subtitle="Your personal follow-ups. Set a time and you will get a reminder pop-up when it is due."
        actions={<>
          {perm === 'default' && <button className="btn" onClick={askNotif}><BellRing size={16} /> Enable desktop alerts</button>}
          <button className="btn primary" onClick={() => setEditing('new')}><Plus size={16} /> New task</button>
        </>}
      />

      <div className="task-stats">
        <div className="task-stat red"><strong>{counts.overdue}</strong><span>Overdue</span></div>
        <div className="task-stat amber"><strong>{counts.today}</strong><span>Due today</span></div>
        <div className="task-stat blue"><strong>{groups.later.length}</strong><span>Later</span></div>
        <div className="task-stat green"><strong>{doneList.length}</strong><span>Done</span></div>
      </div>

      <Card pad={false}>
        <div className="filters">
          <Tabs tabs={[{ value: 'open', label: 'Open', count: open.length }, { value: 'done', label: 'Done', count: doneList.length }]} value={tab} onChange={setTab} />
        </div>

        {tab === 'open' && (open.length === 0 ? (
          <Empty icon={ListChecks} title="No open tasks" text="Add a follow-up from Enquiries, or click New task. Example: customer says “call me in 1 hr” → set the reminder for 1 hr." />
        ) : (
          <div className="task-list">
            {[['overdue', 'Overdue'], ['today', 'Due today'], ['later', 'Later']].map(([key, label]) =>
              groups[key].length ? (
                <div key={key} className="task-section">
                  <h4 className={clsx('task-section-title', key)}>{label} <span>{groups[key].length}</span></h4>
                  {groups[key].map((t) => <TaskRow key={t.id} t={t} now={now} onDone={done} onSnooze={snooze} onEdit={setEditing} onDelete={remove} />)}
                </div>
              ) : null
            )}
          </div>
        ))}

        {tab === 'done' && (doneList.length === 0 ? (
          <Empty icon={Check} title="Nothing completed yet" text="Tasks you mark as done will appear here." />
        ) : (
          <div className="task-list">
            {doneList.map((t) => (
              <div key={t.id} className="task-row done">
                <span className="task-check on"><Check size={14} /></span>
                <div className="task-main">
                  <strong>{t.title}</strong>
                  <div className="task-meta">{[t.leadName, t.leadPhone].filter(Boolean).join(' · ') || '—'}</div>
                </div>
                <div className="task-when"><small>Done {fmtDateTime(t.doneAt)}</small></div>
                <div className="row-actions">
                  <button className="icon-btn" title="Reopen" aria-label="Reopen" onClick={() => reopen(t)}><RotateCcw size={15} /></button>
                  <button className="icon-btn danger-text" title="Delete" aria-label="Delete" onClick={() => remove(t)}><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </Card>

      {editing && <TaskModal task={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function TaskRow({ t, now, onDone, onSnooze, onEdit, onDelete }) {
  const overdue = t.dueAt < now;
  return (
    <div className={clsx('task-row', overdue && 'overdue')}>
      <button className="task-check" title="Mark done" aria-label="Mark done" onClick={() => onDone(t)}><Check size={14} /></button>
      <div className="task-main">
        <strong>{t.title}</strong>
        {t.note && <p>{t.note}</p>}
        <div className="task-meta">{[t.leadName, t.leadPhone].filter(Boolean).join(' · ')}</div>
      </div>
      <div className="task-when">
        <Badge tone={overdue ? 'red' : 'blue'}>{relLabel(t.dueAt, now)}</Badge>
        <small>{fmtDateTime(t.dueAt)}</small>
      </div>
      <div className="row-actions">
        {t.leadPhone && <a className="icon-btn" title="Call" aria-label="Call" href={`tel:${t.leadPhone}`}><Phone size={15} /></a>}
        {t.leadPhone && <a className="icon-btn" title="WhatsApp" aria-label="WhatsApp" href={waLink(t.leadPhone)} target="_blank" rel="noreferrer"><MessageCircle size={15} /></a>}
        <select className="input task-snooze" value="" aria-label="Snooze" onChange={(e) => e.target.value && onSnooze(t, e.target.value)}>
          <option value="">Snooze…</option>
          {DUE_PRESETS.map((p) => <option key={p.label} value={p.label}>{p.label}</option>)}
        </select>
        <button className="icon-btn" title="Edit" aria-label="Edit" onClick={() => onEdit(t)}><Pencil size={15} /></button>
        <button className="icon-btn danger-text" title="Delete" aria-label="Delete" onClick={() => onDelete(t)}><Trash2 size={15} /></button>
      </div>
    </div>
  );
}
