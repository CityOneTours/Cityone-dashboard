import React, { useEffect, useRef, useState } from 'react';
import { Eye, RotateCcw, Save, Send } from 'lucide-react';
import { Modal, useToast } from '../lib/ui';
import { slugify } from '../lib/utils';
import { useDB } from '../lib/store';
import { FormFields, validateForm } from './Fields';

/**
 * Generic form dialog.
 *  - fields:       array of field configs (see Fields.jsx)
 *  - initial:      starting values
 *  - draftKey:     if set, unsaved changes are auto-saved in the browser and restored next time
 *  - statusField:  { name:'status', draft:'Draft', publish:'Published' } shows Save draft / Publish buttons
 *  - onFieldChange(next, name, value, prev, db) -> extra patch (auto-fill, calculations)
 *  - preview(form, db) -> JSX  shows a Preview button
 */
export default function FormModal({
  title, subtitle, fields, initial, draftKey, statusField, preview, onFieldChange, onSave, onClose,
  size = 'lg', saveLabel = 'Save changes', extraFooter,
}) {
  const { db } = useDB();
  const toast = useToast();
  const storageKey = draftKey ? `tourdesk_draft_${draftKey}` : null;
  const [restored, setRestored] = useState(false);
  const [form, setForm] = useState(() => {
    if (storageKey) {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) return { ...initial, ...JSON.parse(raw) };
      } catch (e) { /* ignore */ }
    }
    return initial;
  });
  const [errors, setErrors] = useState({});
  const [savedAt, setSavedAt] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (storageKey && localStorage.getItem(storageKey)) setRestored(true);
  }, [storageKey]);

  // auto-save draft
  useEffect(() => {
    if (!storageKey) return;
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(form));
        setSavedAt(new Date());
      } catch (e) { /* storage full: skip */ }
    }, 700);
    return () => clearTimeout(t);
  }, [form, storageKey]);

  const setField = (name, value) => {
    setForm((prev) => {
      let next = { ...prev, [name]: value };
      fields.filter((x) => x.type === 'slug' && x.from === name).forEach((x) => {
        if (!prev[x.name] || prev[x.name] === slugify(prev[name] || '')) next[x.name] = slugify(value);
      });
      if (onFieldChange) next = { ...next, ...(onFieldChange(next, name, value, prev, db) || {}) };
      return next;
    });
    setErrors((e) => ({ ...e, [name]: undefined }));
  };

  const discardDraft = () => {
    if (storageKey) localStorage.removeItem(storageKey);
    setForm(initial);
    setRestored(false);
    setSavedAt(null);
  };

  const submit = (status) => {
    let data = { ...form };
    if (statusField && status) data[statusField.name] = status;
    const errs = validateForm(fields, data, db);
    if (Object.keys(errs).length) {
      setErrors(errs);
      toast.error('Please fix the highlighted fields.');
      setTimeout(() => document.querySelector('.modal .has-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
      return;
    }
    fields.forEach((f) => {
      if (f.type === 'number') data[f.name] = data[f.name] === '' || data[f.name] == null ? 0 : Number(data[f.name]);
    });
    if (storageKey) localStorage.removeItem(storageKey);
    onSave(data, status);
  };

  return (
    <>
      <Modal
        title={title}
        subtitle={subtitle}
        size={size}
        onClose={onClose}
        footer={
          <>
            <span className="autosave">
              {savedAt ? `Draft auto-saved ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : storageKey ? 'Changes are auto-saved as a draft' : ''}
            </span>
            <span className="spacer" />
            {extraFooter}
            <button className="btn ghost" onClick={onClose}>Cancel</button>
            {preview && <button className="btn" onClick={() => setShowPreview(true)}><Eye size={16} /> Preview</button>}
            {statusField ? (
              <>
                <button className="btn" onClick={() => submit(statusField.draft)}><Save size={16} /> Save draft</button>
                <button className="btn primary" onClick={() => submit(statusField.publish)}><Send size={16} /> Publish</button>
              </>
            ) : (
              <button className="btn primary" onClick={() => submit()}><Save size={16} /> {saveLabel}</button>
            )}
          </>
        }
      >
        {restored && (
          <div className="notice">
            <span>We restored your unsaved changes from last time.</span>
            <button className="btn sm ghost" onClick={discardDraft}><RotateCcw size={14} /> Start over</button>
          </div>
        )}
        <FormFields fields={fields} form={form} setField={setField} errors={errors} />
      </Modal>
      {showPreview && (
        <Modal top size="md" title="Preview" subtitle="This is how the item will look on your website." onClose={() => setShowPreview(false)}>
          {preview(form, db)}
        </Modal>
      )}
    </>
  );
}
