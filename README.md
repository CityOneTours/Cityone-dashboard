# TourDesk Admin Dashboard

A complete admin dashboard for a Tours & Travels website: manage every page of
the website (destinations, packages, hot deals, themes, visa, hotels) plus a
full back-office system to replace manual Excel sheets — costing, invoicing,
daily operations, drivers, and automatic reminders.

Built with React 18 + Vite. All data is saved to a shared Supabase database, so the whole team works on
the same records in real time. See "Going live" below.

## Running it

```
npm install
npm run dev       # start the dashboard at http://localhost:5173
npm run build     # produce a production build in /dist
npm run preview   # preview the production build locally
```

## Going live (shared database, real-time team use)

The dashboard now saves to a free Supabase database (Postgres). Every change
is saved immediately, and everyone's screen updates live. Follow these steps once.

### 1. Create the database (free)
1. Go to https://supabase.com, sign up, click **New project**. Pick the nearest
   region and save the database password somewhere safe.
2. Open **SQL Editor → New query**, paste the whole file `supabase/schema.sql`,
   click **Run**. It creates the tables, the access rules and the live-update
   channel. Safe to run again.
3. **Authentication → Sign In / Providers → Email**: keep Email enabled and
   **turn off "Allow new users to sign up"**. Only the admin creates logins.
4. **Project Settings → API**: copy the *Project URL* and the *anon public* key.
   Copy the *service_role* key too, but keep it secret (used only in step 3).

### 2. Connect the website to the database
Copy `.env.example` to `.env.local` in the project folder and fill in:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

Then run `npm install` and `npm run dev`.

### 3. Create the team logins
The script `scripts/seed-users.mjs` creates a login (email + password) for each
person in the team list, plus their profile in the dashboard. Run it **on your
own computer only**, in PowerShell from the project folder:

```powershell
$env:SUPABASE_URL="https://your-project.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="paste-service-role-key-here"
node scripts/seed-users.mjs
```

- Password rule: `CT1@` + the person's name in lower case, no spaces.
- People without an email yet (Aatika, Masood, Developer Sam) are skipped. Add
  their email in the team list in the script and run it again.
- Safe to re-run: existing logins are updated, not duplicated.

The first person who signs in copies the website content into the database
automatically. After that, sign in and check the Dashboard.

### 4. Put it online (optional, free)
- `npm run build` creates the `dist` folder.
- Upload `dist` to Netlify or Vercel (both free). In their settings, add the two
  `VITE_` values from step 2 as environment variables before building.
- Never put the service_role key in the website or in `.env.local` that gets
  uploaded. It is only used by the setup script.

### Roles
- **Admin / Manager**: everything. Admin always has full access.
- **Operator**: own dashboard (their services, follow-ups, enquiries, bookings).
- **Accountant**: costing, accepted quotes, invoices, payments, suppliers.
- **Staff**: website content and enquiries.
- **Developer**: website content only (Destinations, Packages, Hot Deals,
  Themes, Visa, Hotels). Their dashboard shows website pages only.

Change what each role can open in **Users & Roles**.

### Notes
- Website content pages are unchanged in this update.
- Sound: a chime plays for new notifications and task reminders. Browsers allow
  sound only after the first click or key press on the page.
- Reminder messages (SMS, WhatsApp, email) still need a sending service
  connected. The app records them but does not send them yet.

## What's inside

**Website content** — Destinations, Tour Packages (draft/publish, itinerary
builder, inclusions/exclusions, image gallery), Hot Deals (from an existing
package or a stand‑alone offer), Themes, Visa Management, Hotels. All content
management pages share the same list + form pattern (search, filters, sort,
Excel export, validation, draft auto‑save so nothing is lost if a tab closes).

**Sales & operations**
- **Enquiries** — leads with call/WhatsApp quick actions.
- **Costing** — day‑wise land package costing with three tabs (4 Nights /
  3 Nights / 3 Nights Apartment), live totals, markup %, Excel download with
  the same formulas as a manual sheet, and buttons to generate an invoice or
  confirm the package.
- **Confirmed Packages** — everything that's been confirmed from Costing.
- **Daily Operations** — the full day‑to‑day sheet (26 columns matching a
  typical ops sheet): date, operation/token numbers, client & pax, service,
  pickup/drop, vehicle type with **driver filtered by vehicle type** and
  auto‑filled contact, supplier, cost/sale, payment status, staff, invoice #,
  status. Import/export Excel (with a downloadable blank template), filter by
  date / driver / vehicle / payment / staff / search.
