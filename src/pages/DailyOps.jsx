import React, { useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CalendarDays, Download, FileUp, Inbox, MessageCircle, Plus, Trash2, Upload } from 'lucide-react';
import { Badge, Card, Empty, PageHeader, useConfirm, useToast } from '../lib/ui';
import { useDB, useFmt } from '../lib/store';
import { OPS_STATUS, PAY_STATUS, VEHICLE_TYPES } from '../lib/calc';
import { blankOpsRow } from '../lib/ops';
import { downloadOpsTemplate, exportOps, parseOpsFile } from '../lib/excel';
import { buildOpsReminders } from '../lib/reminders';
import { fmtDate, todayStr, waLink } from '../lib/utils';

export default function DailyOps() {
  const { db, update, add, remove, patch } = useDB();
  const toast = useToast();
  const confirm = useConfirm();
  const fmt = useFmt();
  const loc = useLocation();
  const fileRef = useRef();

  const [fv, setFv] = useState({ date: '', driverId: '', vehicleType: '', paymentStatus: '', opsStaff: '', businessType: '', q: loc.state?.op || '' });

  const rows = useMemo(() => {
    let r = [...db.operations];
    if (fv.date) r = r.filter((x) => x.date === fv.date);
    if (fv.driverId) r = r.filter((x) => x.driverId === fv.driverId);
    if (fv.businessType) r = r.filter((x) => (x.businessType || 'Inbound Dubai') === fv.businessType);
    if (fv.vehicleType) r = r.filter((x) => x.vehicleType === fv.vehicleType);
    if (fv.paymentStatus) r = r.filter((x) => x.paymentStatus === fv.paymentStatus);
    if (fv.opsStaff) r = r.filter((x) => x.opsStaff === fv.opsStaff);
    if (fv.q.trim()) {
      const n = fv.q.trim().toLowerCase();
      r = r.filter((x) => [x.clientName, x.opNo, x.token, x.invoiceNo].some((v) => String(v || '').toLowerCase().includes(n)));
    }
    return r.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (a.pickupTime || '').localeCompare(b.pickupTime || ''));
  }, [db.operations, fv]);

  const opsStaffList = [...new Set(db.operations.map((o) => o.opsStaff).filter(Boolean))];
  const staffUsers = db.users.filter((u) => u.active && ['Operator', 'Manager', 'Admin'].includes(u.role));
  const setOpsStaff = (row, userId) => {
    const who = db.users.find((u) => u.id === userId);
    patchRow(row.id, { opsStaffId: userId, opsStaff: who?.name || '' });
  };

  const patchRow = (id, p) => update('operations', id, p);
  const setVehicle = (row, vehicleType) => patchRow(row.id, { vehicleType });
  const setDriver = (row, driverId) => {
    if (!driverId) return patchRow(row.id, { driverId: '', driverMode: 'manual' });
    const d = db.drivers.find((x) => x.id === driverId);
    patchRow(row.id, { driverId, driverMode: 'saved', driverName: d?.name || '', driverContact: d?.contact || '' });
  };
  const applyReminders = (row) => patch((d) => ({ ...d, reminders: [...d.reminders.filter((r) => !(r.refType === 'ops' && r.refId === row.id && r.status === 'Scheduled')), ...buildOpsReminders({ ...row }, d)] }));

  const addRow = () => add('operations', blankOpsRow({ date: todayStr(), opNo: '', token: '', status: 'Upcoming' }));
  const delRow = async (row) => {
    if (await confirm({ title: 'Delete this service row?', message: `${row.clientName || 'This row'} will be removed from Daily Operations.`, confirmText: 'Delete' })) {
      remove('operations', row.id);
      toast.success('Row deleted.');
    }
  };

  const importFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { rows: parsed, skipped } = await parseOpsFile(file, db);
      if (!parsed.length) return toast.error('No usable rows were found in that file.');
      patch((d) => ({ ...d, operations: [...parsed, ...d.operations] }));
      toast.success(`Imported ${parsed.length} row(s)${skipped ? `, skipped ${skipped} unreadable row(s)` : ''}.`);
    } catch (err) {
      toast.error(err.message || 'Could not read that file. Try the import template.');
    }
  };

  return (
    <div className="page">
      <PageHeader
        icon={CalendarDays}
        title="Daily operations"
        subtitle="Every scheduled service, driver assignment and cost in one sheet."
        actions={
          <>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={importFile} />
            <button className="btn" onClick={downloadOpsTemplate}><FileUp size={16} /> Template</button>
            <button className="btn" onClick={() => fileRef.current.click()}><Upload size={16} /> Import Excel</button>
            <button className="btn" onClick={() => exportOps(rows, fv.date || 'All')}><Download size={16} /> Export Excel</button>
            <button className="btn primary" onClick={addRow}><Plus size={16} /> Add row</button>
          </>
        }
      />

      <Card pad={false}>
        <div className="filters">
          <div className="search"><input placeholder="Search client, op #, token or invoice…" value={fv.q} onChange={(e) => setFv({ ...fv, q: e.target.value })} aria-label="Search" /></div>
          <input type="date" className="input" value={fv.date} onChange={(e) => setFv({ ...fv, date: e.target.value })} aria-label="Filter by date" />
          <select className="input" value={fv.businessType} onChange={(e) => setFv({ ...fv, businessType: e.target.value })}><option value="">All packages</option><option>Inbound Dubai</option><option>Outbound</option></select>
          <select className="input" value={fv.vehicleType} onChange={(e) => setFv({ ...fv, vehicleType: e.target.value })} aria-label="Filter by vehicle"><option value="">Vehicle: all</option>{VEHICLE_TYPES.map((v) => <option key={v}>{v}</option>)}</select>
          <select className="input" value={fv.driverId} onChange={(e) => setFv({ ...fv, driverId: e.target.value })} aria-label="Filter by driver"><option value="">Driver: all</option>{db.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <select className="input" value={fv.paymentStatus} onChange={(e) => setFv({ ...fv, paymentStatus: e.target.value })} aria-label="Filter by payment"><option value="">Payment: all</option>{PAY_STATUS.map((v) => <option key={v}>{v}</option>)}</select>
          <select className="input" value={fv.opsStaff} onChange={(e) => setFv({ ...fv, opsStaff: e.target.value })} aria-label="Filter by ops staff"><option value="">Staff: all</option>{opsStaffList.map((v) => <option key={v}>{v}</option>)}</select>
          <span className="count">{rows.length} rows</span>
        </div>

        {rows.length === 0 ? (
          <Empty icon={Inbox} title="No operations rows match these filters" text="Add a row, import from Excel, or clear your filters." />
        ) : (
          <div className="table-wrap ops-wrap">
            <table className="table ops-table">
              <colgroup>
                {OPS_COL_WIDTHS.map((w, i) => <col key={i} style={{ width: w }} />)}
              </colgroup>
              <thead>
                <tr>
                  <th>Date</th><th>Op / Token</th><th>Client</th><th>Pax</th><th>Service</th><th>Pickup</th><th>Drop</th><th>Vehicle</th><th>Driver</th><th>Driver contact</th>
                  <th>Supplier</th><th>SIC/PVT</th><th>Cost</th><th>Sale</th><th>Payment</th><th>Ops staff</th><th>Sales staff</th><th>Invoice</th><th>Status</th><th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const eligible = r.vehicleType ? db.drivers.filter((d) => d.active && (d.vehicleTypes || []).includes(r.vehicleType)) : db.drivers.filter((d) => d.active);
                  return (
                    <tr key={r.id}>
                      <td><input className="input sm" type="date" value={r.date} onChange={(e) => patchRow(r.id, { date: e.target.value })} /></td>
                      <td>
                        <div className="cell-stack">
                          <input className="input sm" value={r.opNo} placeholder="Op #" onChange={(e) => patchRow(r.id, { opNo: e.target.value })} />
                          <input className="input sm" value={r.token} placeholder="Token" onChange={(e) => patchRow(r.id, { token: e.target.value })} />
                        </div>
                      </td>
                      <td>
                        <div className="cell-stack">
                          <input className="input sm" value={r.clientName} placeholder="Client name" onChange={(e) => patchRow(r.id, { clientName: e.target.value })} />
                          <input className="input sm" value={r.clientContact} placeholder="Contact" onChange={(e) => patchRow(r.id, { clientContact: e.target.value })} />
                        </div>
                      </td>
                      <td>
                        <div className="cell-stack row">
                          <input className="input sm num" type="number" min={0} value={r.adults} onChange={(e) => patchRow(r.id, { adults: Number(e.target.value) })} />
                          <span>/</span>
                          <input className="input sm num" type="number" min={0} value={r.children} onChange={(e) => patchRow(r.id, { children: Number(e.target.value) })} />
                        </div>
                      </td>
                      <td>
                        <div className="cell-stack">
                          <input className="input sm" value={r.service} placeholder="Service" onChange={(e) => patchRow(r.id, { service: e.target.value })} />
                          <input className="input sm" type="time" value={r.tourTime} onChange={(e) => patchRow(r.id, { tourTime: e.target.value })} />
                        </div>
                      </td>
                      <td>
                        <div className="cell-stack">
                          <input className="input sm" type="time" value={r.pickupTime} onChange={(e) => patchRow(r.id, { pickupTime: e.target.value })} onBlur={() => applyReminders(r)} />
                          <input className="input sm" value={r.pickupPoint} placeholder="Pickup point" onChange={(e) => patchRow(r.id, { pickupPoint: e.target.value })} />
                        </div>
                      </td>
                      <td>
                        <div className="cell-stack">
                          <input className="input sm" value={r.dropPoint} placeholder="Drop point" onChange={(e) => patchRow(r.id, { dropPoint: e.target.value })} />
                          <input className="input sm" value={r.flight} placeholder="Flight" onChange={(e) => patchRow(r.id, { flight: e.target.value })} />
                        </div>
                      </td>
                      <td>
                        <select className="input sm" value={r.vehicleType} onChange={(e) => setVehicle(r, e.target.value)}>
                          <option value="">Select vehicle</option>
                          {VEHICLE_TYPES.map((v) => <option key={v}>{v}</option>)}
                        </select>
                      </td>
                      <td>
                        <select className="input sm" value={r.driverId} onChange={(e) => { setDriver(r, e.target.value); }} onBlur={() => applyReminders(r)}>
                          <option value="">Manual driver / select saved driver</option>
                          {r.driverId && !eligible.some((d) => d.id === r.driverId) && <option value={r.driverId}>{r.driverName || 'Assigned driver'}</option>}
                          {eligible.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                        <input className="input sm" style={{ marginTop: 6 }} value={r.driverName || ''} placeholder="Enter driver name manually" aria-label="Driver name" onChange={(e) => patchRow(r.id, { driverName: e.target.value, driverId: '', driverMode: 'manual' })} onBlur={() => applyReminders(r)} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <input className="input sm" type="tel" value={r.driverContact || ''} placeholder="+971 50 123 4567" aria-label="Driver contact number" onChange={(e) => patchRow(r.id, { driverContact: e.target.value })} onBlur={() => applyReminders(r)} />

                          {r.driverContact && (
                            <a
                              className="icon-btn"
                              href={waLink(
                                r.driverContact,
                                `*CITYONE TOURS – DRIVER DUTY*

Dear ${r.driverName || 'Driver'}, you are assigned the following service:

📅 Date: ${r.date ? fmtDate(r.date) : 'To be confirmed'}
🔖 Operation No.: ${r.opNo || 'To be confirmed'}
🎫 Token: ${r.token || '—'}
👤 Guest: ${r.clientName || 'To be confirmed'}
👥 Passengers: ${r.adults || 0} adult(s), ${r.children || 0} child(ren)
🚘 Service: ${r.service || 'To be confirmed'}
🕒 Pickup: ${r.pickupTime || 'To be confirmed'}
📍 Pickup point: ${r.pickupPoint || 'To be confirmed'}
📍 Drop point: ${r.dropPoint || 'To be confirmed'}
🚙 Vehicle: ${r.vehicleType || 'To be confirmed'}${r.flight ? `
✈️ Flight: ${r.flight}` : ''}

Please confirm your availability and reach the pickup point before the scheduled time.

Thank you,
*Cityone Tours Operations*`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Send duty details to ${r.driverName} on WhatsApp`}
                              aria-label={`Send duty details to ${r.driverName} on WhatsApp`}
                            >
                              <MessageCircle size={18} />
                            </a>
                          )}
                        </div>
                      </td>
                      <td><select className="input sm" value={r.supplierId || ''} onChange={(e) => { const s = db.suppliers?.find((x) => x.id === e.target.value); patchRow(r.id, { supplierId: s?.id || '', supplier: s?.name || '' }); }}><option value="">Select supplier</option>{(db.suppliers || []).filter((s) => !s.businessType || s.businessType === 'Both' || s.businessType === (r.businessType || 'Inbound Dubai')).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>{r.supplier && !r.supplierId && <small>{r.supplier} (existing)</small>}</td>
                      <td>
                        <select className="input sm" value={r.sicPvt} onChange={(e) => patchRow(r.id, { sicPvt: e.target.value })}>
                          <option>PVT</option><option>SIC</option>
                        </select>
                      </td>
                      <td><input className="input sm num" type="number" min={0} value={r.supplierCost} onChange={(e) => patchRow(r.id, { supplierCost: Number(e.target.value) })} /></td>
                      <td><input className="input sm num" type="number" min={0} value={r.saleAmount} onChange={(e) => patchRow(r.id, { saleAmount: Number(e.target.value) })} /></td>
                      <td>
                        <select className="input sm" value={r.paymentStatus} onChange={(e) => patchRow(r.id, { paymentStatus: e.target.value })}>
                          {PAY_STATUS.map((v) => <option key={v}>{v}</option>)}
                        </select>
                      </td>
                      <td><select className="input sm" value={r.opsStaffId || ''} onChange={(e) => setOpsStaff(r, e.target.value)} aria-label="Ops staff"><option value="">Unassigned</option>{r.opsStaffId && !staffUsers.some((u) => u.id === r.opsStaffId) && <option value={r.opsStaffId}>{r.opsStaff}</option>}{staffUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></td>
                      <td><input className="input sm" value={r.salesStaff} placeholder="Sales staff" onChange={(e) => patchRow(r.id, { salesStaff: e.target.value })} /></td>
                      <td><input className="input sm" value={r.invoiceNo} placeholder="Invoice #" onChange={(e) => patchRow(r.id, { invoiceNo: e.target.value })} /></td>
                      <td>
                        <select className="input sm" value={r.status} onChange={(e) => patchRow(r.id, { status: e.target.value })}>
                          {OPS_STATUS.map((v) => <option key={v}>{v}</option>)}
                        </select>
                      </td>
                      <td><button className="icon-btn danger-text" title="Delete row" aria-label="Delete row" onClick={() => delRow(r)}><Trash2 size={15} /></button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

// Fixed column widths keep the header and the editable rows perfectly
// aligned no matter how the row content varies (dates, long names, etc).
const OPS_COL_WIDTHS = [
  120, // Date
  130, // Op / Token
  170, // Client
  90,  // Pax
  190, // Service
  160, // Pickup
  160, // Drop
  130, // Vehicle
  230, // Driver
  210, // Driver contact
  150, // Supplier
  84,  // SIC/PVT
  100, // Cost
  100, // Sale
  130, // Payment
  130, // Ops staff
  130, // Sales staff
  120, // Invoice
  130, // Status
  46,  // Actions
];
