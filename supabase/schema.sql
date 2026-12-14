-- ============================================================
-- Cityone Tours dashboard — database schema (Supabase / Postgres)
-- Run this ONCE in: Supabase dashboard -> SQL Editor -> New query -> Run
-- Safe to re-run.
-- ============================================================

-- 1. Every list in the app (enquiries, costings, confirmed, operations,
--    invoices, tasks, users, destinations, ...) is stored as one row here.
--    coll = collection name, id = record id, data = the record as JSON.
create table if not exists public.app_records (
  coll        text        not null,
  id          text        not null,
  data        jsonb       not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  primary key (coll, id)
);

-- 2. Single values: settings, permissions, etc.
create table if not exists public.app_kv (
  key         text        primary key,
  value       jsonb       not null,
  updated_at  timestamptz not null default now()
);

-- 3. Running numbers for operation / invoice / bill numbers.
create table if not exists public.app_counters (
  kind  text   primary key,
  n     bigint not null
);

-- 4. Only signed-in staff can read or write. Public visitors get nothing.
alter table public.app_records  enable row level security;
alter table public.app_kv       enable row level security;
alter table public.app_counters enable row level security;

drop policy if exists "staff all records"  on public.app_records;
drop policy if exists "staff all kv"       on public.app_kv;
drop policy if exists "staff all counters" on public.app_counters;

create policy "staff all records"  on public.app_records  for all to authenticated using (true) with check (true);
create policy "staff all kv"       on public.app_kv       for all to authenticated using (true) with check (true);
create policy "staff all counters" on public.app_counters for all to authenticated using (true) with check (true);

-- Table permissions. New Supabase projects do not grant these automatically.
grant select, insert, update, delete on public.app_records, public.app_kv, public.app_counters to authenticated;
grant all on public.app_records, public.app_kv, public.app_counters to service_role;

-- 5. Atomic numbering: two people creating an operation at the same second
--    can never get the same number.
create or replace function public.next_number(kind_in text, start_at bigint default 1000)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v bigint;
begin
  insert into app_counters (kind, n) values (kind_in, start_at + 1)
  on conflict (kind) do update set n = app_counters.n + 1
  returning n into v;
  return v;
end;
$$;

grant execute on function public.next_number(text, bigint) to authenticated;

-- Starting numbers (the next number issued will be one higher).
insert into public.app_counters (kind, n) values ('op', 1002), ('inv', 2003), ('bill', 3003)
on conflict (kind) do nothing;

-- 6. Real-time: send every insert / update / delete to all open dashboards.
alter table public.app_records replica identity full;
alter table public.app_kv      replica identity full;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'app_records') then
    alter publication supabase_realtime add table public.app_records;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'app_kv') then
    alter publication supabase_realtime add table public.app_kv;
  end if;
end $$;
