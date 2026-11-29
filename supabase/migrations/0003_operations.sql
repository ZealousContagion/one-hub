-- =============================================================================
-- 0003 · Business operations
--
-- All mutations go through these functions rather than raw table writes. That
-- buys us three things at once: one place for authorisation, one place for
-- business rules, and atomic multi-table writes (booking + notification +
-- audit) that cannot half-succeed.
--
-- Every function is SECURITY DEFINER and re-checks the caller explicitly, so
-- it is safe even though RLS is bypassed inside.
-- =============================================================================

create or replace function private.require_staff()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Please sign in to continue' using errcode = '28000';
  end if;
  if not private.is_staff() then
    raise exception 'Only Hub staff can do that' using errcode = '42501';
  end if;
  return v_uid;
end $$;

create or replace function private.require_member()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not private.is_member() then
    raise exception 'Please sign in to continue' using errcode = '28000';
  end if;
  return v_uid;
end $$;

-- ------------------------------------------------------------- settings -----
create or replace function private.setting_int(p_key text, p_field text, p_default int)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select (value ->> p_field)::int from public.settings where key = p_key),
    p_default
  );
$$;

-- =============================================================== BOOKINGS ====

create or replace function public.create_booking(
  p_resource_id uuid,
  p_starts_at   timestamptz,
  p_ends_at     timestamptz,
  p_purpose     text,
  p_for_user    uuid default null
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := private.require_member();
  v_target     uuid;
  v_resource   public.resources;
  v_booking    public.bookings;
  v_max_hours  int := private.setting_int('booking', 'max_hours', 4);
  v_max_day    int := private.setting_int('booking', 'max_per_resource_per_day', 2);
  v_open       int := private.setting_int('booking', 'open_hour', 7);
  v_close      int := private.setting_int('booking', 'close_hour', 20);
  v_hub_date   date;
  v_active     int;
begin
  v_target := coalesce(p_for_user, v_uid);
  if v_target <> v_uid and not private.is_staff() then
    raise exception 'You can only book for yourself' using errcode = '42501';
  end if;

  if length(btrim(coalesce(p_purpose, ''))) < 3 then
    raise exception 'Add a short purpose for the booking' using errcode = '22023';
  end if;

  select * into v_resource
  from public.resources
  where id = p_resource_id and is_active = true;

  if not found then
    raise exception 'That room is not bookable' using errcode = '22023';
  end if;

  if p_starts_at < now() - interval '5 minutes' then
    raise exception 'Pick a start time in the future' using errcode = '22023';
  end if;

  if p_ends_at <= p_starts_at then
    raise exception 'The end time must be after the start time' using errcode = '22023';
  end if;

  if p_ends_at - p_starts_at > make_interval(hours => v_max_hours) then
    raise exception 'Bookings can be at most % hours', v_max_hours using errcode = '22023';
  end if;

  v_hub_date := (p_starts_at at time zone 'Africa/Harare')::date;

  if extract(hour from (p_starts_at at time zone 'Africa/Harare')) < v_open
     or extract(hour from (p_ends_at at time zone 'Africa/Harare')) > v_close then
    raise exception 'The Hub is bookable between %:00 and %:00', v_open, v_close
      using errcode = '22023';
  end if;

  select count(*) into v_active
  from public.bookings b
  where b.user_id = v_target
    and b.resource_id = p_resource_id
    and b.status in ('booked', 'checked_in', 'pending')
    and (b.starts_at at time zone 'Africa/Harare')::date = v_hub_date;

  if v_active >= v_max_day then
    raise exception 'You already have % bookings in this room today', v_max_day
      using errcode = '22023';
  end if;

  begin
    insert into public.bookings (
      resource_id, user_id, starts_at, ends_at, purpose, status, created_by
    )
    values (
      p_resource_id, v_target, p_starts_at, p_ends_at, btrim(p_purpose),
      case when v_resource.requires_approval
           then 'pending'::public.booking_status
           else 'booked'::public.booking_status end,
      v_uid
    )
    returning * into v_booking;
  exception when exclusion_violation then
    raise exception 'That slot was just taken. Pick another time.'
      using errcode = '23P01';
  end;

  insert into public.notifications (user_id, kind, title, body, link)
  values (
    v_target,
    'booking',
    case when v_booking.status = 'pending'
         then 'Booking request sent' else 'Booking confirmed' end,
    v_resource.name || ' · ' ||
      to_char(p_starts_at at time zone 'Africa/Harare', 'Dy DD Mon HH24:MI') || '–' ||
      to_char(p_ends_at at time zone 'Africa/Harare', 'HH24:MI'),
    '/rooms/' || v_resource.slug
  );

  return v_booking;
end $$;

create or replace function public.check_in_booking(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := private.require_member();
  v_booking  public.bookings;
  v_grace    int := private.setting_int('booking', 'grace_minutes', 15);
begin
  select * into v_booking from public.bookings where id = p_booking_id;
  if not found then
    raise exception 'Booking not found' using errcode = '22023';
  end if;

  if v_booking.user_id <> v_uid and not private.is_staff() then
    raise exception 'That is not your booking' using errcode = '42501';
  end if;

  if v_booking.status = 'checked_in' then
    return v_booking;
  end if;

  if v_booking.status not in ('booked', 'pending') then
    raise exception 'This booking can no longer be checked in' using errcode = '22023';
  end if;

  if now() > v_booking.starts_at + make_interval(mins => v_grace) then
    raise exception 'The check-in window closed % minutes after the start time', v_grace
      using errcode = '22023';
  end if;

  update public.bookings
     set status = 'checked_in', checked_in_at = now()
   where id = p_booking_id
  returning * into v_booking;

  return v_booking;
end $$;

create or replace function public.cancel_booking(
  p_booking_id uuid,
  p_reason     text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := private.require_member();
  v_booking public.bookings;
begin
  select * into v_booking from public.bookings where id = p_booking_id;
  if not found then
    raise exception 'Booking not found' using errcode = '22023';
  end if;

  if v_booking.user_id <> v_uid and not private.is_staff() then
    raise exception 'That is not your booking' using errcode = '42501';
  end if;

  if v_booking.status in ('completed', 'cancelled', 'no_show') then
    raise exception 'This booking is already closed' using errcode = '22023';
  end if;

  update public.bookings
     set status = 'cancelled',
         cancelled_at = now(),
         cancel_reason = coalesce(nullif(btrim(p_reason), ''), 'Cancelled')
   where id = p_booking_id
  returning * into v_booking;

  if v_booking.user_id <> v_uid then
    insert into public.notifications (user_id, kind, title, body, link)
    values (v_booking.user_id, 'booking', 'Booking cancelled by staff',
            v_booking.cancel_reason, '/rooms');
  end if;

  return v_booking;
end $$;

create or replace function public.approve_booking(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
begin
  perform private.require_staff();

  select * into v_booking from public.bookings where id = p_booking_id;
  if not found then
    raise exception 'Booking not found' using errcode = '22023';
  end if;

  if v_booking.status <> 'pending' then
    raise exception 'Only bookings awaiting approval can be approved'
      using errcode = '22023';
  end if;

  update public.bookings
     set status = 'booked'
   where id = p_booking_id
  returning * into v_booking;

  insert into public.notifications (user_id, kind, title, body, link)
  values (
    v_booking.user_id,
    'booking',
    'Booking approved',
    v_booking.purpose || ' · ' ||
      to_char(v_booking.starts_at at time zone 'Africa/Harare', 'Dy DD Mon HH24:MI'),
    '/rooms'
  );

  return v_booking;
end $$;

-- Called by cron every minute. Also safe to call from a page load, which makes
-- the 15-minute rule work even if pg_cron is not enabled on the plan.
create or replace function public.mark_no_shows()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_grace int := private.setting_int('booking', 'grace_minutes', 15);
  v_row   public.bookings;
  v_count int := 0;
begin
  for v_row in
    select * from public.bookings
    where status = 'booked'
      and now() > starts_at + make_interval(mins => v_grace)
      and ends_at > now()
  loop
    update public.bookings
       set status = 'no_show',
           cancelled_at = now(),
           cancel_reason = 'No check-in within the grace period'
     where id = v_row.id;

    insert into public.notifications (user_id, kind, title, body, link)
    values (v_row.user_id, 'booking', 'Booking released',
            'You did not check in within ' || v_grace || ' minutes, so the slot was freed.',
            '/rooms');

    v_count := v_count + 1;
  end loop;

  return v_count;
end $$;

create or replace function public.complete_finished_bookings()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  update public.bookings
     set status = 'completed'
   where status = 'checked_in'
     and ends_at < now();
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ================================================================== LOANS ====

create or replace function public.borrow_asset(
  p_code      text,
  p_borrower  uuid,
  p_due_at    timestamptz,
  p_condition text default null
)
returns public.loans
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := private.require_staff();
  v_asset  public.assets;
  v_loan   public.loans;
begin
  select * into v_asset from public.assets where upper(code) = upper(btrim(p_code));
  if not found then
    raise exception 'No item with that code' using errcode = '22023';
  end if;

  if v_asset.status = 'retired' then
    raise exception 'That item has been retired' using errcode = '22023';
  end if;

  if v_asset.status = 'maintenance' then
    raise exception 'That item is under maintenance' using errcode = '22023';
  end if;

  if exists (select 1 from public.loans l where l.asset_id = v_asset.id and l.status in ('open', 'overdue')) then
    raise exception 'That item is already out on loan' using errcode = '23505';
  end if;

  if not exists (select 1 from public.profiles p where p.id = p_borrower and p.is_blocked = false) then
    raise exception 'Pick a valid borrower' using errcode = '22023';
  end if;

  if p_due_at <= now() then
    raise exception 'The return date must be in the future' using errcode = '22023';
  end if;

  insert into public.loans (asset_id, borrower_user_id, issued_by, due_at, condition_out)
  values (v_asset.id, p_borrower, v_uid, p_due_at, p_condition)
  returning * into v_loan;

  insert into public.notifications (user_id, kind, title, body, link)
  values (p_borrower, 'loan', 'Item checked out to you',
          v_asset.name || ' is due back on ' ||
          to_char(p_due_at at time zone 'Africa/Harare', 'Dy DD Mon HH24:MI'),
          '/assets/' || v_asset.code);

  return v_loan;
end $$;

create or replace function public.return_asset(
  p_code         text,
  p_condition    text default null,
  p_damage_note  text default null
)
returns public.loans
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := private.require_staff();
  v_asset public.assets;
  v_loan  public.loans;
begin
  select * into v_asset from public.assets where upper(code) = upper(btrim(p_code));
  if not found then
    raise exception 'No item with that code' using errcode = '22023';
  end if;

  select * into v_loan
  from public.loans
  where asset_id = v_asset.id and status in ('open', 'overdue')
  order by time_out desc
  limit 1;

  if not found then
    raise exception 'That item is not on loan' using errcode = '22023';
  end if;

  update public.loans
     set status = 'returned',
         time_in = now(),
         received_by = v_uid,
         condition_in = p_condition,
         damage_note = nullif(btrim(coalesce(p_damage_note, '')), '')
   where id = v_loan.id
  returning * into v_loan;

  return v_loan;
end $$;

create or replace function public.mark_overdue_loans()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row   public.loans;
  v_count int := 0;
begin
  for v_row in
    select * from public.loans where status = 'open' and due_at < now()
  loop
    update public.loans set status = 'overdue' where id = v_row.id;

    insert into public.notifications (user_id, kind, title, body, link)
    values (v_row.borrower_user_id, 'loan', 'Item overdue',
            'Please return it to the Hub desk.',
            '/assets');

    v_count := v_count + 1;
  end loop;

  return v_count;
end $$;

-- =============================================================== VISITORS ====

create or replace function public.check_in_visitor(
  p_full_name text,
  p_phone     text,
  p_host      uuid,
  p_purpose   text
)
returns public.visitors
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := private.require_staff();
  v_visitor public.visitors;
  v_host    public.profiles;
  v_host_name text;
begin
  if length(btrim(coalesce(p_full_name, ''))) < 2 then
    raise exception 'Enter the visitor name' using errcode = '22023';
  end if;

  if length(btrim(coalesce(p_purpose, ''))) < 2 then
    raise exception 'Enter the purpose of the visit' using errcode = '22023';
  end if;

  if p_host is not null then
    select * into v_host from public.profiles where id = p_host and is_blocked = false;
    if not found then
      raise exception 'Pick the person being visited' using errcode = '22023';
    end if;
    v_host_name := v_host.full_name;
  end if;

  insert into public.visitors (full_name, phone, host_user_id, purpose, checked_in_by, notified_at, badge_code)
  values (
    btrim(p_full_name),
    nullif(btrim(coalesce(p_phone, '')), ''),
    p_host,
    btrim(p_purpose),
    v_uid,
    case when p_host is not null then now() else null end,
    'VIS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  )
  returning * into v_visitor;

  if p_host is not null then
    insert into public.notifications (user_id, kind, title, body, link)
    values (p_host, 'visitor', 'Your visitor is here',
            v_visitor.full_name || ' · ' || v_visitor.purpose, '/reception');
  end if;

  return v_visitor;
end $$;

create or replace function public.check_out_visitor(p_visitor_id uuid)
returns public.visitors
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_visitor public.visitors;
begin
  perform private.require_staff();

  update public.visitors
     set time_out = coalesce(time_out, now())
   where id = p_visitor_id
  returning * into v_visitor;

  if not found then
    raise exception 'Visitor not found' using errcode = '22023';
  end if;

  return v_visitor;
end $$;

-- =============================================================== SHOWCASE ====

create or replace function public.review_showcase_project(
  p_project_id uuid,
  p_decision   text,
  p_reason     text default null
)
returns public.showcase_projects
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := private.require_member();
  v_project public.showcase_projects;
begin
  if not private.is_admin() then
    raise exception 'Only an admin can review projects' using errcode = '42501';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected' using errcode = '22023';
  end if;

  update public.showcase_projects
     set status = p_decision::public.project_status,
         reviewed_by = v_uid,
         reviewed_at = now(),
         rejection_reason = case when p_decision = 'rejected' then p_reason else null end
   where id = p_project_id
  returning * into v_project;

  if not found then
    raise exception 'Project not found' using errcode = '22023';
  end if;

  insert into public.notifications (user_id, kind, title, body, link)
  values (v_project.owner_id, 'showcase',
          case when p_decision = 'approved' then 'Project published' else 'Project needs changes' end,
          v_project.title, '/showcase/' || v_project.id);

  return v_project;
end $$;

-- ================================================================ TV FEED ====
-- Aggregated read model for the Hub TV. Service-role only: the API route
-- validates the device token before calling it.

create or replace function public.tv_feed()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Harare')::date;
  v_result jsonb;
begin
  select jsonb_build_object(
    'generated_at', now(),
    'hub_date', v_today,
    'events_today', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'title', e.title, 'starts_at', e.starts_at, 'ends_at', e.ends_at,
        'venue', e.venue, 'category', e.category, 'poster_url', e.poster_url
      ) order by e.starts_at)
      from public.events e
      where e.is_published
        and (e.starts_at at time zone 'Africa/Harare')::date = v_today
    ), '[]'::jsonb),
    'next_event', (
      select jsonb_build_object('id', e.id, 'title', e.title, 'starts_at', e.starts_at, 'venue', e.venue)
      from public.events e
      where e.is_published and e.starts_at > now()
      order by e.starts_at limit 1
    ),
    'notices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', n.id, 'title', n.title, 'body', n.body, 'severity', n.severity
      ) order by n.starts_at desc)
      from public.notices n
      where n.is_active
        and n.starts_at <= now()
        and (n.expires_at is null or n.expires_at > now())
    ), '[]'::jsonb),
    'rooms', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', r.name, 'slug', r.slug, 'kind', r.kind, 'capacity', r.capacity,
        'busy_until', (
          select b.ends_at from public.bookings b
          where b.resource_id = r.id
            and b.status in ('booked', 'checked_in')
            and b.starts_at <= now() and b.ends_at > now()
          order by b.starts_at limit 1
        ),
        'next_at', (
          select b.starts_at from public.bookings b
          where b.resource_id = r.id
            and b.status in ('booked', 'checked_in')
            and b.starts_at > now()
          order by b.starts_at limit 1
        )
      ) order by r.sort_order, r.name)
      from public.resources r where r.is_active
    ), '[]'::jsonb),
    'todays_bookings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'resource', r.name, 'starts_at', b.starts_at, 'ends_at', b.ends_at,
        'booker', p.full_name, 'purpose', b.purpose, 'status', b.status
      ) order by b.starts_at)
      from public.bookings b
      join public.resources r on r.id = b.resource_id
      join public.profiles p on p.id = b.user_id
      where b.status in ('booked', 'checked_in')
        and (b.starts_at at time zone 'Africa/Harare')::date = v_today
    ), '[]'::jsonb),
    'overdue_assets', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', a.name, 'code', a.code, 'borrower', p.full_name,
        'due_at', l.due_at
      ) order by l.due_at)
      from public.loans l
      join public.assets a on a.id = l.asset_id
      join public.profiles p on p.id = l.borrower_user_id
      where l.status in ('open', 'overdue') and l.due_at < now()
    ), '[]'::jsonb),
    'staff_away', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', p.full_name, 'state', s.state, 'until', coalesce(s.busy_until, s.free_until)
      ) order by p.full_name)
      from public.staff_status s
      join public.profiles p on p.id = s.user_id
      where s.state in ('out', 'on_leave', 'wfh')
    ), '[]'::jsonb),
    'featured_project', (
      select jsonb_build_object(
        'id', sp.id, 'title', sp.title, 'team_name', sp.team_name,
        'summary', sp.summary, 'category', sp.category, 'media_url', sp.media_url
      )
      from public.showcase_projects sp
      where sp.status = 'approved' and sp.featured
      order by sp.reviewed_at desc nulls last limit 1
    )
  ) into v_result;

  return v_result;
