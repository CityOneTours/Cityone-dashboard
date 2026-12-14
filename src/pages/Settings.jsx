import React, { useState } from 'react';
import { GripVertical, Save, Settings as SettingsIcon } from 'lucide-react';
import { Card, PageHeader, Toggle, useToast } from '../lib/ui';
import { useDB } from '../lib/store';
import { ImageField } from '../components/Fields';

export default function Settings() {
  const { db, setKey } = useDB();
  const toast = useToast();
  const [s, setS] = useState(db.settings);
  const set = (path, v) => setS((prev) => {
    const next = { ...prev };
    let o = next, keys = path.split('.');
    for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]] = { ...o[keys[i]] };
    o[keys.at(-1)] = v;
    return next;
  });
  const save = () => { setKey('settings', s); toast.success('Website settings saved.'); };

  const moveNav = (i, dir) => {
    const arr = [...s.navbar];
    const j = i + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    set('navbar', arr);
  };

  return (
    <div className="page">
      <PageHeader icon={SettingsIcon} title="Website settings" subtitle="Navigation, homepage sections, currency and contact details." actions={<button className="btn primary" onClick={save}><Save size={16} /> Save settings</button>} />

      <Card title="Branding" subtitle="Your logo appears on the login screen, sidebar and invoices. Uploading one hides the text site name.">
        <div className="form-grid">
          <div className="field span2">
            <label className="label">Logo</label>
            <ImageField value={s.logo} onChange={(v) => set('logo', v)} folder="General" />
            <small className="help">Best as a wide PNG or JPG with a transparent or white background, roughly 400 × 120 px.</small>
          </div>
          <div className="field">
            <label className="label">Brand colour</label>
            <div className="brand-color-row">
              <input type="color" className="color-swatch" value={s.brandColor || '#EB1F27'} onChange={(e) => set('brandColor', e.target.value)} />
              <input className="input" value={s.brandColor || '#EB1F27'} onChange={(e) => set('brandColor', e.target.value)} />
            </div>
            <small className="help">Used for buttons, highlights and invoices. Save, then rebuild the app to apply it everywhere.</small>
          </div>
        </div>
      </Card>

      <Card title="Site identity" className="mt">
        <div className="form-grid">
          <div className="field"><label className="label">Site name</label><input className="input" value={s.siteName} onChange={(e) => set('siteName', e.target.value)} /></div>
          <div className="field"><label className="label">Tagline</label><input className="input" value={s.tagline} onChange={(e) => set('tagline', e.target.value)} /></div>
        </div>
      </Card>

      <Card title="Navigation menu" className="mt">
        <p className="muted-text">Use the arrows to reorder. Toggle off items you don’t want shown.</p>
        <div className="nav-editor">
          {s.navbar.map((n, i) => (
            <div key={n.id} className="nav-editor-row">
              <span className="drag"><GripVertical size={16} /></span>
              <input className="input" value={n.label} onChange={(e) => set('navbar', s.navbar.map((x) => (x.id === n.id ? { ...x, label: e.target.value } : x)))} />
              <span className="muted-text mono">{n.slug}</span>
              <Toggle checked={n.enabled} onChange={(v) => set('navbar', s.navbar.map((x) => (x.id === n.id ? { ...x, enabled: v } : x)))} />
              <div className="reorder">
                <button className="icon-btn" disabled={i === 0} onClick={() => moveNav(i, -1)} aria-label="Move up">↑</button>
                <button className="icon-btn" disabled={i === s.navbar.length - 1} onClick={() => moveNav(i, 1)} aria-label="Move down">↓</button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Homepage sections" className="mt">
        <div className="toggle-list">
          {s.sections.map((sec) => (
            <label key={sec.id} className="toggle-row">
              <Toggle checked={sec.enabled} onChange={(v) => set('sections', s.sections.map((x) => (x.id === sec.id ? { ...x, enabled: v } : x)))} />
              <span>{sec.label}</span>
            </label>
          ))}
        </div>
      </Card>

      <Card title="Featured packages on homepage" className="mt">
        <div className="chips">
          {db.packages.map((p) => (
            <button key={p.id} type="button" className={`chip ${s.featuredPackageIds.includes(p.id) ? 'on' : ''}`} onClick={() => set('featuredPackageIds', s.featuredPackageIds.includes(p.id) ? s.featuredPackageIds.filter((x) => x !== p.id) : [...s.featuredPackageIds, p.id])}>{p.name}</button>
          ))}
        </div>
      </Card>

      <Card title="Currency" className="mt">
        <div className="form-grid">
          <div className="field"><label className="label">Currency code</label><input className="input" value={s.currency.code} onChange={(e) => set('currency.code', e.target.value.toUpperCase())} /></div>
          <div className="field"><label className="label">Symbol</label><input className="input" value={s.currency.symbol} onChange={(e) => set('currency.symbol', e.target.value)} /></div>
          <div className="field"><label className="label">Symbol position</label><select className="input" value={s.currency.position} onChange={(e) => set('currency.position', e.target.value)}><option value="before">Before amount</option><option value="after">After amount</option></select></div>
        </div>
      </Card>

      <Card title="Contact details" className="mt">
        <div className="form-grid">
          <div className="field span2"><label className="label">Company name</label><input className="input" value={s.contact.company} onChange={(e) => set('contact.company', e.target.value)} /></div>
          <div className="field span2"><label className="label">Address</label><input className="input" value={s.contact.address} onChange={(e) => set('contact.address', e.target.value)} /></div>
          <div className="field"><label className="label">Phone</label><input className="input" value={s.contact.phone} onChange={(e) => set('contact.phone', e.target.value)} /></div>
          <div className="field"><label className="label">WhatsApp</label><input className="input" value={s.contact.whatsapp} onChange={(e) => set('contact.whatsapp', e.target.value)} /></div>
          <div className="field"><label className="label">Email</label><input className="input" value={s.contact.email} onChange={(e) => set('contact.email', e.target.value)} /></div>
          <div className="field"><label className="label">Website</label><input className="input" value={s.contact.website} onChange={(e) => set('contact.website', e.target.value)} /></div>
        </div>
      </Card>

      <Card title="Social links" className="mt">
        <div className="form-grid">
          {Object.keys(s.social).map((k) => (
            <div className="field" key={k}><label className="label">{k[0].toUpperCase() + k.slice(1)}</label><input className="input" value={s.social[k]} onChange={(e) => set(`social.${k}`, e.target.value)} placeholder="https://…" /></div>
          ))}
        </div>
      </Card>

      <Card title="Reminders" className="mt">
        <div className="form-grid">
          <div className="field"><label className="label">Reminder engine</label><label className="toggle-row"><Toggle checked={s.reminders.enabled} onChange={(v) => set('reminders.enabled', v)} /><span>{s.reminders.enabled ? 'Enabled' : 'Disabled'}</span></label></div>
          <div className="field"><label className="label">Days before due date</label><input className="input" type="number" min={0} value={s.reminders.daysBefore} onChange={(e) => set('reminders.daysBefore', Number(e.target.value))} /></div>
          <div className="field"><label className="label">Days after due date</label><input className="input" type="number" min={0} value={s.reminders.daysAfter} onChange={(e) => set('reminders.daysAfter', Number(e.target.value))} /></div>
          <div className="field"><label className="label">Morning digest time</label><input className="input" type="time" value={s.reminders.morningTime} onChange={(e) => set('reminders.morningTime', e.target.value)} /></div>
          <div className="field"><label className="label">Pickup alert lead time (minutes)</label><input className="input" type="number" min={0} value={s.reminders.pickupLeadMin} onChange={(e) => set('reminders.pickupLeadMin', Number(e.target.value))} /></div>
        </div>
      </Card>

      <Card title="Invoice defaults" className="mt">
        <div className="form-grid">
          <div className="field span2"><label className="label">Terms & conditions</label><textarea className="input" rows={3} value={s.invoice.terms} onChange={(e) => set('invoice.terms', e.target.value)} /></div>
          <div className="field span2"><label className="label">Bank details</label><textarea className="input" rows={3} value={s.invoice.bank} onChange={(e) => set('invoice.bank', e.target.value)} /></div>
        </div>
      </Card>
    </div>
  );
}
