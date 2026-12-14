import React, { useRef, useState } from 'react';
import { Images, Inbox, Trash2, Upload } from 'lucide-react';
import { Card, Empty, PageHeader, Tabs, useConfirm, useToast } from '../lib/ui';
import { useDB } from '../lib/store';
import { MEDIA_FOLDERS } from '../components/Img';
import { fileSize, fmtDate } from '../lib/utils';

const usedElsewhere = (db, id) => {
  const inField = (obj, keys) => keys.some((k) => (Array.isArray(obj[k]) ? obj[k].includes(id) : obj[k] === id));
  if (db.destinations.some((d) => d.banner === id)) return true;
  if (db.packages.some((p) => inField(p, ['gallery']))) if (db.packages.some((p) => p.gallery.includes(id))) return true;
  if (db.hotels.some((h) => h.gallery.includes(id))) return true;
  if (db.themes.some((t) => t.icon === id)) return true;
  if (db.visas.some((v) => v.flag === id)) return true;
  if (db.hotDeals.some((h) => h.image === id)) return true;
  return false;
};

export default function MediaLibrary() {
  const { db, uploadFiles, remove } = useDB();
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState('All');
  const input = useRef();
  const items = db.media.filter((m) => tab === 'All' || m.folder === tab);

  const onFiles = async (e) => {
    await uploadFiles(e.target.files, tab === 'All' ? 'General' : tab);
    e.target.value = '';
  };
  const del = async (m) => {
    if (usedElsewhere(db, m.id)) return toast.error('This file is used on the website. Remove it there first.');
    if (await confirm({ title: 'Delete this file?', message: `“${m.name}” will be removed from the media library.`, confirmText: 'Delete' })) {
      remove('media', m.id);
      toast.success('File deleted.');
    }
  };

  return (
    <div className="page">
      <PageHeader icon={Images} title="Media library" subtitle="Every image and video you’ve uploaded, in one place." actions={<><input ref={input} type="file" accept="image/*,video/*" multiple hidden onChange={onFiles} /><button className="btn primary" onClick={() => input.current.click()}><Upload size={16} /> Upload files</button></>} />
      <Card pad={false}>
        <div className="filters"><Tabs tabs={['All', ...MEDIA_FOLDERS]} value={tab} onChange={setTab} /><span className="count">{items.length} files</span></div>
        {items.length === 0 ? <Empty icon={Inbox} title="No files yet" text="Upload images or videos to use across your website." /> : (
          <div className="media-grid">
            {items.map((m) => (
              <div key={m.id} className="media-card">
                {m.type === 'video' ? <video src={m.url} muted /> : <img src={m.url} alt={m.name} loading="lazy" />}
                <div className="media-info"><strong title={m.name}>{m.name}</strong><small>{m.folder} · {fileSize(m.size)} · {fmtDate(m.createdAt)}</small></div>
                <button className="icon-btn danger-text media-del" title="Delete" aria-label="Delete" onClick={() => del(m)}><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
