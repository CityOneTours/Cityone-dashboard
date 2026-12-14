import React from 'react';
import { Car, Flame, Hotel, MapPin, Package, Palette, Stamp } from 'lucide-react';
import CrudPage from '../components/CrudPage';
import Img from '../components/Img';
import { useDB } from '../lib/store';
import { Badge } from '../lib/ui';
import { VEHICLE_TYPES } from '../lib/calc';
import { discountPct, fmtDate, todayStr } from '../lib/utils';

const AMENITIES = ['Free Wi-Fi', 'Pool', 'Spa', 'Gym', 'Breakfast included', 'Airport shuttle', 'Beach access', 'Kids club', 'Restaurant', 'Parking'];
const destOptions = (db) => db.destinations.map((d) => ({ value: d.id, label: `${d.city}, ${d.country}` }));
const destName = (db, id) => db.destinations.find((d) => d.id === id)?.city || '—';

/* ============================== Destinations ============================== */
export function Destinations() {
  const { db } = useDB();
  const fields = [
    { type: 'section', label: 'Destination details' },
    { name: 'city', label: 'City name', type: 'text', required: true, placeholder: 'e.g. Dubai' },
    { name: 'country', label: 'Country name', type: 'text', required: true, placeholder: 'e.g. United Arab Emirates' },
    { name: 'banner', label: 'Banner image', type: 'image', folder: 'Destinations', span: 2, tip: 'Wide photo at the top of the destination page. Best size: 1600 × 600 px.' },
    { name: 'description', label: 'Description', type: 'richtext', span: 2, placeholder: 'Tell visitors why they should go…' },
    { name: 'featured', label: 'Show on homepage', type: 'toggle', onLabel: 'Featured on homepage', offLabel: 'Not on homepage', tip: 'Featured destinations appear in the homepage destinations strip.' },
    { name: 'order', label: 'Display order', type: 'number', min: 1, help: 'Lower numbers show first.' },
    { type: 'section', label: 'SEO' },
    { name: 'metaTitle', label: 'Meta title', type: 'text', span: 2, help: 'Keep under 60 characters.' },
    { name: 'metaDescription', label: 'Meta description', type: 'textarea', span: 2, help: 'Keep under 160 characters.' },
    { name: 'slug', label: 'URL slug', type: 'slug', from: 'city', prefix: '/destinations/', span: 2 },
  ];
  return (
    <CrudPage
      title="Destinations" subtitle="Places your customers can travel to." icon={MapPin} coll="destinations" itemName="destination" newLabel="Add destination"
      fields={fields} defaults={{ featured: false, order: db.destinations.length + 1 }} searchKeys={['city', 'country']}
      filters={[{ key: 'featured', label: 'Homepage', options: [{ value: 'true', label: 'Featured' }, { value: 'false', label: 'Not featured' }] }]}
      columns={[
        { key: 'banner', label: '', type: 'image', width: 84 },
        { key: 'city', label: 'Destination', render: (r) => <strong>{r.city}</strong>, sub: (r) => r.country },
        { key: 'packages', label: 'Packages', render: (r, d) => d.packages.filter((p) => p.destinationId === r.id).length },
        { key: 'featured', label: 'Featured', type: 'toggle' },
        { key: 'order', label: 'Order' },
        { key: 'updatedAt', label: 'Updated', type: 'date' },
      ]}
      exportCols={[{ label: 'City', key: 'city' }, { label: 'Country', key: 'country' }, { label: 'Featured', get: (r) => (r.featured ? 'Yes' : 'No') }, { label: 'Order', key: 'order' }, { label: 'Slug', key: 'slug' }]}
      deleteGuard={(row, db) => (db.packages.some((p) => p.destinationId === row.id) ? 'This destination still has packages. Move or delete them first.' : '')}
    />
  );
}