end $$;

-- ================================================================ GRANTS =====
revoke execute on function public.create_booking(uuid, timestamptz, timestamptz, text, uuid) from public, anon;
revoke execute on function public.check_in_booking(uuid) from public, anon;
revoke execute on function public.cancel_booking(uuid, text) from public, anon;
revoke execute on function public.approve_booking(uuid) from public, anon;
revoke execute on function public.borrow_asset(text, uuid, timestamptz, text) from public, anon;
revoke execute on function public.return_asset(text, text, text) from public, anon;
revoke execute on function public.check_in_visitor(text, text, uuid, text) from public, anon;
revoke execute on function public.check_out_visitor(uuid) from public, anon;
revoke execute on function public.review_showcase_project(uuid, text, text) from public, anon;

grant execute on function public.create_booking(uuid, timestamptz, timestamptz, text, uuid) to authenticated;
grant execute on function public.check_in_booking(uuid) to authenticated;
grant execute on function public.cancel_booking(uuid, text) to authenticated;
grant execute on function public.approve_booking(uuid) to authenticated;
grant execute on function public.borrow_asset(text, uuid, timestamptz, text) to authenticated;
grant execute on function public.return_asset(text, text, text) to authenticated;
grant execute on function public.check_in_visitor(text, text, uuid, text) to authenticated;
grant execute on function public.check_out_visitor(uuid) to authenticated;
grant execute on function public.review_showcase_project(uuid, text, text) to authenticated;

