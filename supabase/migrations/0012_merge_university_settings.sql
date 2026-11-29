-- Merge University of Zimbabwe defaults without discarding existing hub settings.
update public.settings
set value = value || '{"institution":"University of Zimbabwe","campus":"Main Campus","country":"Zimbabwe","timezone":"Africa/Harare"}'::jsonb,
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