/* ============================== Tour packages ============================== */
export function Packages() {
  const { db } = useDB();
  const fields = [
    { type: 'section', label: 'Package details' },
    { name: 'name', label: 'Package name', type: 'text', required: true, span: 2, placeholder: 'e.g. Dubai Delight 5D/4N' },
    { name: 'destinationId', label: 'Destination', type: 'select', required: true, options: destOptions },
    { name: 'country', label: 'Country', type: 'text', required: true, help: 'Filled automatically from the destination.' },
    { name: 'days', label: 'Days', type: 'number', required: true, min: 1 },
    { name: 'nights', label: 'Nights', type: 'number', required: true, min: 0 },
    { name: 'price', label: 'Price (per person)', type: 'number', required: true, min: 1 },
    { name: 'discountPrice', label: 'Discount price', type: 'number', min: 0, help: 'Leave 0 for no discount.', validate: (v, f) => (Number(v) > Number(f.price) ? 'Discount price cannot be higher than the price' : '') },
    { name: 'type', label: 'Package type', type: 'select', required: true, options: ['Normal', 'Hot Deal'], tip: 'Hot Deal packages can be highlighted in the Hot Deals section.' },
    { name: 'theme', label: 'Theme', type: 'select', options: (d) => d.themes.map((t) => t.name) },
    { type: 'section', label: 'What’s included' },
    { name: 'inclusions', label: 'Inclusions', type: 'bullets', span: 2, placeholder: 'e.g. Airport transfers' },
    { name: 'exclusions', label: 'Exclusions', type: 'bullets', span: 2, placeholder: 'e.g. International flights' },
    { name: 'itinerary', label: 'Itinerary (day-wise)', type: 'itinerary', span: 2 },
    { name: 'gallery', label: 'Image gallery', type: 'gallery', folder: 'Packages', span: 2, help: 'The first image is used as the cover.' },
    { type: 'section', label: 'Visibility' },
    { name: 'featured', label: 'Featured package', type: 'toggle', onLabel: 'Shown in featured packages', offLabel: 'Not featured' },
    { name: 'slug', label: 'URL slug', type: 'slug', from: 'name', prefix: '/packages/' },
  ];
  const preview = (f, d) => (
    <div className="preview-card">
      <Img className="preview-img" src={f.gallery?.[0]} />
      <div className="preview-body">
        <Badge>{f.type || 'Normal'}</Badge>
        <h3>{f.name || 'Package name'}</h3>
        <p className="muted-text">{destName(d, f.destinationId)} · {f.days || 0} days / {f.nights || 0} nights {f.theme && `· ${f.theme}`}</p>
        <div className="preview-price">
          {Number(f.discountPrice) > 0 && Number(f.discountPrice) < Number(f.price) ? (<><s>{d.settings.currency.symbol} {Number(f.price).toLocaleString()}</s> <b>{d.settings.currency.symbol} {Number(f.discountPrice).toLocaleString()}</b></>) : <b>{d.settings.currency.symbol} {Number(f.price || 0).toLocaleString()}</b>}
          <small> per person</small>
        </div>
        <ul>{(f.inclusions || []).filter(Boolean).slice(0, 4).map((x, i) => <li key={i}>{x}</li>)}</ul>
      </div>
    </div>
  );
  return (
    <CrudPage
      title="Tour packages" subtitle="Create packages, save drafts and publish when ready." icon={Package} coll="packages" itemName="package" newLabel="Add package"
      fields={fields} statusField={{ name: 'status', draft: 'Draft', publish: 'Published' }} preview={preview}
      defaults={{ type: 'Normal', days: 5, nights: 4, discountPrice: 0, featured: false, status: 'Draft', inclusions: [''], exclusions: [''], itinerary: [{ title: '', desc: '' }] }}
      onFieldChange={(next, name, v, prev, d) => {
        if (name === 'destinationId') {
          const dst = d.destinations.find((x) => x.id === v);
          const old = d.destinations.find((x) => x.id === prev.destinationId);
          if (dst && (!next.country || next.country === old?.country)) return { country: dst.country };
        }
        return null;
      }}
      transformSave={(data) => ({ ...data, inclusions: data.inclusions.filter((x) => x.trim()), exclusions: data.exclusions.filter((x) => x.trim()), itinerary: data.itinerary.filter((x) => x.title.trim() || x.desc.trim()) })}
      duplicate={{ labelKey: 'name', reset: { status: 'Draft', featured: false } }}
      searchKeys={['name', 'country', 'theme', (r, d) => destName(d, r.destinationId)]}
      filters={[
        { key: 'status', label: 'Status', options: ['Published', 'Draft'] },
        { key: 'type', label: 'Type', options: ['Normal', 'Hot Deal'] },
        { key: 'theme', label: 'Theme', options: (d) => d.themes.map((t) => t.name) },
      ]}
      columns={[
        { key: 'gallery', label: '', type: 'image', get: (r) => r.gallery?.[0], width: 84 },
        { key: 'name', label: 'Package', render: (r) => <strong>{r.name}</strong>, sub: (r, d) => `${destName(d, r.destinationId)} · ${r.days}D/${r.nights}N` },
        { key: 'price', label: 'Price', render: (r, d, fmt) => (r.discountPrice > 0 && r.discountPrice < r.price ? <><s className="strike">{fmt(r.price)}</s> <b>{fmt(r.discountPrice)}</b></> : fmt(r.price)) },
        { key: 'type', label: 'Type', type: 'badge' },
        { key: 'theme', label: 'Theme' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'featured', label: 'Featured', type: 'toggle' },
      ]}
    />
  );
}

