-- PostgREST roles need table privileges in addition to row-level security policies.
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Public showcase/events pages use the anonymous role. RLS still limits rows.
grant select on public.events to anon;
grant select on public.notices to anon;
grant select on public.showcase_projects to anon;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;
