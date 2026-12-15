-- Housekeeping fines share public.safety_fines with the Health & Safety fines.
-- fine_type = 'housekeeping' marks the rows created from the Checklist "Housekeeping Fine" page.
alter table public.safety_fines add column if not exists fine_type text;
alter table public.safety_fines add column if not exists area text;

create index if not exists safety_fines_fine_type_idx on public.safety_fines (fine_type);
