# Booking rules

The Hub has four bookable spaces seeded by default: Meeting Room 1, the Podcast
Room, the Maker Lab, and a Hot Desks pool. Admins can add more from
**Admin → Spaces**.

## The rules

| Rule | Value | Where it is enforced |
|---|---|---|
| Opening hours | 07:00 – 20:00 Harare time | `create_booking()` |
| Maximum length | 4 hours | `create_booking()` + `booking_max_duration` constraint |
| Bookings per person per space per day | 2 | `create_booking()` |
| Start time | No earlier than 5 minutes ago | `create_booking()` |
| Check-in grace | 15 minutes after start | `check_in_booking()` and the no-show sweep |
| Overlap | Never | `bookings_no_overlap` exclusion constraint |
| Approval | Optional per space | `resources.requires_approval` |

Values come from the `settings` table (`booking` key), so they can be tuned
without a code change.

## Why overlap is a database constraint

Two people tapping **Confirm** at the same second is a real scenario on a shared
phone connection. An application check ("is this slot free?") followed by an
insert has a race window between the read and the write.

One Hub closes that window in Postgres:

```sql
alter table public.bookings
  add constraint bookings_no_overlap
  exclude using gist (
    resource_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('booked', 'checked_in', 'pending'));
```

- `[)` means back-to-back bookings are legal: 09:00–10:00 and 10:00–11:00 do not
  overlap.
- The partial predicate means cancelled, completed and no-show rows never block
  a new booking.
- A true overlap raises SQLSTATE `23P01`. The server action translates that into
  *"That slot was just taken. Pick another time."*

The same constraint covers staff booking on someone else's behalf, because every
insert passes through it.

## The 15-minute no-show rule

A booking that is never checked in is released 15 minutes after its start time,
so the room does not sit empty for the rest of the slot.

The sweep is `public.mark_no_shows()`:

1. Find `booked` rows where `now() > starts_at + 15 minutes` and the booking has
   not ended yet.
2. Set them to `no_show`, record the reason, and notify the booker.
3. Return how many were released.

It runs two ways:

- **Scheduled.** `0003_operations.sql` tries to schedule `pg_cron` every minute.
  If the plan does not include `pg_cron`, it raises a notice and continues.
- **Lazy.** The authenticated layout (`app/(hub)/layout.tsx`) calls
  `mark_no_shows()` on page load. This makes the rule hold even without cron.

The lazy call is safe to run at any time: it can only act on bookings already
past the grace period, so calling it early changes nothing. It is granted to
`authenticated` for exactly this reason.

## Check-in

- The booker can check in from the room page or by scanning the door QR.
- Check-in is only allowed from the start time until 15 minutes after it.
- Staff can check in on behalf of a booker.
- A booking awaiting approval must be approved before anyone can check in.
- Checking in twice is harmless; the function returns the existing row.

## Approval

Spaces marked **Needs staff approval** create bookings as **Awaiting approval**.
Staff and admins can approve these requests from the room page. The booker is
notified when a request is approved.

## Cancelling

- The booker or any staff member can cancel a `booked` or `pending` booking.
- Cancelling releases the slot immediately because the row leaves the partial
  index.
- Staff cancellations notify the booker.
- Closed bookings (`completed`, `cancelled`, `no_show`) cannot be cancelled again.

## Completion

`complete_finished_bookings()` moves `checked_in` bookings to `completed` once
their end time passes. It is scheduled every five minutes when `pg_cron` is
available and is otherwise handled on the next page load.

## Recurring bookings

Not in v1. The `bookings.series_id` column exists so a future release can group
recurring occurrences without a migration of existing data.
