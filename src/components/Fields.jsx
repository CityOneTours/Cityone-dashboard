import React, { useEffect, useRef, useState } from 'react';
import { Bold, Heading2, Italic, Link2, List, ListOrdered, Plus, RefreshCw, Trash2, Underline, Upload, Images } from 'lucide-react';
import { Toggle, Tip } from '../lib/ui';
import { clsx, slugify } from '../lib/utils';
import { useDB } from '../lib/store';
import Img, { MediaPicker } from './Img';

/* ---------------- helpers ---------------- */
export const normOptions = (field, db, form) => {
  const raw = typeof field.options === 'function' ? field.options(db, form) : field.options || [];
  return raw.map((o) => (typeof o === 'object' ? o : { value: o, label: o }));
};

export const isEmpty = (v) =>
  v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && v.length === 0) || (typeof v === 'string' && v === '<p></p>');

export function validateForm(fields, form, db) {
  const errors = {};
  fields.forEach((f) => {
    if (f.type === 'section' || f.type === 'computed') return;
    if (f.show && !f.show(form)) return;
    const v = form[f.name];
    if (f.required && isEmpty(v) && v !== 0) errors[f.name] = `${f.label} is required`;
    else if (!isEmpty(v)) {
      if (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(v)) errors[f.name] = 'Enter a valid email address';
      if (f.type === 'number' && f.min != null && Number(v) < f.min) errors[f.name] = `${f.label} must be at least ${f.min}`;
      if (f.type === 'number' && f.max != null && Number(v) > f.max) errors[f.name] = `${f.label} must be at most ${f.max}`;
      if (f.pattern && !f.pattern.test(v)) errors[f.name] = f.patternMessage || 'Invalid format';
    }
    if (!errors[f.name] && f.validate) {
      const m = f.validate(v, form, db);
      if (m) errors[f.name] = m;
    }
  });
  return errors;
}

/* ---------------- rich text ---------------- */
export function RichText({ value, onChange, placeholder }) {
  const ref = useRef();
  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== (value || '')) ref.current.innerHTML = value || '';
  }, [value]);
  const cmd = (c, arg) => (e) => {
    e.preventDefault();
    ref.current.focus();
    if (c === 'createLink') {
      arg = window.prompt('Link address (https://…)');
      if (!arg) return;
    }
    document.execCommand(c, false, arg);
    onChange(ref.current.innerHTML);
  };
  const tools = [
    ['bold', Bold, 'Bold'], ['italic', Italic, 'Italic'], ['underline', Underline, 'Underline'],
    ['formatBlock', Heading2, 'Heading', 'H3'], ['insertUnorderedList', List, 'Bullet list'],
    ['insertOrderedList', ListOrdered, 'Numbered list'], ['createLink', Link2, 'Add link'],
  ];
  return (
    <div className="rte">
      <div className="rte-bar">
        {tools.map(([c, I, t, a]) => (
          <button key={c} type="button" title={t} aria-label={t} onMouseDown={cmd(c, a)}><I size={15} /></button>
        ))}
      </div>
      <div
        ref={ref}
        className="rte-area"
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder || 'Write here…'}
        onInput={() => onChange(ref.current.innerHTML)}
      />
    </div>
  );
}

/* ---------------- single image ---------------- */
export function ImageField({ value, onChange, folder }) {
  const { uploadFiles } = useDB();
  const [pick, setPick] = useState(false);
  const input = useRef();
  const onFile = async (e) => {
    const ids = await uploadFiles(e.target.files, folder || 'General');
    e.target.value = '';
    if (ids[0]) onChange(ids[0]);
  };
  return (
    <div className="image-field">
      <div className="image-preview"><Img src={value} /></div>
      <div className="image-actions">
        <input ref={input} type="file" accept="image/*" hidden onChange={onFile} />
        <button type="button" className="btn sm" onClick={() => input.current.click()}><Upload size={14} /> Upload</button>
        <button type="button" className="btn sm ghost" onClick={() => setPick(true)}><Images size={14} /> Media library</button>
        {value && <button type="button" className="btn sm ghost danger-text" onClick={() => onChange('')}><Trash2 size={14} /> Remove</button>}
      </div>
      {pick && <MediaPicker folder={folder} onClose={() => setPick(false)} onPick={(ids) => { onChange(ids[0]); setPick(false); }} />}
    </div>
  );
}

/* ---------------- gallery ---------------- */
export function GalleryField({ value = [], onChange, folder }) {
  const { uploadFiles } = useDB();
  const [pick, setPick] = useState(false);
  const input = useRef();
  const onFile = async (e) => {
    const ids = await uploadFiles(e.target.files, folder || 'General');
    e.target.value = '';
    onChange([...value, ...ids]);
  };
  return (
    <div>
      <div className="gallery-grid">
        {value.map((id, i) => (
          <div key={id + i} className="gallery-item">
            <Img src={id} />
            {i === 0 && <em>Cover</em>}
            <button type="button" aria-label="Remove image" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 size={13} /></button>
          </div>
        ))}
      </div>
      <div className="image-actions">
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={onFile} />
        <button type="button" className="btn sm" onClick={() => input.current.click()}><Upload size={14} /> Upload images</button>
        <button type="button" className="btn sm ghost" onClick={() => setPick(true)}><Images size={14} /> Media library</button>
      </div>
      {pick && <MediaPicker multiple folder={folder} onClose={() => setPick(false)} onPick={(ids) => { onChange([...value, ...ids.filter((x) => !value.includes(x))]); setPick(false); }} />}
    </div>
  );
}

