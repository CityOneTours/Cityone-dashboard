import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlarmClock, Check, MessageCircle, Phone, X } from 'lucide-react';
import { useDB } from '../lib/store';
import { DUE_PRESETS, isDue, relLabel, useNow } from '../lib/tasks';
import { waLink } from '../lib/utils';
import { playChime } from '../lib/sound';

// Pop-up reminders for the signed-in user's due tasks.
// Shown on every page while the dashboard is open. Also sends a desktop
// notification when the browser permission has been granted.
export default function TaskAlerts() {
  const { db, user, patch } = useDB();
  const now = useNow(15000);
  const nav = useNavigate();
  const [hidden, setHidden] = useState(() => new Set()); // hidden for this session only
  const notified = useRef(new Set());

  const visible = useMemo(
    () =>
      (db.tasks || [])
        .filter((t) => t.userId === user?.id && isDue(t, now) && !hidden.has(t.id + '@' + t.dueAt))
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
    [db.tasks, user?.id, now, hidden]
  );

  const dueKey = visible.map((t) => t.id + '@' + t.dueAt).join('|');
  useEffect(() => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    visible.forEach((t) => {
      const k = t.id + '@' + t.dueAt;
      if (notified.current.has(k)) return;
      notified.current.add(k);
      try {
        new Notification(`Task due: ${t.title}`, {
          body: [t.leadName, t.leadPhone, t.note].filter(Boolean).join(' · '),
          tag: t.id,
        });
      } catch (e) {
        /* some browsers block notifications outside a secure context */
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueKey]);

  const chimed = useRef(new Set());
  useEffect(() => {
    let fresh = false;
    visible.forEach((t) => {
      const k = t.id + '@' + t.dueAt;
      if (!chimed.current.has(k)) { chimed.current.add(k); fresh = true; }
    });
    if (fresh) playChime();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueKey]);

  const update = (id, change) => patch((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...change } : t)) }));
  const done = (t) => update(t.id, { status: 'Done', doneAt: new Date().toISOString() });
  const snooze = (t, p) => update(t.id, { dueAt: p.at() });
  const hide = (t) => setHidden((h) => new Set(h).add(t.id + '@' + t.dueAt));

  if (!visible.length) return null;

  return (
    <div className="task-alerts" role="alert" aria-live="assertive">
      {visible.slice(0, 3).map((t) => (
        <div className="task-alert" key={t.id}>
          <div className="task-alert-head">
            <AlarmClock size={18} />
            <strong>Task reminder</strong>
            <span>{relLabel(t.dueAt, now)}</span>
            <button className="icon-btn" aria-label="Hide for now" title="Hide for now" onClick={() => hide(t)}><X size={14} /></button>
          </div>
          <div className="task-alert-title">{t.title}</div>
          {(t.leadName || t.leadPhone) && <small className="task-alert-lead">{[t.leadName, t.leadPhone].filter(Boolean).join(' · ')}</small>}
          {t.note && <small className="task-alert-lead">{t.note}</small>}
          <div className="task-alert-actions">
            <button className="btn sm primary" onClick={() => done(t)}><Check size={14} /> Done</button>
            {DUE_PRESETS.slice(0, 2).map((p) => (
              <button key={p.label} className="btn sm" onClick={() => snooze(t, p)}>{p.label}</button>
            ))}
            {t.leadPhone && <a className="btn sm ghost" href={`tel:${t.leadPhone}`}><Phone size={14} /> Call</a>}
            {t.leadPhone && <a className="btn sm ghost" href={waLink(t.leadPhone)} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a>}
          </div>
        </div>
      ))}
      {visible.length > 3 && (
        <button className="btn sm task-alert-more" onClick={() => nav('/tasks')}>+{visible.length - 3} more · open My Tasks</button>
      )}
    </div>
  );
}
