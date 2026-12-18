-- Page access per user, managed from Settings by a super admin / admin.
-- Assumes public.users already exists (emp_id, username, password, role, position, status).
-- Value is a jsonb array of page keys, e.g. ["dashboard","phos","lab-testing"].
-- Keys: dashboard, phos, yield-rate, consumption, lab-testing, receiving.
alter table public.users
  add column if not exists billet_page_access jsonb not null default '[]'::jsonb;

alter table public.users drop constraint if exists users_billet_page_access_is_array;
alter table public.users
  add constraint users_billet_page_access_is_array check (jsonb_typeof(billet_page_access) = 'array');

-- The app has no Supabase Auth session, so login and Settings use the anon key:
-- read users (login + Settings list) and update users (save page access).
alter table public.users enable row level security;

drop policy if exists "anon select" on public.users;
drop policy if exists "anon update" on public.users;
create policy "anon select" on public.users for select to anon, authenticated using (true);
create policy "anon update" on public.users for update to anon, authenticated using (true) with check (true);

grant select, update on public.users to anon, authenticated;
