import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  QrCode,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AvailabilityBar } from "@/components/availability-bar";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Alert,
  Badge,
  BookingStatusPill,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
} from "@/components/ui/primitives";
import {
  addDays,
  formatTimeRange,
  fromHubDateTime,
  hubToday,
  relativeDayLabel,
} from "@/lib/utils";
import type { Booking, Resource } from "@/lib/types";
import {
  approveBooking,
  cancelBooking,
  checkInBooking,
  createBooking,
} from "../actions";

export const dynamic = "force-dynamic";

const OPEN_HOUR = 7;
const CLOSE_HOUR = 20;

function timeOptions() {
  const options: string[] = [];
  for (let minutes = OPEN_HOUR * 60; minutes <= CLOSE_HOUR * 60; minutes += 30) {
    const h = String(Math.floor(minutes / 60)).padStart(2, "0");
    const m = String(minutes % 60).padStart(2, "0");
    options.push(`${h}:${m}`);
  }
  return options;
}

/** First free 60-minute window, so "book the next slot" is one tap. */
function nextFreeSlot(date: string, bookings: Booking[]): string | null {
  const now = new Date();
  const options = timeOptions().slice(0, -2);
  for (const start of options) {
    const startAt = fromHubDateTime(date, start);
    const endAt = new Date(startAt.getTime() + 60 * 60_000);
    if (endAt.getTime() <= now.getTime()) continue;
    if (startAt.getTime() < now.getTime() - 5 * 60_000) continue;
    const clash = bookings.some(
      (b) =>
        ["booked", "checked_in", "pending"].includes(b.status) &&
        new Date(b.starts_at) < endAt &&
        new Date(b.ends_at) > startAt,
    );
    if (!clash) return start;
  }
  return null;
}

