// Countries used for supplier and voucher filters. Existing supplier countries are added automatically.
export const COUNTRIES = [
  'United Arab Emirates', 'Saudi Arabia', 'Oman', 'Qatar', 'Bahrain', 'Kuwait', 'Jordan', 'Egypt',
  'Turkey', 'Georgia', 'Azerbaijan', 'Armenia', 'Russia', 'Morocco',
  'Singapore', 'Malaysia', 'Thailand', 'Indonesia', 'Vietnam', 'Cambodia', 'Philippines',
  'India', 'Sri Lanka', 'Maldives', 'Nepal', 'Bhutan', 'Japan', 'China', 'South Korea', 'Hong Kong',
  'Kenya', 'Tanzania', 'South Africa', 'Mauritius',
  'United Kingdom', 'France', 'Italy', 'Spain', 'Switzerland', 'Germany', 'Greece', 'USA', 'Canada', 'Australia', 'New Zealand',
  'Other',
];

// List for dropdowns: standard countries plus any country already used on a supplier or voucher.
export const countryOptions = (db) =>
  [...new Set([...COUNTRIES, ...(db.suppliers || []).map((s) => s.country), ...(db.vouchers || []).map((v) => v.country)].filter(Boolean))]
    .sort((a, b) => (a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b)));