/* ---------------- bullet list ---------------- */
export function BulletsField({ value = [], onChange, placeholder }) {
  const set = (i, v) => onChange(value.map((x, j) => (j === i ? v : x)));
  return (
    <div className="list-field">
      {value.map((v, i) => (
        <div key={i} className="list-row">
          <span className="dot" />
          <input className="input" value={v} placeholder={placeholder} onChange={(e) => set(i, e.target.value)} />
          <button type="button" className="icon-btn" aria-label="Remove line" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
        </div>
      ))}
      <button type="button" className="btn sm ghost" onClick={() => onChange([...value, ''])}><Plus size={14} /> Add line</button>
    </div>
  );
}

/* ---------------- day-wise itinerary ---------------- */
export function ItineraryField({ value = [], onChange }) {
  const set = (i, p) => onChange(value.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="list-field">
      {value.map((d, i) => (
        <div key={i} className="itin-row">
          <span className="day-chip">Day {i + 1}</span>
          <div className="itin-fields">
            <input className="input" placeholder="Day title, e.g. Arrival & city tour" value={d.title} onChange={(e) => set(i, { title: e.target.value })} />
            <textarea className="input" rows={2} placeholder="What happens on this day" value={d.desc} onChange={(e) => set(i, { desc: e.target.value })} />
          </div>
          <button type="button" className="icon-btn" aria-label="Remove day" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
        </div>
      ))}
      <button type="button" className="btn sm ghost" onClick={() => onChange([...value, { title: '', desc: '' }])}><Plus size={14} /> Add day</button>
    </div>
  );
}

/* ---------------- one field ---------------- */
export function Field({ field, form, value, onChange, error }) {
  const { db } = useDB();
  const f = field;
  const disabled = f.disabled ? f.disabled(form) : false;
  let control;
  switch (f.type) {
    case 'textarea':
      control = <textarea className="input" rows={f.rows || 3} value={value ?? ''} placeholder={f.placeholder} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
      break;
    case 'richtext':
      control = <RichText value={value} onChange={onChange} placeholder={f.placeholder} />;
      break;
    case 'select': {
      const opts = normOptions(f, db, form);
      control = (
        <select className="input" value={value ?? ''} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
          <option value="">{f.placeholder || 'Select…'}</option>
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
      break;
    }
    case 'multiselect': {
      const opts = normOptions(f, db, form);
      const arr = value || [];
      control = (
        <div className="chips">
          {opts.map((o) => (
            <button type="button" key={o.value} className={clsx('chip', arr.includes(o.value) && 'on')} onClick={() => onChange(arr.includes(o.value) ? arr.filter((x) => x !== o.value) : [...arr, o.value])}>{o.label}</button>
          ))}
          {!opts.length && <span className="muted-text">Nothing to choose from yet.</span>}
        </div>
      );
      break;
    }
    case 'toggle':
      control = (
        <label className="toggle-row">
          <Toggle checked={!!value} onChange={onChange} label={f.label} />
          <span>{value ? f.onLabel || 'On' : f.offLabel || 'Off'}</span>
        </label>
      );
      break;
    case 'image':
      control = <ImageField value={value} onChange={onChange} folder={f.folder} />;
      break;
    case 'gallery':
      control = <GalleryField value={value} onChange={onChange} folder={f.folder} />;
      break;
    case 'bullets':
      control = <BulletsField value={value} onChange={onChange} placeholder={f.placeholder} />;
      break;
    case 'itinerary':
      control = <ItineraryField value={value} onChange={onChange} />;
      break;
    case 'computed':
      control = <div className="computed">{f.compute(form, db)}</div>;
      break;
    case 'slug':
      control = (
        <div className="slug-input">
          <span>{f.prefix ?? '/'}</span>
          <input className="input" value={value ?? ''} placeholder="auto-generated-from-title" onChange={(e) => onChange(slugify(e.target.value))} />
          {f.from && <button type="button" className="icon-btn" title="Generate from title" aria-label="Generate from title" onClick={() => onChange(slugify(form[f.from]))}><RefreshCw size={15} /></button>}
        </div>
      );
      break;
    default:
      control = (
        <input
          className="input"
          type={f.type || 'text'}
          inputMode={f.type === 'number' ? 'decimal' : undefined}
          min={f.min}
          max={f.max}
          step={f.step}
          value={value ?? ''}
          placeholder={f.placeholder}
          disabled={disabled}
          readOnly={f.readOnly}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
  return (
    <div className={clsx('field', f.span === 2 && 'span2', error && 'has-error')}>
      <label className="label">
        {f.label}
        {f.required && <b className="req" title="Required">*</b>}
        {f.tip && <Tip text={f.tip} />}
      </label>
      {control}
      {f.help && !error && <small className="help">{f.help}</small>}
      {error && <small className="err">{error}</small>}
    </div>
  );
}

export function FormFields({ fields, form, setField, errors }) {
  return (
    <div className="form-grid">
      {fields.map((f, i) => {
        if (f.show && !f.show(form)) return null;
        if (f.type === 'section') return <h4 key={'s' + i} className="form-section">{f.label}</h4>;
        return <Field key={f.name || i} field={f} form={form} value={form[f.name]} error={errors[f.name]} onChange={(v) => setField(f.name, v)} />;
      })}
    </div>
  );
}