export default async function RoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    date?: string;
    error?: string;
    booked?: string;
    approved?: string;
    checkedin?: string;
    cancelled?: string;
  }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const { profile, supabase } = await requireUser();

  const { data: resource } = await supabase
    .from("resources")
    .select("*")
    .eq("slug", slug)
    .maybeSingle<Resource>();

  if (!resource) notFound();

  const today = hubToday();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(query.date ?? "") ? query.date! : today;
  const dayStart = `${date}T00:00:00+02:00`;
  const dayEnd = `${date}T23:59:59+02:00`;

  const { data } = await supabase
    .from("bookings")
    .select(
      "id, resource_id, user_id, starts_at, ends_at, purpose, status, checked_in_at, cancel_reason, booker:profiles(full_name)",
    )
    .eq("resource_id", resource.id)
    .gte("starts_at", dayStart)
    .lte("starts_at", dayEnd)
    .order("starts_at");

  const bookings = (data ?? []) as unknown as Array<
    Booking & { booker: { full_name: string } | null }
  >;

  const active = bookings.filter((b) => ["booked", "checked_in", "pending"].includes(b.status));
  const suggestion = nextFreeSlot(date, bookings);
  const isStaff = profile.role === "staff" || profile.role === "admin";
  const options = timeOptions();
  const now = new Date();

  return (
    <div>
      <Link
        href={`/rooms?date=${date}`}
        className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ChevronLeft className="h-3.5 w-3.5" /> All rooms
      </Link>

      <PageHeader
        eyebrow={resource.kind === "desk_pool" ? "Hot desks" : "Room"}
        title={resource.name}
        description={[
          `Seats ${resource.capacity}`,
          resource.location,
          ...resource.amenities,
        ]
          .filter(Boolean)
          .join(" · ")}
        action={
          <a
            href={`/api/qr/room/${resource.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm font-medium text-ink hover:bg-canvas"
          >
            <QrCode className="h-4 w-4" /> Door QR
          </a>
        }
      />

      {query.error && (
        <div className="mb-4">
          <Alert tone="red">{query.error}</Alert>
        </div>
      )}
      {query.booked && (
        <div className="mb-4">
          <Alert
            tone={resource.requires_approval ? "gold" : "green"}
            title={resource.requires_approval ? "Request sent" : "Booked"}
          >
            {resource.requires_approval
              ? "Your request is waiting for staff approval."
              : "The slot is yours. Check in within 15 minutes of the start time."}
          </Alert>
        </div>
      )}
      {query.approved && (
        <div className="mb-4">
          <Alert tone="green" title="Booking approved">
            The booker has been notified.
          </Alert>
        </div>
      )}
      {query.checkedin && (
        <div className="mb-4">
          <Alert tone="green">Checked in. Enjoy the room.</Alert>
        </div>
      )}
      {query.cancelled && (
        <div className="mb-4">
          <Alert tone="gold">Booking cancelled and the slot released.</Alert>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              title={relativeDayLabel(date)}
              subtitle={`${active.length} active booking${active.length === 1 ? "" : "s"}`}
              action={
                <div className="flex items-center gap-1">
                  <Link
                    href={`/rooms/${resource.slug}?date=${addDays(date, -1)}`}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-canvas"
                    aria-label="Previous day"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Link>
                  <Link
                    href={`/rooms/${resource.slug}?date=${addDays(date, 1)}`}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-canvas"
                    aria-label="Next day"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              }
            />
            <div className="px-4 py-4 sm:px-5">
              <AvailabilityBar
                date={date}
                bookings={bookings}
                currentUserId={profile.id}
                showTicks
              />

              {bookings.length === 0 ? (
                <EmptyState
                  icon={<CalendarClock className="h-5 w-5" />}
                  title="Nothing booked"
                  description="The whole day is free. Take the first slot."
                />
              ) : (
                <ul className="mt-4 space-y-2">
                  {bookings.map((booking) => {
                    const mine = booking.user_id === profile.id;
                    const canCheckIn =
                      (mine || isStaff) &&
                      booking.status === "booked" &&
                      now >= new Date(booking.starts_at) &&
                      now <= new Date(booking.ends_at);
                    const canApprove = isStaff && booking.status === "pending";
                    const canCancel = (mine || isStaff) && ["booked", "pending"].includes(booking.status);

                    return (
                      <li
                        key={booking.id}
                        className="rounded-[var(--radius-control)] border border-line px-3 py-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Clock className="h-3.5 w-3.5 text-muted" />
                            <span className="text-sm font-medium tabular-nums">
                              {formatTimeRange(booking.starts_at, booking.ends_at)}
                            </span>
                            {mine && <Badge tone="blue">You</Badge>}
                          </div>
                          <BookingStatusPill status={booking.status} />
                        </div>
                        <p className="mt-1 truncate text-xs text-muted">
                          {booking.purpose}
                          {booking.booker?.full_name ? ` · ${booking.booker.full_name}` : ""}
                        </p>

                        {(canApprove || canCheckIn || canCancel) && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {canApprove && (
                              <form action={approveBooking}>
                                <input type="hidden" name="booking_id" value={booking.id} />
                                <input type="hidden" name="slug" value={resource.slug} />
                                <input type="hidden" name="date" value={date} />
                                <SubmitButton size="sm" pendingLabel="Approving…">
                                  Approve
                                </SubmitButton>
                              </form>
                            )}
                            {canCheckIn && (
                              <form action={checkInBooking}>
                                <input type="hidden" name="booking_id" value={booking.id} />
                                <input type="hidden" name="slug" value={resource.slug} />
                                <input type="hidden" name="date" value={date} />
                                <SubmitButton size="sm" pendingLabel="Checking in…">
                                  I&apos;m here
                                </SubmitButton>
                              </form>
                            )}
                            {canCancel && (
                              <form action={cancelBooking}>
                                <input type="hidden" name="booking_id" value={booking.id} />
                                <input type="hidden" name="slug" value={resource.slug} />
                                <input type="hidden" name="date" value={date} />
                                <SubmitButton
                                  size="sm"
                                  variant="secondary"
                                  pendingLabel="Cancelling…"
                                >
                                  Cancel
                                </SubmitButton>
                              </form>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader
            title="Book this space"
            subtitle={suggestion ? `Next free slot: ${suggestion}` : "No free slot left today"}
          />
          <form action={createBooking} className="space-y-3 px-4 py-4 sm:px-5">
            <input type="hidden" name="slug" value={resource.slug} />
            <input type="hidden" name="resource_id" value={resource.id} />

            <Field label="Date" htmlFor="date">
              <Input
                id="date"
                name="date"
                type="date"
                defaultValue={date}
                min={today}
                required
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="From" htmlFor="start">
                <Select
                  id="start"
                  name="start"
                  defaultValue={suggestion ?? "09:00"}
                  required
                >
                  {options.slice(0, -1).map((time) => (
                    <option key={time} value={time}>
                      {time}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="To" htmlFor="end">
                <Select
                  id="end"
                  name="end"
                  defaultValue={
                    suggestion
                      ? options[options.indexOf(suggestion) + 2] ?? "10:00"
                      : "10:00"
                  }
                  required
                >
                  {options.slice(1).map((time) => (
                    <option key={time} value={time}>
                      {time}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field
              label="Purpose"
              htmlFor="purpose"
              hint="Visible on the Hub TV and to staff. Be specific."
            >
              <Input
                id="purpose"
                name="purpose"
                placeholder="Podcast recording with the Heritage team"
                minLength={3}
                maxLength={300}
                required
              />
            </Field>

            <SubmitButton className="w-full" pendingLabel="Booking…">
              Confirm booking
            </SubmitButton>

            <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
              <Users className="mt-0.5 h-3 w-3 shrink-0" />
              The database rejects any overlap, so this cannot double-book — even
              if two people tap at the same second.
            </p>
          </form>
        </Card>
      </div>
    </div>
  );
}
