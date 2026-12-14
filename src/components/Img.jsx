import React, { useRef, useState } from 'react';
import { Check, Image as ImageIcon, Upload } from 'lucide-react';
import { useDB } from '../lib/store';
import { Modal, Tabs } from '../lib/ui';
import { clsx } from '../lib/utils';

export const MEDIA_FOLDERS = ['Destinations', 'Packages', 'Hotels', 'Visa', 'Themes', 'General'];

export const resolveMedia = (db, v) => {
  if (!v) return '';
  if (typeof v === 'string' && v.startsWith('m_')) return db.media.find((m) => m.id === v)?.url || '';
  return v;
};

// Shows an image by media id (or direct URL) with a neat placeholder.
export default function Img({ src, alt = '', className = '' }) {
  const { db } = useDB();
  const url = resolveMedia(db, src);
  if (!url) return <div className={clsx('img-ph', className)}><ImageIcon size={18} /></div>;
  const item = typeof src === 'string' && src.startsWith('m_') ? db.media.find((m) => m.id === src) : null;
  if (item?.type === 'video') return <video className={className} src={url} muted />;
  return <img className={className} src={url} alt={alt} loading="lazy" />;
}

// Pick from the media library or upload new files (uploads are saved to the library automatically).
export function MediaPicker({ onClose, onPick, multiple = false, folder = 'General' }) {
  const { db, uploadFiles } = useDB();
  const [tab, setTab] = useState(folder && MEDIA_FOLDERS.includes(folder) ? folder : 'All');
  const [sel, setSel] = useState([]);
  const input = useRef();
  const items = db.media.filter((m) => m.type === 'image' && (tab === 'All' || m.folder === tab));

  const toggle = (id) => {
    if (!multiple) return onPick([id]);
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };
  const onFiles = async (e) => {
    const ids = await uploadFiles(e.target.files, tab === 'All' ? folder || 'General' : tab);
    e.target.value = '';
    if (ids.length && !multiple) onPick(ids);
    else setSel((s) => [...s, ...ids]);
  };

  return (
    <Modal
      top
      size="lg"
      title="Choose from media library"
      subtitle="Click an image to use it. New uploads are saved to the library."
      onClose={onClose}
      footer={
        <>
          <input ref={input} type="file" accept="image/*" multiple={multiple} hidden onChange={onFiles} />
          <button className="btn ghost" onClick={() => input.current.click()}><Upload size={16} /> Upload new</button>
          <span className="spacer" />
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          {multiple && <button className="btn primary" disabled={!sel.length} onClick={() => onPick(sel)}>Use {sel.length || ''} selected</button>}
        </>
      }
    >
      <Tabs tabs={['All', ...MEDIA_FOLDERS]} value={tab} onChange={setTab} />
      <div className="media-grid picker">
        {items.map((m) => (
          <button key={m.id} type="button" className={clsx('media-tile', sel.includes(m.id) && 'selected')} onClick={() => toggle(m.id)}>
            <img src={m.url} alt={m.name} loading="lazy" />
            <span>{m.name}</span>
            {sel.includes(m.id) && <i className="check"><Check size={14} /></i>}
          </button>
        ))}
        {!items.length && <p className="muted-text">No images in this folder yet. Use “Upload new”.</p>}
      </div>
    </Modal>
  );
}
