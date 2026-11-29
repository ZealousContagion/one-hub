-- Awaiting-approval bookings cannot be checked in until a staff member approves them.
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

  if v_booking.status <> 'booked' then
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
