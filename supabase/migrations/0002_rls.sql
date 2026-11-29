-- =============================================================================
-- 0002 · Row Level Security
--
-- Rule: a hidden button is never the only control. Every table has RLS on and
-- an explicit policy per operation. Reads use private.is_member(), which also
-- rejects blocked accounts.
-- =============================================================================

alter table public.profiles            enable row level security;
alter table public.staff_status        enable row level security;
alter table public.visitors            enable row level security;
alter table public.resources           enable row level security;
alter table public.bookings            enable row level security;
alter table public.asset_categories    enable row level security;
alter table public.assets              enable row level security;
alter table public.loans               enable row level security;
alter table public.events              enable row level security;
alter table public.event_rsvps         enable row level security;
alter table public.notices             enable row level security;
alter table public.showcase_projects   enable row level security;
alter table public.notifications       enable row level security;
alter table public.audit_log           enable row level security;
alter table public.devices             enable row level security;
alter table public.settings            enable row level security;

-- ------------------------------------------------------------- profiles -----
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (private.is_member());

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles
  for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

drop policy if exists profiles_admin_delete on public.profiles;
create policy profiles_admin_delete on public.profiles
  for delete to authenticated using (private.is_admin());

-- ---------------------------------------------------------- staff status ----
drop policy if exists staff_status_select on public.staff_status;
create policy staff_status_select on public.staff_status
  for select to authenticated using (private.is_member());

drop policy if exists staff_status_upsert_self on public.staff_status;
create policy staff_status_upsert_self on public.staff_status
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists staff_status_update_self on public.staff_status;
create policy staff_status_update_self on public.staff_status
  for update to authenticated
  using (user_id = (select auth.uid()) or private.is_admin())
  with check (user_id = (select auth.uid()) or private.is_admin());

-- -------------------------------------------------------------- visitors ----
drop policy if exists visitors_staff_select on public.visitors;
create policy visitors_staff_select on public.visitors
  for select to authenticated using (private.is_staff());

drop policy if exists visitors_staff_insert on public.visitors;
create policy visitors_staff_insert on public.visitors
  for insert to authenticated with check (private.is_staff());

drop policy if exists visitors_staff_update on public.visitors;
create policy visitors_staff_update on public.visitors
  for update to authenticated
  using (private.is_staff()) with check (private.is_staff());

drop policy if exists visitors_admin_delete on public.visitors;
create policy visitors_admin_delete on public.visitors
  for delete to authenticated using (private.is_admin());

-- ------------------------------------------------------------- resources ----
drop policy if exists resources_select on public.resources;
create policy resources_select on public.resources
  for select to authenticated using (private.is_member());

drop policy if exists resources_admin_write on public.resources;
create policy resources_admin_write on public.resources
  for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

-- -------------------------------------------------------------- bookings ----
drop policy if exists bookings_select on public.bookings;
create policy bookings_select on public.bookings
  for select to authenticated using (private.is_member());

drop policy if exists bookings_insert_self on public.bookings;
create policy bookings_insert_self on public.bookings
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and created_by = (select auth.uid())
    and (status = 'booked' or status = 'pending')
  );

drop policy if exists bookings_insert_staff on public.bookings;
create policy bookings_insert_staff on public.bookings
  for insert to authenticated with check (private.is_staff());

drop policy if exists bookings_update_self_or_staff on public.bookings;
create policy bookings_update_self_or_staff on public.bookings
  for update to authenticated
  using (user_id = (select auth.uid()) or private.is_staff())
  with check (user_id = (select auth.uid()) or private.is_staff());

drop policy if exists bookings_admin_delete on public.bookings;
create policy bookings_admin_delete on public.bookings
  for delete to authenticated using (private.is_admin());

-- ----------------------------------------------------------- asset data -----
drop policy if exists asset_categories_select on public.asset_categories;
create policy asset_categories_select on public.asset_categories
  for select to authenticated using (private.is_member());

drop policy if exists asset_categories_admin on public.asset_categories;
create policy asset_categories_admin on public.asset_categories
  for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

drop policy if exists assets_select on public.assets;
create policy assets_select on public.assets
  for select to authenticated using (private.is_member());

drop policy if exists assets_staff_insert on public.assets;
create policy assets_staff_insert on public.assets
  for insert to authenticated with check (private.is_staff());

drop policy if exists assets_staff_update on public.assets;
create policy assets_staff_update on public.assets
  for update to authenticated
  using (private.is_staff()) with check (private.is_staff());

