
create table if not exists public.production_records (
  id                     uuid primary key default gen_random_uuid(),
  brand                  text not null check (brand in ('Sarthak', 'Essar', 'JSW', 'Udan/Vidhan')),
  size                   text not null check (size in ('500', '500D', '550', '550D')),
  status                 text not null default 'consumption_pending'
                           check (status in ('phos_pending', 'consumption_pending', 'completed')),
  shift_date             date,
  shift_start            timestamptz,
  shift_end              timestamptz,

  heat_number            text unique check (heat_number ~ '^S\d{6}/\d{2,}[A-D][12]$'),

  total_consumption_mt   numeric(12, 3),
  avg_phos               numeric(12, 4),

  -- Per-material values, keyed by material (drclo, lumps, pdri, scrap, pigIron, siMn):
  -- { "drclo": { "phos": 0.1, "consumption": 12.5, "yield_pct": 92, "rate": 30000 }, ... }
  materials              jsonb not null default '{}'::jsonb
                           check (jsonb_typeof(materials) = 'object'),

  phos_entered_at        timestamptz,
  yield_rate_entered_at  timestamptz,
  completed_at           timestamptz,         
  created_at             timestamptz not null default clock_timestamp(),

  constraint production_completed_has_heat
    check (status <> 'completed' or heat_number is not null)
);

create unique index if not exists production_heat_seq_per_shift
  on public.production_records (shift_date, ((substring(heat_number from '/(\d+)'))::int))
  where heat_number is not null;

create index if not exists production_records_status_idx on public.production_records (status);
create index if not exists production_records_shift_idx  on public.production_records (shift_date);

create table if not exists public.lab_tests (
  id                   uuid primary key default gen_random_uuid(),
  production_id        uuid not null references public.production_records(id) on delete cascade,
  carbon               numeric(8, 4) not null,
  sulfur               numeric(8, 4) not null,
  magnesium            numeric(8, 4) not null,
  phosphorus           numeric(8, 4) not null,
  status               text not null check (status in ('Pass', 'Fail')),
  need_testing_again   boolean not null default false,
  remarks              text,
  tested_at            timestamptz not null default now()
);

create index if not exists lab_tests_production_idx on public.lab_tests (production_id, tested_at);

create table if not exists public.receiving_records (
  id                 uuid primary key default gen_random_uuid(),
  production_id      uuid not null unique references public.production_records(id) on delete cascade,
  receiving_time     text,
  receiving_qty_mt   numeric(12, 3),
  ledel              text,
  ccm_total_pieces   int  not null,
  bp_mill_to         text not null,
  bp_ccm_to          text not null,
  mill_to_pcs        int  not null,
  remark             text,
  received_at        timestamptz not null default now()
);

create or replace view public.heat_overview with (security_invoker = true) as
select
  p.id,
  p.heat_number,
  p.shift_date,
  p.brand,
  p.size,
  p.status                      as production_status,
  p.total_consumption_mt,
  p.avg_phos,
  lt.status                     as last_lab_status,
  lt.tested_at                  as last_lab_tested_at,
  r.received_at,
  r.receiving_qty_mt
from public.production_records p
left join lateral (
  select status, tested_at from public.lab_tests l
  where l.production_id = p.id order by tested_at desc limit 1
) lt on true
left join public.receiving_records r on r.production_id = p.id;

-- Row Level Security: the app has no login, so the public (anon) key does all CRUD.
-- One policy per operation on every table.
do $$
declare
  t text;
  op text;
begin
  foreach t in array array['production_records', 'lab_tests', 'receiving_records'] loop
    execute format('alter table public.%I enable row level security', t);

    foreach op in array array['select', 'insert', 'update', 'delete'] loop
      execute format('drop policy if exists "anon %s" on public.%I', op, t);
    end loop;

    execute format('create policy "anon select" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "anon insert" on public.%I for insert to anon, authenticated with check (true)', t);
    execute format('create policy "anon update" on public.%I for update to anon, authenticated using (true) with check (true)', t);
    execute format('create policy "anon delete" on public.%I for delete to anon, authenticated using (true)', t);

    -- remove the single catch-all policy from earlier versions of this migration
    execute format('drop policy if exists "open access" on public.%I', t);
  end loop;
end $$;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
grant select on public.heat_overview to anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['production_records', 'lab_tests', 'receiving_records'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