/* ============================== Hot deals ============================== */
export function HotDeals() {
  const { db } = useDB();
  const isExisting = (f) => f.source === 'Existing package';
  const fields = [
    { type: 'section', label: 'Offer' },
    { name: 'source', label: 'Deal based on', type: 'select', options: ['Existing package', 'Create new'], required: true, span: 2, tip: 'Pick a package you already have, or create a stand-alone deal.' },
    { name: 'packageId', label: 'Tour package', type: 'select', required: true, span: 2, show: isExisting, options: (d) => d.packages.map((p) => ({ value: p.id, label: p.name })), help: 'Prices are filled in from the package; you can change them.' },
    { name: 'destinationId', label: 'Destination', type: 'select', show: (f) => !isExisting(f), options: destOptions },
    { name: 'image', label: 'Deal image', type: 'image', folder: 'Packages', span: 2, show: (f) => !isExisting(f) },
    { name: 'description', label: 'Short description', type: 'textarea', span: 2, show: (f) => !isExisting(f) },
    { name: 'title', label: 'Offer title', type: 'text', required: true, span: 2, placeholder: 'e.g. Dubai Delight — Weekend Flash Sale' },
    { name: 'originalPrice', label: 'Original price', type: 'number', required: true, min: 1 },
    { name: 'offerPrice', label: 'Offer price', type: 'number', required: true, min: 1, validate: (v, f) => (Number(v) >= Number(f.originalPrice) ? 'Offer price must be lower than the original price' : '') },
    { name: 'discount', label: 'Discount', type: 'computed', compute: (f) => `${discountPct(f.originalPrice, f.offerPrice)}% off`, tip: 'Calculated automatically.' },
    { name: 'validTill', label: 'Offer valid till', type: 'date', required: true, min: undefined },
    { name: 'badge', label: 'Highlight badge', type: 'select', options: ['Limited Offer', 'Best Deal', 'Festival Special', 'Last Minute'] },
    { name: 'showOnHome', label: 'Show on homepage', type: 'toggle', onLabel: 'Shown on homepage', offLabel: 'Hidden from homepage' },
  ];
  return (
    <CrudPage
      title="Hot deals" subtitle="Limited-time offers shown on your website." icon={Flame} coll="hotDeals" itemName="deal" newLabel="Add hot deal"
      fields={fields} defaults={{ source: 'Existing package', badge: 'Limited Offer', showOnHome: true, validTill: '', originalPrice: '', offerPrice: '' }}
      onFieldChange={(next, name, v) => {
        if (name === 'packageId') {
          const p = db.packages.find((x) => x.id === v);
          if (p) return { title: next.title || `${p.name} — Special offer`, originalPrice: p.price, offerPrice: p.discountPrice && p.discountPrice < p.price ? p.discountPrice : Math.round(p.price * 0.9) };
        }
        if (name === 'source' && v === 'Create new') return { packageId: '' };
        return null;
      }}
      transformSave={(d) => ({ ...d, discount: discountPct(d.originalPrice, d.offerPrice) })}
      searchKeys={['title', 'badge']}
      filters={[{ key: 'state', label: 'Status', options: ['Active', 'Expired'], get: (r) => (r.validTill && r.validTill < todayStr() ? 'Expired' : 'Active') }, { key: 'badge', label: 'Badge', options: ['Limited Offer', 'Best Deal', 'Festival Special', 'Last Minute'] }]}
      columns={[
        { key: 'title', label: 'Offer', render: (r) => <strong>{r.title}</strong>, sub: (r, d) => (r.packageId ? d.packages.find((p) => p.id === r.packageId)?.name : destName(d, r.destinationId)) },
        { key: 'originalPrice', label: 'Original', render: (r, d, fmt) => <s className="strike">{fmt(r.originalPrice)}</s> },
        { key: 'offerPrice', label: 'Offer', render: (r, d, fmt) => <b>{fmt(r.offerPrice)}</b> },
        { key: 'discount', label: 'Discount', render: (r) => <Badge tone="green">{r.discount}% off</Badge> },
        { key: 'validTill', label: 'Valid till', render: (r) => (r.validTill < todayStr() ? <><span>{fmtDate(r.validTill)}</span> <Badge>Expired</Badge></> : fmtDate(r.validTill)) },
        { key: 'badge', label: 'Badge', type: 'badge' },
        { key: 'showOnHome', label: 'On homepage', type: 'toggle' },
      ]}
    />
  );
}