- **Drivers** — driver list with the vehicle types each one handles.
- **Invoices** — payment tracking (Paid / Pending / Partially Paid), payments
  log, Excel and PDF download.
- **Reminders** — payment‑due, follow‑up, pickup and custom reminders sent to
  customers, admin, operators or drivers by notification/email/SMS/WhatsApp;
  automatic (invoice due dates, pickup times, morning digests) plus manual;
  full history log.

**Manage** — Media Library, Website Settings (navigation, homepage sections,
currency, contact, reminders defaults), SEO Settings per page, Users & Roles
with a permissions matrix (Admin / Manager / Operator / Accountant / Staff).

## Vouchers (automatic reading and Cityone-branded copies)

Upload a supplier voucher (PDF, JPG, PNG or WEBP, up to 2 MB). The AI reads it,
fills in the supplier, country, dates, guest and booking number, and links it
to the booking. Download a **Cityone voucher** with our logo and company details.

### Setup (once)
1. **AI key.** Create an API key at https://console.anthropic.com (billing must
   be enabled). Keep it private.
2. **Deploy the reader.** Supabase dashboard → **Edge Functions** → **Deploy a
   new function**, name it `extract-voucher`, paste the code from
   `supabase/functions/extract-voucher/index.ts`, then deploy.
   Or with the Supabase CLI from the project folder:
   `npx supabase login`, `npx supabase link --project-ref YOUR-PROJECT-REF`,
   `npx supabase functions deploy extract-voucher`.
3. **Store the key as a secret.** Supabase → **Edge Functions → Secrets** (or
   Project Settings → Edge Functions) → add `ANTHROPIC_API_KEY` with the key.
   The key is never in the website.
4. **Company details.** Website Settings → **Contact**: company name, address,
   phone, WhatsApp, email and website. These print on every Cityone voucher.
5. **Permissions.** Users & Roles → permissions table → tick **Vouchers** for
   Operator (Admin and Manager already have it).

If the reader is not set up yet, uploads still save, and the voucher is marked
**Check details** so you can fill the fields by hand.

### Supplier countries
Suppliers have a country dropdown and a country filter. Suppliers added from a
voucher are given the country the voucher shows.

## Hosting the built files

`npm run build` outputs static files to `/dist`. Because the app uses a
hash‑based router (`#/costing`, `#/operations`, …) it works on **any** static
host — cPanel, Netlify, Vercel, S3 — with no special server configuration.
Just upload the contents of `/dist`.

## Cityone Tours sales workflow

1. **Costing & quotations:** Create a costing and choose Inbound Dubai or Outbound (enter the destination country for Outbound). Inbound uses day-wise internal rates; Outbound uses day descriptions and one final package rate. Download the customer quotation PDF. It shows Day and Description, followed by one final package price. It never shows day-wise prices, supplier rates or markup. Send the PDF yourself, then click **Mark quotation sent**.
2. **Customer decision:** Select **Customer accepted** or **Customer declined** on the costing. Accepted quotations appear on the separate **Accepted Quotes** page. The accepted option is stored as a snapshot so subsequent edits do not change the amount that was approved.
3. **Confirmation:** On Accepted Quotes click **Confirm & create invoice**. This creates one customer invoice and daily operations rows. The customer PDF shows Day and Description, followed by one final package price. A separate Internal PDF retains the detailed rate, pax, net, markup and payment breakdown for inbound bookings. Outbound costing and PDFs show only one final package rate, with no day-wise rates. Existing demo invoices remain in the browser but the new workflow never creates invoices before acceptance.
4. **Suppliers:** Add suppliers in Suppliers, including service type and Inbound Dubai/Outbound/Both. Select a supplier for each Daily Operations row. Record supplier payouts in the supplier payment form.
5. **Payment History:** Choose Customer receipts or Supplier payouts, then year, month and package type. Customer receipts come from **Invoices → Record payment**; supplier payouts come from **Suppliers → Record supplier payment**.

**Before sending documents:** Update Website Settings with your real company name, address, phone, bank details, and logo. The bundled project does not include the Cityone logo image; upload it under Website Settings → Branding. Existing browser data is preserved. Records are stored in the shared Supabase database (see "Going live"). WhatsApp reminders are simulated; the driver WhatsApp link in Daily Operations opens a draft for a person to send.
