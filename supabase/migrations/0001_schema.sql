-- =============================================================================
-- 0001 · One Hub schema
-- University of Zimbabwe · Innovation Hub
--
-- Conventions
--   * public  : API-exposed tables and callable functions
--   * private : security-definer helpers, never exposed through PostgREST
--   * all timestamps are timestamptz; the app renders Africa/Harare (UTC+2)
--   * every mutation is authorised by RLS *and* validated by the database
-- =============================================================================

create extension if not exists btree_gist;
create schema if not exists private;

-- ---------------------------------------------------------------- enums -----
do $$
begin
  create type public.user_role as enum ('admin', 'staff', 'student', 'visitor');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.staff_state as enum ('in_office', 'in_meeting', 'wfh', 'out', 'on_leave');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.resource_kind as enum ('room', 'desk_pool');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.booking_status as enum ('pending', 'booked', 'checked_in', 'completed', 'cancelled', 'no_show');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.asset_status as enum ('available', 'on_loan', 'overdue', 'maintenance', 'retired');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.loan_status as enum ('open', 'returned', 'overdue');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.project_status as enum ('draft', 'pending', 'approved', 'rejected');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.notice_severity as enum ('info', 'warning', 'critical');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.rsvp_status as enum ('going', 'not_going');
exception when duplicate_object then null;
end $$;

-- ------------------------------------------------------------- profiles -----
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null,
  email       text not null,
  role        public.user_role not null default 'student',
  phone       text,
  avatar_url  text,
  is_blocked  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.profiles is
  'One row per auth user. Role lives here, never in client-editable metadata.';

-- --------------------------------------------------------- staff status -----
create table if not exists public.staff_status (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  state       public.staff_state not null default 'in_office',
  free_until  timestamptz,
  busy_until  timestamptz,
  note        text,
  updated_at  timestamptz not null default now()
);

-- -------------------------------------------------------------- visitors ----
create table if not exists public.visitors (
  id             uuid primary key default gen_random_uuid(),
  full_name      text not null,
  phone          text,
  host_user_id   uuid references public.profiles (id) on delete set null,
  purpose        text not null,
  time_in        timestamptz not null default now(),
  time_out       timestamptz,
  checked_in_by  uuid references public.profiles (id) on delete set null,
  notified_at    timestamptz,
  badge_code     text unique,
  created_at     timestamptz not null default now(),
  constraint visitor_name_not_blank check (length(btrim(full_name)) between 2 and 120)
);

create index if not exists visitors_open_idx
  on public.visitors (time_in desc) where time_out is null;

-- ------------------------------------------------------------- resources ----
create table if not exists public.resources (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null unique,
  slug               text not null unique,
  kind               public.resource_kind not null default 'room',
  capacity           int not null default 1 check (capacity > 0),
  location           text,
  amenities          text[] not null default '{}',
  requires_approval  boolean not null default false,
  is_active          boolean not null default true,
  sort_order         int not null default 0,
  created_at         timestamptz not null default now()
);

-- -------------------------------------------------------------- bookings ----
create table if not exists public.bookings (
  id             uuid primary key default gen_random_uuid(),
  resource_id    uuid not null references public.resources (id) on delete restrict,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  starts_at      timestamptz not null,
  ends_at        timestamptz not null,
  purpose        text not null,
  status         public.booking_status not null default 'booked',
  checked_in_at  timestamptz,
  cancelled_at   timestamptz,
  cancel_reason  text,
  series_id      uuid,
  created_by     uuid not null references public.profiles (id) on delete cascade,
  created_at     timestamptz not null default now(),
  constraint booking_time_order check (ends_at > starts_at),
  constraint booking_max_duration check (ends_at - starts_at <= interval '4 hours'),
  constraint booking_purpose_length check (length(btrim(purpose)) between 3 and 300)
);

-- The single source of truth for "no double-booking".
-- '[)' makes back-to-back bookings legal; any true overlap raises SQLSTATE 23P01.
alter table public.bookings
  drop constraint if exists bookings_no_overlap;

alter table public.bookings
  add constraint bookings_no_overlap
  exclude using gist (
    resource_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('booked', 'checked_in', 'pending'));

create index if not exists bookings_resource_window_idx
  on public.bookings (resource_id, starts_at, ends_at);
create index if not exists bookings_user_idx
  on public.bookings (user_id, starts_at desc);