/* ============================== Themes ============================== */
export function Themes() {
  const fields = [
    { name: 'name', label: 'Theme name', type: 'text', required: true, placeholder: 'e.g. Honeymoon' },
    { name: 'enabled', label: 'Visibility', type: 'toggle', onLabel: 'Visible on website', offLabel: 'Hidden' },
    { name: 'icon', label: 'Theme icon / image', type: 'image', folder: 'Themes', span: 2, tip: 'A square image works best (400 × 400 px).' },
    { name: 'description', label: 'Description', type: 'textarea', span: 2 },
    { name: 'packageIds', label: 'Packages in this theme', type: 'multiselect', span: 2, options: (d) => d.packages.map((p) => ({ value: p.id, label: p.name })), help: 'Tap to add or remove packages.' },
  ];
  return (
    <CrudPage
      title="Themes" subtitle="Group packages by travel style — honeymoon, family, luxury and more." icon={Palette} coll="themes" itemName="theme" newLabel="Add theme"
      fields={fields} defaults={{ enabled: true, packageIds: [] }} searchKeys={['name', 'description']}
      initForm={(row, d) => ({ ...row, packageIds: d.packages.filter((p) => p.theme === row.name).map((p) => p.id) })}
      afterSave={(saved, prev, ctx) =>
        ctx.patch((d) => ({
          ...d,
          packages: d.packages.map((p) => {
            if ((saved.packageIds || []).includes(p.id)) return { ...p, theme: saved.name };
            if (p.theme === saved.name || (prev && p.theme === prev.name)) return { ...p, theme: '' };
            return p;
          }),
        }))
      }
      deleteGuard={(row, d) => (d.packages.some((p) => p.theme === row.name) ? 'Remove the packages from this theme before deleting it.' : '')}
      columns={[
        { key: 'icon', label: '', type: 'image', width: 84 },
        { key: 'name', label: 'Theme', render: (r) => <strong>{r.name}</strong>, sub: (r) => r.description },
        { key: 'count', label: 'Packages', render: (r, d) => d.packages.filter((p) => p.theme === r.name).length },
        { key: 'enabled', label: 'Visible', type: 'toggle' },
      ]}
    />
  );
}

/* ============================== Visa ============================== */
export function VisaPage() {
  const fields = [
    { type: 'section', label: 'Visa details' },
    { name: 'country', label: 'Country name', type: 'text', required: true },
    { name: 'visaType', label: 'Visa type', type: 'select', required: true, options: ['Tourist', 'Business', 'Transit'] },
    { name: 'processingTime', label: 'Processing time', type: 'text', required: true, placeholder: 'e.g. 3–4 working days' },
    { name: 'fee', label: 'Visa fee', type: 'number', required: true, min: 0 },
    { name: 'flag', label: 'Country flag', type: 'image', folder: 'Visa', span: 2 },
    { name: 'documents', label: 'Required documents', type: 'bullets', span: 2, placeholder: 'e.g. Passport valid for 6 months' },
    { name: 'eligibility', label: 'Eligibility details', type: 'richtext', span: 2 },
    { name: 'enabled', label: 'Visa page', type: 'toggle', onLabel: 'Visible on website', offLabel: 'Hidden' },
    { type: 'section', label: 'SEO' },
    { name: 'metaTitle', label: 'Meta title', type: 'text', span: 2 },
    { name: 'metaDescription', label: 'Meta description', type: 'textarea', span: 2 },
    { name: 'slug', label: 'URL slug', type: 'slug', from: 'country', prefix: '/visa/', span: 2 },
  ];
  return (
    <CrudPage
      title="Visa management" subtitle="One page per country with fees, timelines and documents." icon={Stamp} coll="visas" itemName="visa page" newLabel="Add visa country"
      fields={fields} defaults={{ visaType: 'Tourist', enabled: true, documents: [''] }} searchKeys={['country', 'visaType']}
      transformSave={(d) => ({ ...d, documents: d.documents.filter((x) => x.trim()) })}
      filters={[{ key: 'visaType', label: 'Type', options: ['Tourist', 'Business', 'Transit'] }]}
      columns={[
        { key: 'flag', label: '', type: 'image', width: 84 },
        { key: 'country', label: 'Country', render: (r) => <strong>{r.country}</strong> },
        { key: 'visaType', label: 'Type', type: 'badge' },
        { key: 'processingTime', label: 'Processing' },
        { key: 'fee', label: 'Fee', type: 'money' },
        { key: 'enabled', label: 'Visible', type: 'toggle' },
      ]}
    />
  );
}

