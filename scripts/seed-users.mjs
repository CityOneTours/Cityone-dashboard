// ------------------------------------------------------------------
// Creates the team logins in Supabase Auth and their profiles in the app.
//
// Run from the project folder (Node 18+):
//   Windows PowerShell:
//     $env:SUPABASE_URL="https://xxxx.supabase.co"
//     $env:SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
//     node scripts/seed-users.mjs
//
// The service role key is SECRET. Never put it in the website code or .env
// files that get deployed. Use it only on your own computer, here.
//
// Safe to run again: existing accounts are updated, not duplicated.
// For people with no email yet (aatika, masood, Developer Sam), fill in
// their email below and run the script again. They are skipped until then.
// ------------------------------------------------------------------
import { createClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL || !KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first (see the comment at the top of this file).');
  process.exit(1);
}

// Password rule from the team list: CT1@ + the person's name in lower case, no spaces.
const pw = (name) => `CT1@${name.toLowerCase().replace(/\s+/g, '')}`;

const TEAM = [
  { name: 'Amin Memon',   email: 'md@cityonetours.ae',       role: 'Admin' },
  { name: 'Vijay',        email: 'vijay@cityonetours.ae',    role: 'Admin' },
  { name: 'Karuna',       email: 'seo@vvtravco.com',         role: 'Admin' },
  { name: 'Niteesh',      email: 'business@cityonetours.ae', role: 'Operator' },
  { name: 'Amin Vohra',   email: 'dubai@cityonetours.ae',    role: 'Admin' },
  { name: 'Apoorva',      email: 'b2b@cityonetours.ae',      role: 'Operator' },
  { name: 'Priya Sunar',  email: 'ops@cityonetours.ae',      role: 'Operator' },
  { name: 'Suhail',       email: 'tax@cityonetours.ae',      role: 'Operator' },
  { name: 'Hameed',       email: 'sales7@cityonetours.ae',   role: 'Operator' },
  { name: 'Divya',        email: 'es@cityonetours.ae',       role: 'Operator' },
  { name: 'Aatika',       email: 'visa@cityonetours.ae',     role: 'Operator' },
  { name: 'Masood',       email: '',                         role: 'Operator' },
  { name: 'Developer Sam', email: 'ui@vvtravco.com',         role: 'Developer' },
  // No email given yet. Fill in the email, then run this script again.
];

const admin = createClient(URL, KEY, { auth: { autoRefreshToken: false, persistSession: false } });
const now = new Date().toISOString();
const pendingIdOf = (name) => `pending_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;

// Find an existing auth user by email (the admin API has no lookup-by-email call).
async function findAuthUserId(email) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

for (const p of TEAM) {
  if (!p.email) {
    console.log(`SKIPPED  ${p.name} — no email yet (fill it in and run again)`);
    continue;
  }

  let id = await findAuthUserId(p.email);
  if (id) {
    const { error } = await admin.auth.admin.updateUserById(id, { password: pw(p.name), user_metadata: { name: p.name } });
    if (error) throw error;
    console.log(`UPDATED  ${p.name} <${p.email}>  password reset to ${pw(p.name)}`);
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: p.email, password: pw(p.name), email_confirm: true, user_metadata: { name: p.name },
    });
    if (error) throw error;
    id = data.user.id;
    console.log(`CREATED  ${p.name} <${p.email}>  password ${pw(p.name)}`);
  }

  // The app profile uses the same id as the login, so the two always match.
  const profile = { id, name: p.name, email: p.email, role: p.role, phone: '', active: true, createdAt: now, updatedAt: now };
  const { error: rowErr } = await admin.from('app_records').upsert(
    { coll: 'users', id, data: profile, updated_at: now },
    { onConflict: 'coll,id' }
  );
  if (rowErr) throw rowErr;

  // Remove the placeholder profile this person had while their email was missing.
  await admin.from('app_records').delete().eq('coll', 'users').eq('id', pendingIdOf(p.name));
}

// Pending people are kept in the app too, so they appear in Users & Roles.
for (const p of TEAM.filter((x) => !x.email)) {
  const id = pendingIdOf(p.name);
  const { error } = await admin.from('app_records').upsert(
    { coll: 'users', id, data: { id, name: p.name, email: '', role: p.role, phone: '', active: false, createdAt: now, updatedAt: now }, updated_at: now },
    { onConflict: 'coll,id' }
  );
  if (error) throw error;
}

console.log('\nDone. Logins: email above, password = CT1@<name in lower case, no spaces>.');