create index if not exists bookings_day_idx
  on public.bookings (starts_at) where status in ('booked', 'checked_in', 'pending');

-- ---------------------------------------------------------------- assets ----
create table if not exists public.asset_categories (
  id    uuid primary key default gen_random_uuid(),
  name  text not null unique
);

create table if not exists public.assets (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,
  name            text not null,
  category_id     uuid references public.asset_categories (id) on delete set null,
  photo_url       text,
  serial_no       text,
  status          public.asset_status not null default 'available',
  condition_note  text,
  created_at      timestamptz not null default now(),
  constraint asset_code_format check (code ~ '^IH-AST-[0-9]{4,}$')
);

create table if not exists public.loans (
  id                uuid primary key default gen_random_uuid(),
  asset_id          uuid not null references public.assets (id) on delete restrict,
  borrower_user_id  uuid not null references public.profiles (id) on delete restrict,
  issued_by         uuid not null references public.profiles (id) on delete restrict,
  received_by       uuid references public.profiles (id) on delete set null,
  due_at            timestamptz not null,
  time_out          timestamptz not null default now(),
  time_in           timestamptz,
  condition_out     text,
  condition_in      text,
  damage_note       text,
  status            public.loan_status not null default 'open',
  created_at        timestamptz not null default now()
);

-- An asset can only ever have one open loan.
create unique index if not exists loans_one_open_per_asset
  on public.loans (asset_id) where (status in ('open', 'overdue'));

create index if not exists loans_borrower_idx on public.loans (borrower_user_id, time_out desc);

-- ---------------------------------------------------------------- events ----
create table if not exists public.events (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  description   text,
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  venue         text,
  poster_url    text,
  category      text,
  is_published  boolean not null default true,
  created_by    uuid not null references public.profiles (id) on delete cascade,
  created_at    timestamptz not null default now(),
  constraint event_time_order check (ends_at > starts_at)
);

create index if not exists events_starts_idx on public.events (starts_at);

create table if not exists public.event_rsvps (
  event_id    uuid not null references public.events (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  status      public.rsvp_status not null default 'going',
  created_at  timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table if not exists public.notices (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  body        text,
  severity    public.notice_severity not null default 'info',
  starts_at   timestamptz not null default now(),
  expires_at  timestamptz,
  is_active   boolean not null default true,
  created_by  uuid not null references public.profiles (id) on delete cascade
);

create index if not exists notices_active_idx
  on public.notices (starts_at desc) where is_active;

-- -------------------------------------------------------------- showcase ----
create table if not exists public.showcase_projects (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  team_name         text not null,
  summary           text not null,
  description       text,
  problem_solved    text,
  year              int not null default extract(year from now())::int,
  category          text not null default 'App',
  media_url         text,
  links             jsonb not null default '{}'::jsonb,
  owner_id          uuid not null references public.profiles (id) on delete cascade,
  status            public.project_status not null default 'draft',
  reviewed_by       uuid references public.profiles (id) on delete set null,
  reviewed_at       timestamptz,
  rejection_reason  text,
  featured          boolean not null default false,
  created_at        timestamptz not null default now(),
  constraint showcase_summary_length check (length(btrim(summary)) between 20 and 600)
);

create index if not exists showcase_status_idx
  on public.showcase_projects (status, created_at desc);

-- --------------------------------------------------------- notifications ----
create table if not exists public.notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null,
  title       text not null,
  body        text,
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists notifications_unread_idx
  on public.notifications (user_id, created_at desc) where read_at is null;

-- ------------------------------------------------------------- audit log ----
create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references public.profiles (id) on delete set null,
  action      text not null,
  entity      text not null,
  entity_id   text,
  before      jsonb,
  after       jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists audit_entity_idx on public.audit_log (entity, entity_id);
create index if not exists audit_created_idx on public.audit_log (created_at desc);

-- ---------------------------------------------------------------- devices ----
create table if not exists public.devices (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  token_hash    text not null,
  scope         text not null default 'tv',
  last_seen_at  timestamptz,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

-- --------------------------------------------------------------- settings ----
create table if not exists public.settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

insert into public.settings (key, value)
values
  ('booking', '{"max_hours": 4, "grace_minutes": 15, "max_per_resource_per_day": 2, "open_hour": 7, "close_hour": 20}'::jsonb),
  ('hub', '{"name": "Innovation Hub", "org": "University of Zimbabwe", "timezone": "Africa/Harare"}'::jsonb)
on conflict (key) do nothing;

-- =============================================================================
-- Helper functions (private schema, security definer, no search_path leaks)
-- =============================================================================

create or replace function private.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid()) and p.is_blocked = false;
$$;

create or replace function private.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_blocked = false
  );
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_role() in ('staff', 'admin'), false);
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_role() = 'admin', false);
$$;