/* ============================== Hotels ============================== */
export function Hotels() {
  const fields = [
    { type: 'section', label: 'Hotel details' },
    { name: 'name', label: 'Hotel name', type: 'text', required: true, span: 2 },
    { name: 'destinationId', label: 'Destination', type: 'select', required: true, options: destOptions },
    { name: 'location', label: 'Location / area', type: 'text', required: true, placeholder: 'e.g. Dubai Marina' },
    { name: 'stars', label: 'Star rating', type: 'select', required: true, options: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} star${n > 1 ? 's' : ''}` })) },
    { name: 'active', label: 'Status', type: 'toggle', onLabel: 'Active', offLabel: 'Inactive' },
    { name: 'priceMin', label: 'Price from (per night)', type: 'number', required: true, min: 0 },
    { name: 'priceMax', label: 'Price up to (per night)', type: 'number', required: true, min: 0, validate: (v, f) => (Number(v) < Number(f.priceMin) ? 'Must be equal to or higher than “Price from”' : '') },
    { name: 'amenities', label: 'Amenities', type: 'multiselect', span: 2, options: AMENITIES },
    { name: 'gallery', label: 'Image gallery', type: 'gallery', folder: 'Hotels', span: 2 },
  ];
  return (
    <CrudPage
      title="Hotels" subtitle="Hotels and stays you list on the website." icon={Hotel} coll="hotels" itemName="hotel" newLabel="Add hotel"
      fields={fields} defaults={{ active: true, amenities: [], stars: '4' }} searchKeys={['name', 'location']}
      transformSave={(d) => ({ ...d, stars: Number(d.stars) })}
      filters={[
        { key: 'destinationId', label: 'Destination', options: destOptions },
        { key: 'stars', label: 'Stars', options: ['5', '4', '3', '2', '1'] },
      ]}
      columns={[
        { key: 'gallery', label: '', type: 'image', get: (r) => r.gallery?.[0], width: 84 },
        { key: 'name', label: 'Hotel', render: (r) => <strong>{r.name}</strong>, sub: (r) => r.location },
        { key: 'destinationId', label: 'Destination', render: (r, d) => destName(d, r.destinationId) },
        { key: 'stars', label: 'Rating', render: (r) => <span className="stars">{'★'.repeat(r.stars)}<i>{'★'.repeat(5 - r.stars)}</i></span> },
        { key: 'priceMin', label: 'Price range', render: (r, d, fmt) => `${fmt(r.priceMin)} – ${fmt(r.priceMax)}` },
        { key: 'active', label: 'Active', type: 'toggle' },
      ]}
    />
  );
}

/* ============================== Drivers ============================== */
export function Drivers() {
  const fields = [
    { name: 'name', label: 'Driver name', type: 'text', required: true },
    { name: 'contact', label: 'Contact number', type: 'tel', required: true, placeholder: '+971 50 000 0000' },
    { name: 'vehicleTypes', label: 'Vehicle types this driver handles', type: 'multiselect', required: true, span: 2, options: VEHICLE_TYPES, tip: 'In Daily Operations, only drivers who handle the chosen vehicle type are shown.' },
    { name: 'licenseNo', label: 'Licence number (optional)', type: 'text' },
    { name: 'active', label: 'Status', type: 'toggle', onLabel: 'Available', offLabel: 'Not available' },
    { name: 'notes', label: 'Notes', type: 'textarea', span: 2 },
  ];
  return (
    <CrudPage
      title="Drivers" subtitle="Drivers and the vehicle types they handle." icon={Car} coll="drivers" itemName="driver" newLabel="Add driver"
      fields={fields} defaults={{ active: true, vehicleTypes: [] }} searchKeys={['name', 'contact']} sortFn={(a, b) => a.name.localeCompare(b.name)}
      deleteGuard={(row, d) => (d.operations.some((o) => o.driverId === row.id && o.date >= todayStr()) ? 'This driver has upcoming services. Reassign them first.' : '')}
      columns={[
        { key: 'name', label: 'Driver', render: (r) => <strong>{r.name}</strong> },
        { key: 'contact', label: 'Contact' },
        { key: 'vehicleTypes', label: 'Vehicle types', render: (r) => <div className="badges">{r.vehicleTypes.map((v) => <Badge key={v} tone="blue">{v}</Badge>)}</div> },
        { key: 'active', label: 'Available', type: 'toggle' },
      ]}
    />
  );
}
