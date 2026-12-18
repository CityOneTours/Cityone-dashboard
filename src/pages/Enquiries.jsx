import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlarmClock, Calculator, Inbox, MessageCircle, Phone } from 'lucide-react';
import CrudPage from '../components/CrudPage';
import TaskModal from '../components/TaskModal';
import { useDB } from '../lib/store';
import { useToast } from '../lib/ui';
import { blankVariant } from '../lib/packageTemplates';
import { formatNo } from '../lib/invoicing';
import { addDays, genToken, todayStr, waLink } from '../lib/utils';

export default function Enquiries() {
  const { db, user, add, update, nextNumber } = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [taskLead, setTaskLead] = useState(null);

  // Turns an enquiry into a costing sheet, already filled with the customer's details.
  const startCosting = async (row) => {
    let n;
    try {
      n = await nextNumber('op');
    } catch (e) {
      return;
    }
    const start = row.travelDate || todayStr();
    const v0 = blankVariant();
    const c = add('costings', {
      opNo: formatNo('op', n), token: genToken(), customer: row.name, phone: row.phone, email: row.email || '',
      travelFrom: start, travelTo: addDays(start, 4), adults: Number(row.travellers) || 2, children: 0, ppBasis: 'all',
      businessType: 'Inbound Dubai', destinationCountry: 'UAE', activeVariant: v0.id, status: 'Draft',
      notes: row.message || '', variants: [v0], ownerId: user.id, enquiryId: row.id,
    });
    if (row.status === 'New') update('enquiries', row.id, { status: 'Contacted' });
    toast.success('Costing sheet created from this enquiry.');
    nav(`/costing/${c.id}`);
  };

  const fields = [
    { type: 'section', label: 'Enquiry details' },
    { name: 'name', label: 'Customer name', type: 'text', required: true },
    { name: 'phone', label: 'Phone', type: 'tel', required: true },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'destination', label: 'Destination', type: 'select', required: true, options: (d) => d.destinations.map((x) => x.city) },
    { name: 'packageId', label: 'Package (optional)', type: 'select', options: (d) => d.packages.map((p) => ({ value: p.id, label: p.name })) },
    { name: 'travelDate', label: 'Preferred travel date', type: 'date' },
    { name: 'travellers', label: 'No. of travellers', type: 'number', min: 1 },
    { name: 'source', label: 'Source', type: 'select', options: ['Website', 'Instagram', 'WhatsApp', 'Referral', 'Walk-in', 'Phone'] },
    { name: 'message', label: 'Message / requirement', type: 'textarea', span: 2 },
    { name: 'status', label: 'Status', type: 'select', options: ['New', 'Contacted', 'Closed'] },
  ];
  return (
    <>
      <CrudPage
        title="Enquiries" subtitle="Leads from your website and social channels." icon={Inbox} coll="enquiries" itemName="enquiry" newLabel="Add enquiry"
        fields={fields} defaults={{ status: 'New', travellers: 2, source: 'Website' }} searchKeys={['name', 'phone', 'email', 'destination']}
        transformSave={(data, _db, editing) => (editing.mode === 'edit' ? data : { ...data, ownerId: user.id, ownerName: user.name })}
        filters={[
          { key: 'destination', label: 'Destination', options: (d) => d.destinations.map((x) => x.city) },
          { key: 'status', label: 'Status', options: ['New', 'Contacted', 'Closed'] },
        ]}
        exportCols={[
          { label: 'Name', key: 'name' }, { label: 'Phone', key: 'phone' }, { label: 'Email', key: 'email' }, { label: 'Destination', key: 'destination' },
          { label: 'Travel date', key: 'travelDate' }, { label: 'Travellers', key: 'travellers' }, { label: 'Source', key: 'source' }, { label: 'Status', key: 'status' }, { label: 'Message', key: 'message' },
          { label: 'Owner', key: 'ownerName' },
        ]}
        rowActions={(row) => (
          <>
            <button className="icon-btn" title="Create costing sheet" aria-label="Create costing sheet" onClick={(e) => { e.stopPropagation(); startCosting(row); }}><Calculator size={16} /></button>
            <button className="icon-btn" title="Add follow-up task" aria-label="Add follow-up task" onClick={(e) => { e.stopPropagation(); setTaskLead(row); }}><AlarmClock size={16} /></button>
            <a className="icon-btn" title="Call" href={`tel:${row.phone}`} onClick={(e) => e.stopPropagation()}><Phone size={16} /></a>
            <a className="icon-btn" title="WhatsApp" href={waLink(row.phone, `Hi ${row.name}, thank you for your enquiry about ${row.destination}!`)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><MessageCircle size={16} /></a>
          </>
        )}
        columns={[
          { key: 'name', label: 'Customer', render: (r) => <strong>{r.name}</strong>, sub: (r) => r.phone },
          { key: 'destination', label: 'Destination', sub: (r, d) => d.packages.find((p) => p.id === r.packageId)?.name },
          { key: 'travelDate', label: 'Travel date', type: 'date' },
          { key: 'travellers', label: 'Pax' },
          { key: 'source', label: 'Source', type: 'badge' },
          { key: 'ownerName', label: 'Owner', render: (r) => r.ownerName || '—' },
          { key: 'status', label: 'Status', type: 'select', options: ['New', 'Contacted', 'Closed'] },
        ]}
      />
      {taskLead && (
        <TaskModal
          lead={{ id: taskLead.id, name: taskLead.name, phone: taskLead.phone, email: taskLead.email }}
          onClose={() => setTaskLead(null)}
        />
      )}
    </>
  );
}
