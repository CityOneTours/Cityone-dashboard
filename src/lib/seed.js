import { addDays, placeholderImage, todayStr, uid } from './utils';
import { DEFAULT_PERMISSIONS } from './permissions';
import { buildOpsFromCosting, blankOpsRow } from './ops';
import { buildInvoice, formatNo, recalcInvoice } from './invoicing';
import { buildDigests, buildInvoiceReminders, buildOpsReminders, makeReminder } from './reminders';
import { calcTotals, newRow } from './calc';

const iso = (daysAgo, h = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(h, 0, 0, 0);
  return d.toISOString();
};

export function buildSeed() {
  const today = todayStr();
  const media = [];
  const M = (name, folder, hue, type = 'image') => {
    const id = 'm_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    media.push({ id, name: name + '.jpg', type, folder, url: placeholderImage(name, hue), size: 42000, createdAt: iso(30) });
    return id;
  };

  // ---------------- destinations ----------------
  const dest = (id, city, country, hue, order, featured, desc) => ({
    id, city, country, banner: M(city, 'Destinations', hue), featured, order,
    description: desc, metaTitle: `${city} tour packages | TourDesk`, metaDescription: `Book ${city} holiday packages with flights, hotels and guided tours.`,
    slug: city.toLowerCase().replace(/\s+/g, '-'), createdAt: iso(60), updatedAt: iso(order * 3),
  });
  const destinations = [
    dest('dest_dubai', 'Dubai', 'United Arab Emirates', 200, 1, true, '<p>Skyscrapers, desert dunes and world-class shopping. Dubai works for families, couples and groups alike.</p>'),
    dest('dest_abudhabi', 'Abu Dhabi', 'United Arab Emirates', 165, 2, true, '<p>Home of the Sheikh Zayed Grand Mosque, Yas Island theme parks and quiet corniche beaches.</p>'),
    dest('dest_bali', 'Bali', 'Indonesia', 150, 3, true, '<p>Rice terraces, temples and surf beaches — an easy honeymoon favourite.</p>'),
    dest('dest_maldives', 'Maldives', 'Maldives', 185, 4, true, '<p>Overwater villas and turquoise lagoons for a slow, private holiday.</p>'),
    dest('dest_singapore', 'Singapore', 'Singapore', 260, 5, false, '<p>Gardens by the Bay, Sentosa and street food in one compact city.</p>'),
    dest('dest_bangkok', 'Bangkok', 'Thailand', 20, 6, false, '<p>Temples, night markets and quick add-on trips to Pattaya or Phuket.</p>'),
  ];

  // ---------------- themes ----------------
  const themeNames = [
    ['Honeymoon', 335, 'Romantic escapes for two.'],
    ['Adventure', 25, 'Trekking, diving, desert dunes and adrenaline.'],
    ['Family', 120, 'Kid-friendly stays and easy itineraries.'],
    ['Luxury', 45, '5-star stays with private transfers.'],
    ['Beach', 190, 'Sun, sand and island hopping.'],
    ['Safari', 35, 'Desert and wildlife safaris.'],
  ];

  // ---------------- packages ----------------
  const pk = (id, name, destinationId, country, days, nights, price, discountPrice, type, theme, status, featured, ago, hue) => ({
    id, name, destinationId, country, days, nights, price, discountPrice, type, theme, status, featured,
    inclusions: ['Return airport transfers', 'Hotel stay with breakfast', 'Guided sightseeing as per itinerary', 'All taxes'],
    exclusions: ['International flights', 'Lunch & dinner unless mentioned', 'Personal expenses', 'Travel insurance'],
    itinerary: [
      { title: 'Arrival & check-in', desc: 'Airport pickup and hotel check-in. Evening free.' },
      { title: 'City highlights', desc: 'Guided tour of the main attractions with lunch stop.' },
      { title: 'Leisure day', desc: 'Free day, optional add-on activities.' },
    ],
    gallery: [M(name.split(' ').slice(0, 2).join(' '), 'Packages', hue)],
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''),
    createdAt: iso(ago + 10), updatedAt: iso(ago),
  });
  const packages = [
    pk('pkg_dubai_delight', 'Dubai Delight 5D/4N', 'dest_dubai', 'United Arab Emirates', 5, 4, 3200, 2650, 'Hot Deal', 'Family', 'Published', true, 1, 205),
    pk('pkg_dubai_luxe', 'Dubai Skyline Luxe 4D/3N', 'dest_dubai', 'United Arab Emirates', 4, 3, 4800, 4800, 'Normal', 'Luxury', 'Published', true, 2, 215),
    pk('pkg_abudhabi', 'Abu Dhabi Grand Mosque & Yas 3D/2N', 'dest_abudhabi', 'United Arab Emirates', 3, 2, 2100, 1850, 'Hot Deal', 'Family', 'Published', false, 4, 170),
    pk('pkg_bali', 'Bali Honeymoon Escape 6D/5N', 'dest_bali', 'Indonesia', 6, 5, 3900, 3450, 'Hot Deal', 'Honeymoon', 'Published', true, 6, 155),
    pk('pkg_maldives', 'Maldives Overwater Retreat 5D/4N', 'dest_maldives', 'Maldives', 5, 4, 7800, 7800, 'Normal', 'Beach', 'Published', false, 9, 188),
    pk('pkg_singapore', 'Singapore Family Fun 5D/4N', 'dest_singapore', 'Singapore', 5, 4, 3300, 3300, 'Normal', 'Family', 'Draft', false, 0, 265),
  ];

  const themes = themeNames.map(([name, hue, description]) => ({
    id: 'th_' + name.toLowerCase(), name, icon: M(name + ' icon', 'Themes', hue), description, enabled: true,
    createdAt: iso(50), updatedAt: iso(20),
  }));

  // ---------------- hot deals ----------------
  const hotDeals = [
    { id: 'hd_1', source: 'Existing package', packageId: 'pkg_dubai_delight', title: 'Dubai Delight — Weekend Flash Sale', originalPrice: 3200, offerPrice: 2650, discount: 17, validTill: addDays(today, 12), badge: 'Limited Offer', showOnHome: true, createdAt: iso(3), updatedAt: iso(1) },
    { id: 'hd_2', source: 'Existing package', packageId: 'pkg_bali', title: 'Bali Honeymoon — Couples Special', originalPrice: 3900, offerPrice: 3450, discount: 12, validTill: addDays(today, 25), badge: 'Best Deal', showOnHome: true, createdAt: iso(5), updatedAt: iso(5) },
    { id: 'hd_3', source: 'Create new', packageId: '', destinationId: 'dest_abudhabi', title: 'Abu Dhabi 2N Stay + Ferrari World', description: 'Two nights with theme park tickets.', originalPrice: 1900, offerPrice: 1500, discount: 21, validTill: addDays(today, -2), badge: 'Limited Offer', showOnHome: false, createdAt: iso(20), updatedAt: iso(9) },
  ];

  // ---------------- hotels ----------------
  const hotel = (id, name, location, destinationId, stars, priceMin, priceMax, amenities, active, hue) => ({
    id, name, location, destinationId, stars, priceMin, priceMax, amenities, active, gallery: [M(name, 'Hotels', hue)], createdAt: iso(40), updatedAt: iso(12),
  });
  const hotels = [
    hotel('h_skyline', 'Skyline Grand Hotel', 'Downtown Dubai', 'dest_dubai', 4, 320, 560, ['Free Wi-Fi', 'Pool', 'Gym', 'Breakfast included'], true, 205),
    hotel('h_palm', 'Palm Crescent Resort', 'Palm Jumeirah, Dubai', 'dest_dubai', 5, 950, 2100, ['Free Wi-Fi', 'Pool', 'Spa', 'Beach access', 'Kids club'], true, 195),
    hotel('h_marina', 'Marina Bay Suites', 'Dubai Marina', 'dest_dubai', 4, 380, 640, ['Free Wi-Fi', 'Pool', 'Restaurant', 'Parking'], true, 215),
    hotel('h_coral', 'Coral Sands Beach Villas', 'Seminyak, Bali', 'dest_bali', 5, 400, 900, ['Free Wi-Fi', 'Pool', 'Spa', 'Beach access', 'Airport shuttle'], true, 150),
    hotel('h_lagoon', 'Lagoon Overwater Retreat', 'North Malé Atoll', 'dest_maldives', 5, 1400, 3200, ['Spa', 'Beach access', 'Restaurant', 'Breakfast included'], false, 185),
  ];

  // ---------------- visa ----------------
  const visaDocs = ['Passport valid for 6+ months', 'Passport-size photo (white background)', 'Confirmed return ticket', 'Hotel booking / itinerary', 'Bank statement (last 3 months)'];
  const visa = (id, country, code, visaType, processingTime, fee, enabled, hue) => ({
    id, country, flag: M(code + ' flag', 'Visa', hue), visaType, processingTime, fee, documents: visaDocs, enabled,
    eligibility: `<p>Indian passport holders travelling for leisure. Minimum ${visaType === 'Business' ? 'invitation letter from host company' : 'confirmed accommodation'} required.</p>`,
    metaTitle: `${country} ${visaType} visa | TourDesk`, metaDescription: `Apply for a ${country} ${visaType.toLowerCase()} visa online with expert help.`,
    slug: 'visa-' + country.toLowerCase().replace(/\s+/g, '-'), createdAt: iso(45), updatedAt: iso(15),
  });
  const visas = [
    visa('v_uae', 'UAE', 'AE', 'Tourist', '3–4 working days', 350, true, 140),
    visa('v_sg', 'Singapore', 'SG', 'Tourist', '4–5 working days', 280, true, 5),
    visa('v_th', 'Thailand', 'TH', 'Tourist', '2–3 working days', 220, true, 230),
    visa('v_my', 'Malaysia', 'MY', 'Business', '5–7 working days', 400, false, 40),
  ];

  // ---------------- users & drivers ----------------
  const user = (id, name, email, password, role, phone) => ({ id, name, email, password, role, phone, active: true, lastLogin: '', createdAt: iso(90), updatedAt: iso(90) });
  const users = [
    user('u_admin', 'Site Owner', 'admin@tourdesk.com', 'admin123', 'Admin', '+971 50 000 0001'),
    user('u_mgr', 'Meera Iyer', 'manager@tourdesk.com', 'manager123', 'Manager', '+971 50 000 0002'),
    user('u_ops1', 'Faisal Khan', 'ops@tourdesk.com', 'ops123', 'Operator', '+971 50 000 0003'),
    user('u_ops2', 'Sneha Rao', 'ops2@tourdesk.com', 'ops123', 'Operator', '+971 50 000 0004'),
    user('u_acc', 'Anil Kumar', 'accounts@tourdesk.com', 'acc123', 'Accountant', '+971 50 000 0005'),
    user('u_staff', 'Divya Reddy', 'staff@tourdesk.com', 'staff123', 'Staff', '+971 50 000 0006'),
  ];
  const drv = (id, name, contact, vehicleTypes, active = true) => ({ id, name, contact, vehicleTypes, active, licenseNo: '', notes: '', createdAt: iso(70), updatedAt: iso(70) });
  const drivers = [
    drv('d_ahmed', 'Ahmed Ali', '+971 50 111 2233', ['5 Seater', '7 Seater']),
    drv('d_imran', 'Imran Khan', '+971 55 222 3344', ['7 Seater']),
    drv('d_rashid', 'Rashid Mehmood', '+971 52 333 4455', ['12 Seater', '15 Seater']),
    drv('d_suresh', 'Suresh Nair', '+971 56 444 5566', ['5 Seater']),
    drv('d_yusuf', 'Yusuf Hameed', '+971 54 555 6677', ['15 Seater', '25 Seater']),
    drv('d_bilal', 'Bilal Sheikh', '+971 58 666 7788', ['25 Seater', '45 Seater Coach']),
  ];

  // ---------------- enquiries ----------------
  const enq = (name, phone, destination, packageId, status, ago, travellers, source) => ({
    id: uid('enq'), name, phone, email: name.split(' ')[0].toLowerCase() + '@example.com', destination, packageId, travelDate: addDays(today, 30 + ago),
    travellers, message: `Interested in ${destination}. Please share the best price.`, status, source, createdAt: iso(ago, 11), updatedAt: iso(ago, 11),
  });
  const enquiries = [
    enq('Rahul Sharma', '+91 98480 12345', 'Dubai', 'pkg_dubai_delight', 'Closed', 21, 4, 'Website'),
    enq('Priya Nair', '+91 99590 22110', 'Bali', 'pkg_bali', 'Contacted', 1, 2, 'Instagram'),
    enq('Karthik Reddy', '+91 90000 44551', 'Maldives', 'pkg_maldives', 'New', 0, 2, 'Website'),
    enq('Fatima Zaidi', '+91 98765 11223', 'Dubai', 'pkg_dubai_luxe', 'New', 0, 3, 'WhatsApp'),
    enq('Sanjay Gupta', '+91 98110 77889', 'Abu Dhabi', 'pkg_abudhabi', 'Contacted', 4, 5, 'Referral'),
    enq('Lakshmi Devi', '+91 91234 55667', 'Singapore', 'pkg_singapore', 'Closed', 35, 4, 'Website'),
    enq('Arjun Mehta', '+91 98220 33445', 'Dubai', 'pkg_dubai_delight', 'Closed', 52, 2, 'Website'),
    enq('Neha Kapoor', '+91 97000 88991', 'Bali', 'pkg_bali', 'Closed', 68, 2, 'Instagram'),
    enq('Vikram Singh', '+91 98765 00112', 'Bangkok', '', 'Contacted', 82, 6, 'Website'),
    enq('Anita Joseph', '+91 98450 66778', 'Dubai', 'pkg_dubai_luxe', 'Closed', 96, 2, 'WhatsApp'),
    enq('Rohit Verma', '+91 99000 12121', 'Maldives', 'pkg_maldives', 'Closed', 110, 2, 'Website'),
    enq('Deepa Menon', '+91 98980 45454', 'Dubai', 'pkg_dubai_delight', 'Closed', 128, 4, 'Referral'),
  ];

  // ---------------- costings ----------------
  const R = (day, desc, rate, pax = 4) => ({ ...newRow(day, pax), desc, rate });
  const c1 = {
    id: 'cst_1', opNo: formatNo('op', 1001), token: 'TKN-7K2M9Q', customer: 'Rahul Sharma', phone: '+91 98480 12345', email: 'rahul.sharma@example.com',
    travelFrom: addDays(today, -1), travelTo: addDays(today, 3), adults: 4, children: 0, ppBasis: 'all', activeVariant: 'n4', status: 'Confirmed', notes: 'Family of four. Vegetarian meals.',
    variants: [
      { id: 'n4', label: '4 Nights', markup: 15, rows: [
        R('Day 1', 'Airport arrival transfer – PVT', 40), R('Day 1', '4 nights stay at 4★ hotel with breakfast (twin sharing)', 520),
        R('Day 1', 'Marina dhow cruise with dinner', 95), R('Day 2', 'Dubai half-day city tour – SIC', 75), R('Day 2', 'Burj Khalifa At The Top (level 124/125)', 145),
        R('Day 3', 'Desert safari with BBQ dinner – PVT', 110), R('Day 4', 'Abu Dhabi city tour with Grand Mosque – PVT', 165), R('Day 5', 'Airport departure transfer – PVT', 40),
      ] },
      { id: 'n3', label: '3 Nights', markup: 15, rows: [
        R('Day 1', 'Airport arrival transfer – PVT', 40), R('Day 1', '3 nights stay at 4★ hotel with breakfast (twin sharing)', 390),
        R('Day 1', 'Marina dhow cruise with dinner', 95), R('Day 2', 'Dubai half-day city tour – SIC', 75), R('Day 2', 'Burj Khalifa At The Top (level 124/125)', 145),
        R('Day 3', 'Desert safari with BBQ dinner – PVT', 110), R('Day 4', 'Airport departure transfer – PVT', 40),
      ] },
      { id: 'n3a', label: '3 Nights Apartment', markup: 12, rows: [
        R('Day 1', 'Airport arrival transfer – PVT', 40), R('Day 1', '3 nights 2-bedroom apartment (sleeps 4)', 260),
        R('Day 2', 'Dubai half-day city tour – SIC', 75), R('Day 2', 'Burj Khalifa At The Top (level 124/125)', 145),
        R('Day 3', 'Desert safari with BBQ dinner – PVT', 110), R('Day 4', 'Airport departure transfer – PVT', 40),
      ] },
    ],
    createdAt: iso(6), updatedAt: iso(2),
  };
  const c2 = {
    id: 'cst_2', opNo: formatNo('op', 1002), token: 'TKN-4PX8LD', customer: 'Fatima Zaidi', phone: '+91 98765 11223', email: 'fatima@example.com',
    travelFrom: addDays(today, 20), travelTo: addDays(today, 24), adults: 2, children: 1, ppBasis: 'all', activeVariant: 'n4', status: 'Draft', notes: '',
    variants: [
      { id: 'n4', label: '4 Nights', markup: 15, rows: [R('Day 1', 'Airport arrival transfer – PVT', 40, 3), R('Day 1', '4 nights stay at 4★ hotel with breakfast', 540, 3), R('Day 2', 'Dubai city tour – SIC', 75, 3)] },
      { id: 'n3', label: '3 Nights', markup: 15, rows: [R('Day 1', 'Airport arrival transfer – PVT', 40, 3), R('Day 1', '3 nights stay at 4★ hotel with breakfast', 410, 3)] },
      { id: 'n3a', label: '3 Nights Apartment', markup: 12, rows: [R('Day 1', 'Airport arrival transfer – PVT', 40, 3), R('Day 1', '3 nights apartment', 280, 3)] },
    ],
    createdAt: iso(1), updatedAt: iso(0),
  };
  const costings = [c2, c1];

  // ---------------- invoices ----------------
  const inv1 = buildInvoice(c1, c1.variants[0], { invoiceNo: formatNo('inv', 2001), billNo: formatNo('bill', 3001), dueDate: addDays(today, 2), showBreakdown: true, notes: '' });
  inv1.id = 'inv_1';
  inv1.payments = [{ id: 'pay_1', date: addDays(today, -4), amount: 2000, method: 'Bank transfer', ref: 'TXN-88231' }];
  const manualInvoice = (id, invoiceNo, billNo, opNo, token, customer, phone, rows, dueDate, payments) =>
    recalcInvoice({
      id, invoiceNo, billNo, opNo, token, costingId: '', variantLabel: 'Land package', customer, phone, email: '', travelFrom: addDays(today, -6), travelTo: addDays(today, -3),
      adults: 2, children: 0, rows, markup: 10, ppBasis: 'all', net: 0, markupAmt: 0, total: 0, pp: 0, issueDate: addDays(today, -10), dueDate, payments, paid: 0, status: 'Pending',
      showBreakdown: true, notes: '', createdAt: iso(10),
    });
  const invoices = [
    recalcInvoice(inv1),
    manualInvoice('inv_2', formatNo('inv', 2002), formatNo('bill', 3002), formatNo('op', 988), 'TKN-Q9W3ZT', 'Sarah & Tom Wilson', '+44 7700 900123',
      [R('Day 1', 'Desert safari with BBQ dinner – PVT', 120, 2), R('Day 2', 'Burj Khalifa At The Top', 150, 2)], addDays(today, -5), [{ id: 'pay_2', date: addDays(today, -6), amount: 600, method: 'Card', ref: 'POS-1102' }]),
    manualInvoice('inv_3', formatNo('inv', 2003), formatNo('bill', 3003), formatNo('op', 991), 'TKN-M2N7HB', 'Al Mansoori Family', '+971 50 777 8899',
      [R('Day 1', 'Abu Dhabi city tour with Grand Mosque – PVT (12 seater)', 165, 8), R('Day 1', 'Ferrari World tickets', 260, 8)], addDays(today, -3), []),
  ];
  invoices[1] = recalcInvoice({ ...invoices[1], payments: [{ id: 'pay_2', date: addDays(today, -6), amount: invoices[1].total, method: 'Card', ref: 'POS-1102' }] });

  // ---------------- confirmed + daily operations ----------------
  const confirmedTotals = calcTotals(c1.variants[0].rows, c1.variants[0].markup, c1.adults, c1.children, c1.ppBasis);
  const confirmed = [
    {
      id: 'cf_1', costingId: 'cst_1', opNo: c1.opNo, token: c1.token, customer: c1.customer, phone: c1.phone, adults: c1.adults, children: c1.children,
      travelFrom: c1.travelFrom, travelTo: c1.travelTo, variantLabel: '4 Nights', rows: c1.variants[0].rows.map((r) => ({ ...r })), markup: 15,
      ...confirmedTotals, invoiceId: 'inv_1', opsStaff: 'Faisal Khan', salesStaff: 'Meera Iyer', status: 'Confirmed', confirmedAt: iso(4),
    },
  ];
  const ops = buildOpsFromCosting(c1, c1.variants[0], { opsStaff: 'Faisal Khan', salesStaff: 'Meera Iyer', invoice: invoices[0] });
  const patchOps = (i, p) => Object.assign(ops[i], p);
  const drvPatch = (id) => {
    const d = drivers.find((x) => x.id === id);
    return { driverId: d.id, driverName: d.name, driverContact: d.contact };
  };
  patchOps(0, { pickupTime: '14:30', pickupPoint: 'DXB Terminal 3', dropPoint: 'Skyline Grand Hotel', flight: 'EK 525 · arr 14:05', vehicleType: '7 Seater', ...drvPatch('d_imran'), supplier: 'Gulf Star Transfers', status: 'Completed' });
  patchOps(1, { supplier: 'Skyline Grand Hotel', status: 'Completed' });
  patchOps(2, { pickupTime: '19:00', pickupPoint: 'Hotel lobby', dropPoint: 'Dubai Marina', tourTime: '20:00', vehicleType: '7 Seater', ...drvPatch('d_imran'), supplier: 'Marina Cruises', status: 'Completed' });
  patchOps(3, { pickupTime: '09:00', pickupPoint: 'Skyline Grand Hotel lobby', dropPoint: 'Same as pickup', tourTime: '09:30', vehicleType: '7 Seater', ...drvPatch('d_imran'), supplier: 'Al Nakheel Tours', status: 'In Progress' });
  patchOps(4, { pickupTime: '16:30', pickupPoint: 'Skyline Grand Hotel lobby', dropPoint: 'Burj Khalifa', tourTime: '17:30', vehicleType: '7 Seater', ...drvPatch('d_imran'), supplier: 'Gulf Star Transfers' });
  patchOps(5, { pickupTime: '15:00', pickupPoint: 'Skyline Grand Hotel lobby', dropPoint: 'Desert camp', tourTime: '15:30', vehicleType: '7 Seater', ...drvPatch('d_ahmed'), supplier: 'Arabian Sands Safari' });
  patchOps(6, { pickupTime: '08:30', pickupPoint: 'Skyline Grand Hotel lobby', dropPoint: 'Sheikh Zayed Grand Mosque', tourTime: '11:00', vehicleType: '7 Seater', ...drvPatch('d_imran'), supplier: 'Gulf Star Transfers' });
  patchOps(7, { pickupTime: '10:00', pickupPoint: 'Skyline Grand Hotel lobby', dropPoint: 'DXB Terminal 3', flight: 'EK 526 · dep 14:10', vehicleType: '7 Seater', ...drvPatch('d_ahmed'), supplier: 'Gulf Star Transfers' });

  const other = (date, opNo, token, client, adults, children, service, pickupTime, pickupPoint, dropPoint, tourTime, contact, vehicleType, driverId, supplier, sicPvt, cost, sale, pay, invNo, status) =>
    blankOpsRow({
      date, opNo, token, clientName: client, adults, children, service, pickupTime, pickupPoint, dropPoint, tourTime, clientContact: contact, vehicleType,
      ...(driverId ? drvPatch(driverId) : {}), supplier, sicPvt, supplierCost: cost, saleAmount: sale, paymentStatus: pay, opsStaff: 'Sneha Rao', salesStaff: 'Meera Iyer',
      invoiceNo: invNo, billNo: invNo ? invNo.replace('INV', 'BILL').replace('20', '30') : '', status,
    });
  ops.push(
    other(today, formatNo('op', 988), 'TKN-Q9W3ZT', 'Sarah & Tom Wilson', 2, 0, 'Desert safari with BBQ dinner', '15:00', 'Marina Bay Suites', 'Desert camp', '15:30', '+44 7700 900123', '5 Seater', 'd_suresh', 'Arabian Sands Safari', 'PVT', 200, 240, 'Paid', 'INV-2002', 'Upcoming'),
    other(today, formatNo('op', 991), 'TKN-M2N7HB', 'Al Mansoori Family', 6, 2, 'Abu Dhabi city tour with Grand Mosque', '08:00', 'Palm Crescent Resort', 'Grand Mosque', '10:00', '+971 50 777 8899', '12 Seater', 'd_rashid', 'Gulf Star Transfers', 'PVT', 1100, 1400, 'Pending', 'INV-2003', 'Payment Pending'),
    other(addDays(today, 1), formatNo('op', 995), 'TKN-B8C1DX', 'Kumar Group (Hyderabad)', 12, 3, 'Dubai Frame + Miracle Garden', '09:30', 'Skyline Grand Hotel', 'Dubai Frame', '10:15', '+91 90000 55566', '15 Seater', 'd_yusuf', 'Al Nakheel Tours', 'PVT', 900, 1150, 'Partially Paid', '', 'Upcoming'),
    other(addDays(today, 2), formatNo('op', 997), 'TKN-J5K6LM', 'Priya & Ravi', 2, 0, 'Airport arrival transfer', '21:15', 'DXB Terminal 2', 'Marina Bay Suites', '', '+91 99590 22110', '5 Seater', 'd_ahmed', 'Gulf Star Transfers', 'PVT', 55, 80, 'Pending', '', 'Upcoming'),
  );

  // ---------------- base db ----------------
  const settings = {
    siteName: 'Cityone Tours',
    tagline: 'Journeys made simple',
    logo: '/cityone-logo.jpg',
    brandColor: '#EB1F27',
    navbar: [
      { id: 'destination', label: 'Destination', slug: '/destinations', enabled: true },
      { id: 'hotdeals', label: 'Hot Deals', slug: '/hot-deals', enabled: true },
      { id: 'themes', label: 'Themes', slug: '/themes', enabled: true },
      { id: 'visa', label: 'Visa', slug: '/visa', enabled: true },
      { id: 'hotels', label: 'Hotels', slug: '/hotels', enabled: true },
      { id: 'contact', label: 'Contact', slug: '/contact', enabled: false },
    ],
    sections: [
      { id: 'hero', label: 'Hero banner & search box', enabled: true },
      { id: 'featuredDestinations', label: 'Featured destinations', enabled: true },
      { id: 'hotDeals', label: 'Hot deals strip', enabled: true },
      { id: 'featuredPackages', label: 'Featured packages', enabled: true },
      { id: 'themes', label: 'Browse by theme', enabled: true },
      { id: 'visa', label: 'Visa help', enabled: true },
      { id: 'hotels', label: 'Popular hotels', enabled: false },
      { id: 'testimonials', label: 'Customer reviews', enabled: false },
      { id: 'newsletter', label: 'Newsletter sign-up', enabled: true },
    ],
    featuredPackageIds: ['pkg_dubai_delight', 'pkg_bali', 'pkg_dubai_luxe'],
    currency: { code: 'AED', symbol: 'AED', position: 'before' },
    contact: { company: 'Cityone Tours', address: '', phone: '', whatsapp: '', email: '', website: '', trn: '' },
    social: { facebook: '', instagram: '', x: '', youtube: '', linkedin: '' },
    reminders: { enabled: true, daysBefore: 3, daysAfter: 2, morningTime: '07:00', pickupLeadMin: 60 },
    invoice: { terms: 'Payment is due by the date shown. Bookings are confirmed on receipt of the advance amount. Cancellation charges apply as per the supplier policy.', bank: '' },
  };

  const seo = (id, name, slug, title, description, keywords) => ({ id, name, slug, metaTitle: title, metaDescription: description, keywords, sitemap: true, noindex: false, createdAt: iso(30), updatedAt: iso(30) });
  const seoPages = [
    seo('seo_home', 'Home', '/', 'TourDesk Travels — holiday packages, visas & hotels', 'Handpicked holiday packages, visa help and hotel deals for Dubai, Bali, Maldives and more.', 'tour packages, holiday deals, dubai packages, visa'),
    seo('seo_dest', 'Destinations', '/destinations', 'Top holiday destinations | TourDesk', 'Explore popular destinations with ready-to-book packages.', 'destinations, dubai, bali, maldives'),
    seo('seo_deals', 'Hot Deals', '/hot-deals', 'Hot holiday deals & offers | TourDesk', 'Limited-period offers on our most popular tour packages.', 'hot deals, offers, discount holiday packages'),
    seo('seo_themes', 'Themes', '/themes', 'Holiday themes — honeymoon, family, adventure | TourDesk', 'Find the right trip by theme: honeymoon, family, luxury, beach and safari.', 'honeymoon packages, family holidays'),
    seo('seo_visa', 'Visa', '/visa', 'Visa services | TourDesk', 'Country-wise visa guidance, fees and required documents.', 'visa, tourist visa, dubai visa'),
    seo('seo_hotels', 'Hotels', '/hotels', 'Hotels & resorts | TourDesk', 'Compare hotels by star rating, price range and amenities.', 'hotels, resorts'),
    seo('seo_contact', 'Contact', '/contact', 'Contact TourDesk Travels', 'Talk to a travel expert by phone, WhatsApp or email.', 'contact, enquiry'),
  ];

  const db = {
    destinations, packages, themes, hotDeals, hotels, visas, enquiries, media, drivers, users, seoPages,
    costings, confirmed, operations: ops, invoices, suppliers: [], supplierPayments: [], reminders: [], reminderLog: [], notifications: [], tasks: [], vouchers: [],
    counters: { op: 1002, inv: 2003, bill: 3003 }, settings, permissions: DEFAULT_PERMISSIONS,
  };

  // ---------------- reminders ----------------
  const rem = [];
  invoices.forEach((inv) => rem.push(...buildInvoiceReminders(inv, db)));
  ops.forEach((o) => rem.push(...buildOpsReminders(o, db)));
  rem.push(...buildDigests(db, ops.map((o) => o.date)));
  rem.push(makeReminder({ key: 'manual:seed1', type: 'Follow-up', refType: 'manual', opNo: c2.opNo, token: c2.token, customer: c2.customer, recipientRole: 'Operator', recipientName: 'Faisal Khan', channels: ['Notification'], scheduledAt: `${addDays(today, 1)}T11:00`, message: 'Call Fatima Zaidi and share the 4-night costing.', createdBy: 'manual' }));
  const sent = makeReminder({ key: 'seed:sent1', type: 'Payment Due', refType: 'invoice', refId: 'inv_1', opNo: c1.opNo, token: c1.token, customer: c1.customer, recipientRole: 'Customer', recipientName: c1.customer, recipientContact: c1.email, channels: ['Email', 'WhatsApp'], scheduledAt: `${addDays(today, -3)}T10:00`, status: 'Sent', sentAt: iso(3, 10), message: `Hi ${c1.customer}, thank you for confirming. Balance for ${invoices[0].invoiceNo} is due on ${addDays(today, 2)}.` });
  rem.push(sent);
  db.reminders = rem;
  db.reminderLog = [
    { id: uid('log'), reminderId: sent.id, at: sent.sentAt, type: sent.type, recipientRole: 'Customer', recipient: c1.customer, contact: c1.email, channels: sent.channels, opNo: c1.opNo, status: 'Sent', error: '', message: sent.message },
  ];
  db.notifications = [
    { id: uid('ntf'), key: 'seed1', title: 'New enquiry', body: 'Fatima Zaidi asked about Dubai Skyline Luxe 4D/3N', link: '/enquiries', tone: 'info', read: false, at: iso(0, 9) },
    { id: uid('ntf'), key: 'seed2', title: 'Payment overdue', body: 'Al Mansoori Family · INV-2003 was due 3 days ago', link: '/invoices', tone: 'danger', read: false, at: iso(0, 8) },
  ];
  return db;
}