drop policy if exists assets_admin_delete on public.assets;
create policy assets_admin_delete on public.assets
  for delete to authenticated using (private.is_admin());

drop policy if exists loans_select on public.loans;
create policy loans_select on public.loans
  for select to authenticated using (private.is_member());

drop policy if exists loans_staff_insert on public.loans;
create policy loans_staff_insert on public.loans
  for insert to authenticated with check (private.is_staff());

drop policy if exists loans_staff_update on public.loans;
create policy loans_staff_update on public.loans
  for update to authenticated
  using (private.is_staff()) with check (private.is_staff());

drop policy if exists loans_admin_delete on public.loans;
create policy loans_admin_delete on public.loans
  for delete to authenticated using (private.is_admin());

-- ---------------------------------------------------------------- events ----
drop policy if exists events_select on public.events;
create policy events_select on public.events
  for select to authenticated using (private.is_member());

drop policy if exists events_public_read on public.events;
create policy events_public_read on public.events
  for select to anon using (is_published = true);

drop policy if exists events_staff_write on public.events;
create policy events_staff_write on public.events
  for all to authenticated
  using (private.is_staff()) with check (private.is_staff());

drop policy if exists rsvps_select on public.event_rsvps;
create policy rsvps_select on public.event_rsvps
  for select to authenticated using (private.is_member());

drop policy if exists rsvps_self_insert on public.event_rsvps;
create policy rsvps_self_insert on public.event_rsvps
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists rsvps_self_update on public.event_rsvps;
create policy rsvps_self_update on public.event_rsvps
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists rsvps_self_delete on public.event_rsvps;
create policy rsvps_self_delete on public.event_rsvps
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists notices_select on public.notices;
create policy notices_select on public.notices
  for select to authenticated using (private.is_member());

drop policy if exists notices_staff_write on public.notices;
create policy notices_staff_write on public.notices
  for all to authenticated
  using (private.is_staff()) with check (private.is_staff());

-- -------------------------------------------------------------- showcase ----
drop policy if exists showcase_public_read on public.showcase_projects;
create policy showcase_public_read on public.showcase_projects
  for select to anon, authenticated using (status = 'approved');

drop policy if exists showcase_owner_read on public.showcase_projects;
create policy showcase_owner_read on public.showcase_projects
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists showcase_admin_read on public.showcase_projects;
create policy showcase_admin_read on public.showcase_projects
  for select to authenticated using (private.is_admin());

drop policy if exists showcase_member_insert on public.showcase_projects;
create policy showcase_member_insert on public.showcase_projects
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and status in ('draft', 'pending')
    and private.current_role() in ('student', 'staff', 'admin')
  );

drop policy if exists showcase_owner_update on public.showcase_projects;
create policy showcase_owner_update on public.showcase_projects
  for update to authenticated
  using (owner_id = (select auth.uid()) and status in ('draft', 'pending', 'rejected'))
  with check (owner_id = (select auth.uid()) and status in ('draft', 'pending'));

drop policy if exists showcase_admin_update on public.showcase_projects;
create policy showcase_admin_update on public.showcase_projects
  for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

drop policy if exists showcase_admin_delete on public.showcase_projects;
create policy showcase_admin_delete on public.showcase_projects
  for delete to authenticated using (private.is_admin());

-- --------------------------------------------------------- notifications ----
drop policy if exists notifications_self_select on public.notifications;
create policy notifications_self_select on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists notifications_self_insert on public.notifications;
create policy notifications_self_insert on public.notifications
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists notifications_self_update on public.notifications;
create policy notifications_self_update on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ------------------------------------------------------------- audit log ----
-- Append-only: no client grants at all. Only the security-definer trigger and
-- the service role can write; admins may read.
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

drop policy if exists audit_admin_read on public.audit_log;
create policy audit_admin_read on public.audit_log
  for select to authenticated using (private.is_admin());

-- --------------------------------------------------------------- devices ----
revoke all on public.devices from anon, authenticated;

drop policy if exists devices_admin on public.devices;
create policy devices_admin on public.devices
  for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

-- -------------------------------------------------------------- settings ----
drop policy if exists settings_select on public.settings;
create policy settings_select on public.settings
  for select to authenticated using (private.is_member());

drop policy if exists settings_admin_write on public.settings;
create policy settings_admin_write on public.settings
  for all to authenticated
  using (private.is_admin()) with check (private.is_admin());
