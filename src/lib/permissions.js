// Every sidebar page is a "module". Roles get access to a list of modules.
// Admins can change the matrix from  Users & Roles  in the dashboard.
export const MODULES = [
  { key: 'dashboard', label: 'Dashboard', group: 'Overview' },
  { key: 'destinations', label: 'Destinations', group: 'Website content' },
  { key: 'packages', label: 'Tour Packages', group: 'Website content' },
  { key: 'hotdeals', label: 'Hot Deals', group: 'Website content' },
  { key: 'themes', label: 'Themes', group: 'Website content' },
  { key: 'visa', label: 'Visa Management', group: 'Website content' },
  { key: 'hotels', label: 'Hotels', group: 'Website content' },
  { key: 'enquiries', label: 'Enquiries', group: 'Sales & operations' },
  { key: 'costing', label: 'Costing', group: 'Sales & operations' },
  { key: 'accepted', label: 'Accepted Quotes', group: 'Sales & operations' },
  { key: 'confirmed', label: 'Confirmed Packages', group: 'Sales & operations' },
  { key: 'operations', label: 'Daily Operations', group: 'Sales & operations' },
  { key: 'drivers', label: 'Drivers', group: 'Sales & operations' },
  { key: 'invoices', label: 'Invoices', group: 'Sales & operations' },
  { key: 'suppliers', label: 'Suppliers', group: 'Sales & operations' },
  { key: 'vouchers', label: 'Vouchers', group: 'Sales & operations' },
  { key: 'payments', label: 'Payment History', group: 'Sales & operations' },
  { key: 'reminders', label: 'Reminders', group: 'Sales & operations' },
  { key: 'media', label: 'Media Library', group: 'Manage' },
  { key: 'settings', label: 'Website Settings', group: 'Manage' },
  { key: 'seo', label: 'SEO Settings', group: 'Manage' },
  { key: 'users', label: 'Users & Roles', group: 'Manage' },
];

export const ROLES = ['Admin', 'Manager', 'Operator', 'Accountant', 'Staff', 'Developer'];

const WEBSITE = ['destinations', 'packages', 'hotdeals', 'themes', 'visa', 'hotels'];
const all = MODULES.map((m) => m.key);
export const DEFAULT_PERMISSIONS = {
  Admin: all,
  Manager: all.filter((k) => k !== 'users'),
  Operator: ['dashboard', 'enquiries', 'costing', 'accepted', 'confirmed', 'operations', 'drivers', 'suppliers', 'vouchers', 'reminders'],
  Accountant: ['dashboard', 'costing', 'accepted', 'confirmed', 'invoices', 'payments', 'suppliers', 'reminders'],
  Staff: ['dashboard', 'destinations', 'packages', 'hotdeals', 'themes', 'visa', 'hotels', 'enquiries', 'media', 'seo'],
  Developer: ['dashboard', ...WEBSITE], // Website content only
};

export const can = (db, user, moduleKey) => {
  if (!user) return false;
  if (user.role === 'Admin') return true; // Admin can never lock themselves out
  return (db.permissions?.[user.role] || []).includes(moduleKey);
};

const WEBSITE_KEYS = ['destinations', 'packages', 'hotdeals', 'themes', 'visa', 'hotels'];

// What a person sees in the sidebar and may open.
// Admin and Manager: Sales & operations only (no website pages, media, SEO or settings).
// Admin also keeps Users & Roles.
export const navAllowed = (db, user, key) => {
  if (!user) return false;
  if (user.role === 'Admin' || user.role === 'Manager') {
    if (WEBSITE_KEYS.includes(key) || ['media', 'settings', 'seo'].includes(key)) return false;
    if (key === 'users') return user.role === 'Admin';
    return true;
  }
  return can(db, user, key);
};

// Only the Developer sees the website statistics dashboard.
export const seesWebsite = (db, user) => user?.role === 'Developer';