revoke execute on function private.current_role() from public;
revoke execute on function private.is_member() from public;
revoke execute on function private.is_staff() from public;
revoke execute on function private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.current_role() to authenticated;
grant execute on function private.is_member() to authenticated;
grant execute on function private.is_staff() to authenticated;
grant execute on function private.is_admin() to authenticated;

-- ---------------------------------------------------------- updated_at -----
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ------------------------------------------------------- new auth user ------
-- Metadata is client-controlled, so it is never trusted for privilege: every
-- new account starts as a student. An admin who needs a different role writes
-- it from the service-role context immediately afterwards (see
-- app/(hub)/admin/actions.ts). This means a self-signup, even with a forged
-- `role: admin` in user_metadata, cannot escalate.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(new.email, '@', 1)
  );

  insert into public.profiles (id, full_name, email, role, phone)
  values (
    new.id,
    v_name,
    new.email,
    'student'::public.user_role,
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -------------------------------------------------------- privilege guard ---
-- A user may edit their own name/phone/avatar, but never their own role or
-- blocked flag. Admins may change both.
create or replace function private.guard_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claims_role text := nullif(current_setting('request.jwt.claim.role', true), '');
begin
  -- Service-role requests (admin account creation, seed script) go through
  -- PostgREST with a service_role claim and have no auth.uid(). They are
  -- trusted, because only the server holds that key.
  if v_claims_role is null then
    begin
      v_claims_role := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role';
    exception when others then
      v_claims_role := null;
    end;
  end if;

  if v_claims_role = 'service_role' then
    return new;
  end if;

  if private.is_admin() then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Only an admin can change a role' using errcode = '42501';
  end if;

  if new.is_blocked is distinct from old.is_blocked then
    raise exception 'Only an admin can change access' using errcode = '42501';
  end if;

  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard
  before update on public.profiles
  for each row execute function private.guard_profile_fields();

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists staff_status_updated_at on public.staff_status;
create trigger staff_status_updated_at
  before update on public.staff_status
  for each row execute function private.set_updated_at();

-- ------------------------------------------------------------- audit log ----
create or replace function private.write_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_entity_id text;
begin
  if tg_op = 'INSERT' then
    v_entity_id := to_jsonb(new) ->> 'id';
    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (v_actor, 'create', tg_table_name, v_entity_id, null, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    v_entity_id := to_jsonb(new) ->> 'id';
    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (v_actor, 'update', tg_table_name, v_entity_id, to_jsonb(old), to_jsonb(new));
    return new;
  else
    v_entity_id := to_jsonb(old) ->> 'id';
    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (v_actor, 'delete', tg_table_name, v_entity_id, to_jsonb(old), null);
    return old;
  end if;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'bookings', 'loans', 'assets', 'visitors', 'events', 'notices',
    'showcase_projects', 'resources'
  ]
  loop
    execute format('drop trigger if exists %I_audit on public.%I', t, t);
    execute format(
      'create trigger %I_audit after insert or update or delete on public.%I
         for each row execute function private.write_audit()', t, t
    );
  end loop;
end $$;

-- --------------------------------------------------- asset status mirror ----
-- assets.status always reflects the open loan, never the client's opinion.
create or replace function private.sync_asset_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.assets set status = 'on_loan' where id = new.asset_id;
    return new;
  end if;

  if new.status = 'returned' then
    update public.assets
       set status = case
         when new.damage_note is not null and length(btrim(new.damage_note)) > 0 then 'maintenance'
         else 'available'
       end
     where id = new.asset_id;
  elsif new.status in ('open', 'overdue') then
    update public.assets set status = 'on_loan' where id = new.asset_id;
  end if;

  return new;
end $$;

drop trigger if exists loans_sync_asset on public.loans;
create trigger loans_sync_asset
  after insert or update of status on public.loans
  for each row execute function private.sync_asset_status();
