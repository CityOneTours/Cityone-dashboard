import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Download, Inbox, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge, Empty, PageHeader, Toggle, useConfirm, useToast } from '../lib/ui';
import { fmtDate, fmtDateTime } from '../lib/utils';
import { useDB, useFmt } from '../lib/store';
import { exportSheet } from '../lib/excel';
import Img from './Img';
import FormModal from './FormModal';

const blankFor = (fields) => {
  const o = {};
  fields.forEach((f) => {
    if (!f.name) return;
    if (['toggle'].includes(f.type)) o[f.name] = false;
    else if (['bullets', 'gallery', 'multiselect', 'itinerary'].includes(f.type)) o[f.name] = [];
    else o[f.name] = '';
  });
  return o;
};

export default function CrudPage({
  title, subtitle, icon, coll, fields, columns, searchKeys = [], filters = [], defaults = {}, newLabel, itemName = 'item',
  rowActions, toolbar, transformSave, afterSave, initForm, statusField, preview, onFieldChange, duplicate, deleteGuard,
  sortFn, modalSize = 'lg', pageSize = 10, exportCols, exportName, emptyText, canAdd = true,
}) {
  const ctx = useDB();
  const { db, add, update, remove, user } = ctx;
  const toast = useToast();
  const confirm = useConfirm();
  const fmt = useFmt();
  const [q, setQ] = useState('');
  const [fv, setFv] = useState({});
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);

  const rows = useMemo(() => {
    let r = [...db[coll]];
    const needle = q.trim().toLowerCase();
    if (needle) r = r.filter((x) => searchKeys.some((k) => String(typeof k === 'function' ? k(x, db) : x[k] ?? '').toLowerCase().includes(needle)));
    filters.forEach((f) => {
      if (f.type === 'daterange') {
        const from = fv[f.key + 'From'];
        const to = fv[f.key + 'To'];
        if (from) r = r.filter((x) => String(x[f.key]).slice(0, 10) >= from);
        if (to) r = r.filter((x) => String(x[f.key]).slice(0, 10) <= to);
      } else if (fv[f.key]) {
        r = r.filter((x) => String(f.get ? f.get(x, db) : x[f.key]) === fv[f.key]);
      }
    });
    if (sortFn) r.sort(sortFn);
    else if (fields.some((f) => f.name === 'order')) r.sort((a, b) => (a.order || 0) - (b.order || 0));
    else r.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return r;
  }, [db, coll, q, fv]); // eslint-disable-line

  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const cur = Math.min(page, pages);
  const shown = rows.slice((cur - 1) * pageSize, cur * pageSize);

  const openNew = () => setEditing({ mode: 'new', initial: { ...blankFor(fields), ...defaults } });
  const openEdit = (row) => setEditing({ mode: 'edit', item: row, initial: initForm ? initForm(row, db) : { ...blankFor(fields), ...row } });

  const save = (data, status) => {
    const payload = transformSave ? transformSave(data, db, editing) : data;
    let saved;
    if (editing.mode === 'edit') {
      update(coll, editing.item.id, payload);
      saved = { ...editing.item, ...payload };
    } else saved = add(coll, payload);
    afterSave?.(saved, editing.item, ctx);
    const label = statusField && status === statusField.publish ? 'published' : statusField && status === statusField.draft ? 'saved as draft' : editing.mode === 'edit' ? 'updated' : 'added';
    toast.success(`${itemName[0].toUpperCase() + itemName.slice(1)} ${label}.`);
    setEditing(null);
  };

  const del = async (row) => {
    const blocked = deleteGuard?.(row, db, user);
    if (blocked) return toast.error(blocked);
    const name = row.name || row.city || row.title || row.country || 'this record';
    if (await confirm({ title: `Delete ${itemName}?`, message: `“${name}” will be removed permanently. This cannot be undone.`, confirmText: 'Delete' })) {
      remove(coll, row.id);
      toast.success(`${itemName[0].toUpperCase() + itemName.slice(1)} deleted.`);
    }
  };

  const dup = (row) => {
    const k = duplicate.labelKey || 'name';
    const copy = { ...row, [k]: `${row[k]} (Copy)`, ...(duplicate.reset || {}) };
    delete copy.id;
    if (row.slug) copy.slug = `${row.slug}-copy`;
    add(coll, copy);
    toast.success(`${itemName[0].toUpperCase() + itemName.slice(1)} duplicated as a draft copy.`);
  };

  const cell = (row, c) => {
    if (c.render) return c.render(row, db, fmt);
    const v = row[c.key];
    switch (c.type) {
      case 'image': return <Img className="thumb" src={c.get ? c.get(row, db) : v} />;
      case 'toggle':
        return <Toggle checked={!!v} label={c.label} onChange={(val) => { update(coll, row.id, { [c.key]: val }); toast.success(`${c.label} ${val ? 'on' : 'off'}.`); }} />;
      case 'badge': return v ? <Badge>{v}</Badge> : '—';
      case 'money': return fmt(v);
      case 'date': return fmtDate(v);
      case 'datetime': return fmtDateTime(v);
      case 'select':
        return (
          <select className="input inline" value={v || ''} onChange={(e) => { update(coll, row.id, { [c.key]: e.target.value }); toast.success(`${c.label} updated.`); }}>
            {c.options.map((o) => <option key={o}>{o}</option>)}
          </select>
        );
      default: return v === '' || v == null ? '—' : String(v);
    }
  };

  const doExport = () => {
    exportSheet(exportName || coll, exportCols, rows, db);
    toast.success('Excel file downloaded.');
  };

  return (
    <div className="page">
      <PageHeader
        icon={icon}
        title={title}
        subtitle={subtitle}
        actions={
          <>
            {toolbar}
            {exportCols && <button className="btn" onClick={doExport}><Download size={16} /> Export Excel</button>}
            {canAdd && <button className="btn primary" onClick={openNew}><Plus size={16} /> {newLabel || `Add ${itemName}`}</button>}
          </>
        }
      />

      <div className="card">
        <div className="filters">
          <div className="search">
            <Search size={16} />
            <input placeholder="Search…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search" />
          </div>
          {filters.map((f) =>
            f.type === 'daterange' ? (
              <div key={f.key} className="filter-range">
                <label>{f.label}</label>
                <input type="date" className="input" value={fv[f.key + 'From'] || ''} onChange={(e) => setFv({ ...fv, [f.key + 'From']: e.target.value })} aria-label={`${f.label} from`} />
                <span>to</span>
                <input type="date" className="input" value={fv[f.key + 'To'] || ''} onChange={(e) => setFv({ ...fv, [f.key + 'To']: e.target.value })} aria-label={`${f.label} to`} />
              </div>
            ) : (
              <select key={f.key} className="input" value={fv[f.key] || ''} onChange={(e) => { setFv({ ...fv, [f.key]: e.target.value }); setPage(1); }} aria-label={f.label}>
                <option value="">{f.label}: all</option>
                {(typeof f.options === 'function' ? f.options(db) : f.options).map((o) => {
                  const ob = typeof o === 'object' ? o : { value: o, label: o };
                  return <option key={ob.value} value={ob.value}>{ob.label}</option>;
                })}
              </select>
            )
          )}
          <span className="count">{rows.length} {rows.length === 1 ? 'record' : 'records'}</span>
        </div>

        {rows.length === 0 ? (
          <Empty icon={Inbox} title="Nothing here yet" text={emptyText || `Add your first ${itemName} to see it listed here.`} action={canAdd && <button className="btn primary" onClick={openNew}><Plus size={16} /> {newLabel || `Add ${itemName}`}</button>} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {columns.map((c) => <th key={c.key || c.label} style={{ width: c.width }}>{c.label}</th>)}
                  <th className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr key={row.id}>
                    {columns.map((c) => (
                      <td key={c.key || c.label} className={c.className}>
                        {cell(row, c)}
                        {c.sub && <div className="cell-sub">{c.sub(row, db, fmt)}</div>}
                      </td>
                    ))}
                    <td className="right">
                      <div className="row-actions">
                        {rowActions?.(row, ctx)}
                        <button className="icon-btn" title="Edit" aria-label="Edit" onClick={() => openEdit(row)}><Pencil size={16} /></button>
                        {duplicate && <button className="icon-btn" title="Duplicate" aria-label="Duplicate" onClick={() => dup(row)}><Copy size={16} /></button>}
                        <button className="icon-btn danger-text" title="Delete" aria-label="Delete" onClick={() => del(row)}><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <div className="pager">
            <button className="icon-btn" disabled={cur === 1} onClick={() => setPage(cur - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
            <span>Page {cur} of {pages}</span>
            <button className="icon-btn" disabled={cur === pages} onClick={() => setPage(cur + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
        )}
      </div>

      {editing && (
        <FormModal
          key={editing.mode + (editing.item?.id || '')}
          title={editing.mode === 'edit' ? `Edit ${itemName}` : `New ${itemName}`}
          fields={fields}
          initial={editing.initial}
          draftKey={`${coll}:${editing.item?.id || 'new'}`}
          statusField={statusField}
          preview={preview}
          onFieldChange={onFieldChange}
          size={modalSize}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
