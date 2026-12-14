import React, { useState } from 'react';
import { useDB } from '../lib/store';
import { Modal, useToast } from '../lib/ui';
import { DUE_PRESETS, makeTask, plusMinutes } from '../lib/tasks';

// Create or edit a personal follow-up task.
// Pass `task` to edit, or `lead` ({ id, name, phone, email }) to prefill from an enquiry.
export default function TaskModal({ task, lead, onClose }) {
  const { user, patch } = useDB();
  const toast = useToast();
  const [f, setF] = useState(() =>
    task
      ? { ...task }
      : {
          title: lead ? `Call back ${lead.name}` : '',
          note: '',
          dueAt: plusMinutes(60),
          leadId: lead?.id || '',
          leadName: lead?.name || '',
          leadPhone: lead?.phone || '',
          leadEmail: lead?.email || '',
        }
  );
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  const save = () => {
    if (!f.title.trim()) return toast.error('Write what needs to be done.');
    if (!f.dueAt) return toast.error('Pick a reminder time.');
    if (task) {
      patch((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === task.id ? { ...t, ...f } : t)) }));
      toast.success('Task updated.');
    } else {
      const t = makeTask({ ...f, userId: user.id });
      patch((d) => ({ ...d, tasks: [t, ...d.tasks] }));
      toast.success('Task saved. You will get a reminder at the set time.');
    }
    onClose();
  };

  return (
    <Modal
      top
      title={task ? 'Edit task' : 'New task'}
      subtitle="You will get a pop-up reminder at the time you set."
      onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save task</button></>}
    >
      <div className="form-grid">
        <div className="field span2"><label className="label">What needs to be done?</label><input className="input" value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Call back Rahul about Dubai quote" /></div>
        <div className="field"><label className="label">Remind me at</label><input className="input" type="datetime-local" value={f.dueAt} onChange={(e) => set('dueAt', e.target.value)} /></div>
        <div className="field"><label className="label">Quick set</label>
          <div className="chips">{DUE_PRESETS.map((p) => <button type="button" key={p.label} className="chip" onClick={() => set('dueAt', p.at())}>{p.label}</button>)}</div>
        </div>
        <div className="field"><label className="label">Customer name</label><input className="input" value={f.leadName} onChange={(e) => set('leadName', e.target.value)} /></div>
        <div className="field"><label className="label">Customer phone</label><input className="input" type="tel" value={f.leadPhone} onChange={(e) => set('leadPhone', e.target.value)} /></div>
        <div className="field span2"><label className="label">Notes (optional)</label><textarea className="input" rows={3} value={f.note} onChange={(e) => set('note', e.target.value)} placeholder="e.g. Customer said call after 1 hr, wants 4-star hotel" /></div>
      </div>
    </Modal>
  );
}
