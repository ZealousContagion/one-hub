-- University-specific information for the One Hub platform.
-- Existing rows remain valid; new fields are optional to preserve compatibility.

alter table public.profiles
  add column if not exists department text,
  add column if not exists student_number text,
  add column if not exists staff_number text,
  add column if not exists academic_year int;

alter table public.events
  add column if not exists department text,
  add column if not exists audience text,
  add column if not exists is_academic boolean not null default true;

alter table public.assets
  add column if not exists department text,
  add column if not exists inventory_location text,
  add column if not exists funding_source text;

alter table public.showcase_projects
  add column if not exists department text,
  add column if not exists supervisor_name text,
  add column if not exists academic_track text;

update public.settings
set value = value || '{"name":"Innovation Hub","org":"University of Zimbabwe","timezone":"Africa/Harare","institution":"University of Zimbabwe","campus":"Main Campus","country":"Zimbabwe"}'::jsonb,
    updated_at = now()
where key = 'hub';

insert into public.settings (key, value)
values (
  'university',
  '{"name":"University of Zimbabwe","institution_type":"Public university","country":"Zimbabwe","timezone":"Africa/Harare"}'::jsonb
)
on conflict (key) do update
set value = public.settings.value || excluded.value,
    updated_at = now();
