import React, { useRef } from 'react';
import { Download, Eye, FileUp, Ticket } from 'lucide-react';
import CrudPage from '../components/CrudPage';
import { useDB } from '../lib/store';
import { Badge, useToast } from '../lib/ui';
import { countryOptions } from '../lib/countries';
import { readVoucher, findBooking, openOriginal, VOUCHER_TYPES, VOUCHER_STATUS } from '../lib/vouchers';
import { downloadCityoneVoucher } from '../lib/voucherPdf';
import { readAsDataURL, uid, fmtDate } from '../lib/utils';

const ACCEPTED = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;
const SUPPLIER_CATEGORY = { Hotel: 'Hotel', Transfer: 'Transport', Tour: 'Tours', Flight: 'Flights', Visa: 'Visa' };
const TONE = { Ready: 'green', 'Check details': 'amber', Reading: 'blue' };

// Upload a voucher: it is saved at once, then read automatically.
function UploadButton() {
  const { db, user, add, update } = useDB();
  const toast = useToast();
  const fileRef = useRef();

  const onFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) return toast.error('Upload a PDF, JPG, PNG or WEBP file.');
    if (file.size > MAX_BYTES) return toast.error('This file is over 2 MB. Please send a smaller file or a PDF export.');

    const id = uid('vch');
    const fileData = await readAsDataURL(file);
    add('vouchers', {
      id, status: 'Reading', fileName: file.name, fileType: file.type, fileData,
      uploadedBy: user.name, voucherType: 'Other', supplierName: '', supplierId: '', country: '', opNo: '', token: '',
      customer: '', pax: '', serviceDate: '', serviceEndDate: '', amount: 0, currency: 'AED', reference: '', description: '', notes: '',
    });
    toast.info('Voucher uploaded. Reading the details…');

    try {
      const f = await readVoucher(file, fileData);
      const booking = findBooking(db, f.opNo, f.token);

      // Supplier: use the existing one (by name), or add it with its country.
      let supplierId = '';
      if (f.supplierName) {
        const existing = (db.suppliers || []).find((s) => s.name.trim().toLowerCase() === f.supplierName.trim().toLowerCase());
        if (existing) supplierId = existing.id;
        else {
          const s = add('suppliers', {
            name: f.supplierName, category: SUPPLIER_CATEGORY[f.voucherType] || 'Other', businessType: 'Inbound Dubai',
            country: f.country, contact: '', phone: '', email: '', notes: 'Added automatically from a voucher.',
          });
          supplierId = s.id;
        }
      }

      update('vouchers', id, {
        ...f,
        supplierId,
        opNo: f.opNo || booking?.opNo || '',
        token: f.token || booking?.token || '',
        customer: f.customer || booking?.customer || '',
        status: 'Ready',
        readError: '',
      });
      toast.success(booking ? `Voucher read and linked to ${booking.opNo}.` : 'Voucher read. No matching booking found yet.');
    } catch (err) {
      update('vouchers', id, { status: 'Check details', readError: err.message || '' });
      toast.error(`Could not read the voucher automatically: ${err.message || 'try again'}. Fill in the details by hand.`);
    }
  };

  return (
    <>
      <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" hidden onChange={onFile} />
      <button className="btn primary" onClick={() => fileRef.current.click()}><FileUp size={16} /> Upload voucher</button>
    </>
  );
}

export default function Vouchers() {
  const { db } = useDB();
  const toast = useToast();

  const fields = [
    { type: 'section', label: 'Voucher details' },
    { name: 'voucherType', label: 'Service type', type: 'select', options: VOUCHER_TYPES },
    { name: 'supplierName', label: 'Issued by (supplier)', type: 'text' },
    { name: 'country', label: 'Country', type: 'select', options: (d) => countryOptions(d) },
    { name: 'opNo', label: 'Operation no.', type: 'text' },
    { name: 'token', label: 'Token', type: 'text' },
    { name: 'customer', label: 'Guest name', type: 'text' },
    { name: 'pax', label: 'Passengers', type: 'text' },
    { name: 'serviceDate', label: 'Service date', type: 'date' },
    { name: 'serviceEndDate', label: 'End / check-out date', type: 'date' },
    { name: 'reference', label: 'Supplier reference', type: 'text' },
    { name: 'amount', label: 'Amount', type: 'number', min: 0 },
    { name: 'currency', label: 'Currency', type: 'text' },
    { name: 'description', label: 'Description', type: 'textarea', span: 2 },
    { name: 'notes', label: 'Remarks', type: 'textarea', span: 2 },
    { name: 'status', label: 'Status', type: 'select', options: VOUCHER_STATUS },
  ];

  const download = async (v) => {
    try {
      await downloadCityoneVoucher(v, db.settings);
      toast.success('Cityone voucher downloaded.');
    } catch (e) {
      toast.error('Could not create the voucher PDF. Please try again.');
    }
  };

  return (
    <CrudPage
      title="Vouchers"
      subtitle="Upload supplier vouchers. The details are read automatically and linked to the booking. Download the Cityone voucher for the guest."
      icon={Ticket}
      coll="vouchers"
      itemName="voucher"
      newLabel="Add voucher by hand"
      toolbar={<UploadButton />}
      fields={fields}
      defaults={{ voucherType: 'Hotel', status: 'Ready', currency: 'AED' }}
      searchKeys={['supplierName', 'opNo', 'token', 'customer', 'reference', 'description']}
      filters={[
        { key: 'voucherType', label: 'Service type', options: VOUCHER_TYPES },
        { key: 'country', label: 'Country', options: (d) => countryOptions(d) },
        { key: 'status', label: 'Status', options: VOUCHER_STATUS },
      ]}
      sortFn={(a, b) => String(b.uploadedAt || b.createdAt).localeCompare(String(a.uploadedAt || a.createdAt))}
      rowActions={(row) => (
        <>
          {row.fileData && <button className="icon-btn" title="Open original voucher" aria-label="Open original voucher" onClick={() => openOriginal(row)}><Eye size={16} /></button>}
          <button className="icon-btn" title="Download Cityone voucher" aria-label="Download Cityone voucher" onClick={() => download(row)}><Download size={16} /></button>
        </>
      )}
      columns={[
        { key: 'voucherType', label: 'Service', type: 'badge' },
        { key: 'supplierName', label: 'Supplier', render: (r) => <strong>{r.supplierName || '—'}</strong>, sub: (r) => r.country },
        { key: 'opNo', label: 'Booking', render: (r) => (r.opNo ? <span>{r.opNo}<div className="cell-sub">{r.token}</div></span> : <span className="muted-text">Not linked</span>) },
        { key: 'customer', label: 'Guest', sub: (r) => r.pax },
        { key: 'serviceDate', label: 'Service date', render: (r) => (r.serviceDate ? `${fmtDate(r.serviceDate)}${r.serviceEndDate ? ` – ${fmtDate(r.serviceEndDate)}` : ''}` : '—') },
        { key: 'amount', label: 'Amount', render: (r) => (r.amount ? `${r.currency || ''} ${Number(r.amount).toLocaleString('en-US')}` : '—') },
        { key: 'status', label: 'Status', render: (r) => <Badge tone={TONE[r.status] || 'gray'}>{r.status || '—'}</Badge>, sub: (r) => r.readError || '' },
      ]}
    />
  );
}