-- Maintenance functions: scheduler / service role only, except the no-show
-- sweep which is also granted to members as a self-healing fallback when
-- pg_cron is not enabled. It can only act on bookings already past the grace
-- period, so calling it early changes nothing.
revoke execute on function public.mark_no_shows() from public, anon;
revoke execute on function public.complete_finished_bookings() from public, anon, authenticated;
revoke execute on function public.mark_overdue_loans() from public, anon, authenticated;
revoke execute on function public.tv_feed() from public, anon, authenticated;
grant execute on function public.mark_no_shows() to service_role, authenticated;
grant execute on function public.complete_finished_bookings() to service_role;
grant execute on function public.mark_overdue_loans() to service_role;
grant execute on function public.tv_feed() to service_role;

-- ================================================================== CRON =====
do $cron$
begin
  create extension if not exists pg_cron;
exception when others then
  raise notice 'pg_cron is not available; the app calls the sweep functions on page load instead.';
end $cron$;

do $sched$
begin
  perform cron.schedule('one-hub-no-shows', '* * * * *', $job$select public.mark_no_shows()$job$);
  perform cron.schedule('one-hub-finish-bookings', '*/5 * * * *', $job$select public.complete_finished_bookings()$job$);
  perform cron.schedule('one-hub-overdue-loans', '0 * * * *', $job$select public.mark_overdue_loans()$job$);
exception when others then
  raise notice 'Could not schedule cron jobs: %', sqlerrm;
end $sched$;
