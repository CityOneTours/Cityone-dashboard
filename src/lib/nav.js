import {
  BellRing, Calculator, CalendarDays, Car, ClipboardCheck, Flame, Hotel, Images, Inbox, LayoutDashboard, MapPin, Package,
  ListChecks, Palette, Receipt, Ticket, SearchCheck, Settings, ShieldCheck, Stamp, Building2, Wallet,
} from 'lucide-react';

export const NAV = [
  { key: 'dashboard', label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { key: 'tasks', label: 'My Tasks', path: '/tasks', icon: ListChecks, everyone: true },
  { key: 'destinations', label: 'Destinations', path: '/destinations', icon: MapPin },
  { key: 'packages', label: 'Tour Packages', path: '/packages', icon: Package },
  { key: 'hotdeals', label: 'Hot Deals', path: '/hot-deals', icon: Flame },
  { key: 'themes', label: 'Themes', path: '/themes', icon: Palette },
  { key: 'visa', label: 'Visa Management', path: '/visa', icon: Stamp },
  { key: 'hotels', label: 'Hotels', path: '/hotels', icon: Hotel },
  { key: 'enquiries', label: 'Enquiries', path: '/enquiries', icon: Inbox },
  { key: 'costing', label: 'Costing', path: '/costing', icon: Calculator },
  { key: 'accepted', label: 'Accepted Quotes', path: '/accepted', icon: ClipboardCheck },
  { key: 'confirmed', label: 'Confirmed Packages', path: '/confirmed', icon: ClipboardCheck },
  { key: 'operations', label: 'Daily Operations', path: '/operations', icon: CalendarDays },
  { key: 'drivers', label: 'Drivers', path: '/drivers', icon: Car },
  { key: 'invoices', label: 'Invoices', path: '/invoices', icon: Receipt },
  { key: 'suppliers', label: 'Suppliers', path: '/suppliers', icon: Building2 },
  { key: 'vouchers', label: 'Vouchers', path: '/vouchers', icon: Ticket },
  { key: 'payments', label: 'Payment History', path: '/payments', icon: Wallet },
  { key: 'reminders', label: 'Reminders', path: '/reminders', icon: BellRing },
  { key: 'media', label: 'Media Library', path: '/media', icon: Images },
  { key: 'settings', label: 'Website Settings', path: '/settings', icon: Settings },
  { key: 'seo', label: 'SEO Settings', path: '/seo', icon: SearchCheck },
  { key: 'users', label: 'Users & Roles', path: '/users', icon: ShieldCheck },
];

export const GROUPS = [
  { title: null, keys: ['dashboard', 'tasks'] },
  { title: 'Website content', keys: ['destinations', 'packages', 'hotdeals', 'themes', 'visa', 'hotels'] },
  { title: 'Sales & operations', keys: ['enquiries', 'costing', 'accepted', 'confirmed', 'operations', 'drivers', 'suppliers', 'vouchers', 'invoices', 'payments', 'reminders'] },
  { title: 'Manage', keys: ['media', 'settings', 'seo', 'users'] },
];
