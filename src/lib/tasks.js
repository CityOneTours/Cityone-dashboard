import { useEffect, useState } from 'react';
import { addDays, nowLocal, todayStr, uid } from './utils';

// Personal follow-up tasks. Every user has their own list (task.userId).
// Times are local "YYYY-MM-DDTHH:MM" strings, same as the rest of the app,
// so they compare correctly as plain strings.

const toLocalStr = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
export const plusMinutes = (m) => toLocalStr(new Date(Date.now() + m * 60000));

// Quick due-time choices, used in the task form and in reminder pop-ups.
export const DUE_PRESETS = [
  { label: 'In 15 min', at: () => plusMinutes(15) },
  { label: 'In 1 hr', at: () => plusMinutes(60) },
  { label: 'In 3 hr', at: () => plusMinutes(180) },
  { label: 'Tomorrow 10:00', at: () => `${addDays(todayStr(), 1)}T10:00` },
];

export const makeTask = (o) => ({
  id: uid('tsk'),
  userId: '',
  title: '',
  note: '',
  dueAt: plusMinutes(60),
  status: 'Open',
  leadId: '',
  leadName: '',
  leadPhone: '',
  leadEmail: '',
  createdAt: new Date().toISOString(),
  doneAt: null,
  ...o,
});

// Re-renders the caller every `ms` so "due" and "overdue" stay current.
export function useNow(ms = 15000) {
  const [now, setNow] = useState(nowLocal());
  useEffect(() => {
    const t = setInterval(() => setNow(nowLocal()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export const isDue = (t, now) => t.status === 'Open' && t.dueAt <= now;

// Splits open tasks into Overdue / Today / Later, each sorted by due time.
export function groupOpen(tasks, now) {
  const today = now.slice(0, 10);
  const groups = { overdue: [], today: [], later: [] };
  tasks.forEach((t) => {
    if (t.dueAt < now) groups.overdue.push(t);
    else if (t.dueAt.slice(0, 10) === today) groups.today.push(t);
    else groups.later.push(t);
  });
  const byDue = (a, b) => a.dueAt.localeCompare(b.dueAt);
  groups.overdue.sort(byDue);
  groups.today.sort(byDue);
  groups.later.sort(byDue);
  return groups;
}

// "in 35 min", "in 2 hr", "due now", "1 hr overdue"
export function relLabel(dueAt, now) {
  const diff = Math.round((new Date(dueAt) - new Date(now)) / 60000);
  const abs = Math.abs(diff);
  const txt = abs < 60 ? `${abs} min` : abs < 1440 ? `${Math.round(abs / 60)} hr` : `${Math.round(abs / 1440)} d`;
  if (diff === 0) return 'due now';
  return diff < 0 ? `${txt} overdue` : `in ${txt}`;
}
