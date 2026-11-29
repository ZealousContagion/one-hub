import Link from "next/link";
import { Bell, CalendarDays, Package, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Alert,
  Avatar,
  Badge,
  BookingStatusPill,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
} from "@/components/ui/primitives";
import { formatDate, formatDateTime, formatTimeRange, relativeFuture } from "@/lib/utils";
import type { Booking, HubEvent, Loan, NotificationRow } from "@/lib/types";
import { changePassword, markNotificationsRead, updateProfile } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Me" };

export default async function MePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; updated?: string }>;
}) {
  const query = await searchParams;
  const { profile, supabase } = await requireUser();

  const [bookingsRes, loansRes, rsvpsRes, notificationsRes] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, starts_at, ends_at, purpose, status, resource:resources(name, slug)")
      .eq("user_id", profile.id)
      .order("starts_at", { ascending: false })
      .limit(20),
    supabase
      .from("loans")
      .select("id, due_at, time_out, time_in, status, asset:assets(name, code)")
      .eq("borrower_user_id", profile.id)
      .order("time_out", { ascending: false })
      .limit(20),
    supabase
      .from("event_rsvps")
      .select("event:events(id, title, starts_at, venue)")
      .eq("user_id", profile.id),
    supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  const bookings = (bookingsRes.data ?? []) as unknown as Array<
    Pick<Booking, "id" | "starts_at" | "ends_at" | "purpose" | "status"> & {
      resource: { name: string; slug: string } | null;
    }
  >;
  const loans = (loansRes.data ?? []) as unknown as Array<
    Pick<Loan, "id" | "due_at" | "time_out" | "time_in" | "status"> & {
      asset: { name: string; code: string } | null;
    }
  >;
  const rsvps = (rsvpsRes.data ?? []) as unknown as Array<{ event: HubEvent | null }>;
  const notifications = (notificationsRes.data ?? []) as NotificationRow[];

  const upcoming = bookings.filter(
    (b) => new Date(b.ends_at) > new Date() && ["booked", "checked_in", "pending"].includes(b.status),
  );
  const openLoans = loans.filter((l) => l.status === "open" || l.status === "overdue");
  const unread = notifications.filter((n) => !n.read_at);

  const roleLabel =
    profile.role === "admin" ? "Admin" : profile.role === "staff" ? "Staff" : profile.role === "student" ? "Student" : "Visitor";

  return (
    <div>
      <PageHeader eyebrow="Your account" title="Me" description="Your bookings, equipment, events and notifications." />

      {query.error && (
        <div className="mb-4">
          <Alert tone="red">{query.error}</Alert>
        </div>
      )}
      {query.updated && (
        <div className="mb-4">
          <Alert tone="green">
            {query.updated === "password" ? "Password changed." : "Saved."}
          </Alert>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="My bookings"
              subtitle={`${upcoming.length} upcoming`}
              action={<CalendarDays className="h-4 w-4 text-muted" />}
            />
            {upcoming.length === 0 ? (
              <EmptyState
                title="No upcoming bookings"
                description="Rooms and hot desks are one tap away."
                action={
                  <Link
                    href="/rooms"
                    className="inline-flex h-9 items-center rounded-[var(--radius-control)] border border-line px-3 text-xs font-medium hover:bg-canvas"
                  >
                    Book a room
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {upcoming.map((booking) => (
                  <li key={booking.id} className="px-4 py-3 sm:px-5">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/rooms/${booking.resource?.slug ?? ""}`}
                        className="text-sm font-medium hover:text-hub-blue"
                      >
                        {booking.resource?.name ?? "Room"}
                      </Link>
                      <BookingStatusPill status={booking.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatDate(booking.starts_at)} · {formatTimeRange(booking.starts_at, booking.ends_at)} ·{" "}
                      {booking.purpose}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Equipment in my name"
              subtitle={openLoans.length ? `${openLoans.length} still out` : "All returned"}
              action={<Package className="h-4 w-4 text-muted" />}
            />
            {loans.length === 0 ? (
              <EmptyState title="No equipment history" />
            ) : (
              <ul className="divide-y divide-line">
                {loans.map((loan) => {
                  const overdue = loan.status !== "returned" && new Date(loan.due_at) < new Date();
                  return (
                    <li key={loan.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{loan.asset?.name ?? "Item"}</p>
                        <p className="text-xs text-muted">
                          {loan.time_in
                            ? `returned ${formatDateTime(loan.time_in)}`
                            : `due ${formatDate(loan.due_at)}`}
                        </p>
                      </div>
                      <Badge tone={loan.status === "returned" ? "neutral" : overdue ? "red" : "gold"}>
                        {loan.status === "returned" ? "Returned" : overdue ? "Overdue" : "Out"}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Events I'm going to"
              action={
                <Link href="/events" className="text-xs font-medium text-hub-blue hover:underline">
                  All events
                </Link>
              }
            />
            {rsvps.filter((r) => r.event).length === 0 ? (
              <EmptyState title="No RSVPs yet" />
            ) : (
              <ul className="divide-y divide-line">
                {rsvps
                  .filter((row) => row.event)
                  .map((row) => (
                    <li key={row.event!.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                      <div className="min-w-0">
                        <Link
                          href={`/events/${row.event!.id}`}
                          className="truncate text-sm font-medium hover:text-hub-blue"
                        >
                          {row.event!.title}
                        </Link>
                        <p className="text-xs text-muted">
                          {formatDate(row.event!.starts_at)} · {relativeFuture(row.event!.starts_at)}
                        </p>
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Notifications"
              subtitle={`${unread.length} unread`}
              action={
                unread.length ? (
                  <form action={markNotificationsRead}>
                    <SubmitButton size="sm" variant="ghost" pendingLabel="…">
                      Mark all read
                    </SubmitButton>
                  </form>
                ) : (
                  <Bell className="h-4 w-4 text-muted" />
                )
              }
            />
            {notifications.length === 0 ? (
              <EmptyState title="Nothing yet" description="Booking, loan and visitor updates appear here." />
            ) : (
              <ul className="divide-y divide-line">
                {notifications.map((note) => (
                  <li key={note.id} className="px-4 py-3 sm:px-5">
                    <div className="flex items-start gap-2">
                      <span
                        className={
                          note.read_at
                            ? "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-line"
                            : "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-hub-gold"
                        }
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{note.title}</p>
                        {note.body && <p className="text-xs text-muted">{note.body}</p>}
                        <p className="mt-0.5 text-[10px] text-muted">{formatDateTime(note.created_at)}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Profile" subtitle={roleLabel} />
            <div className="space-y-3 px-4 py-4 sm:px-5">
              <div className="flex items-center gap-3">
                <Avatar name={profile.full_name} size={48} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{profile.full_name}</p>
                  <p className="truncate text-xs text-muted">{profile.email}</p>
                </div>
              </div>

              <form action={updateProfile} className="space-y-3">
                <Field label="Full name" htmlFor="full_name">
                  <Input id="full_name" name="full_name" defaultValue={profile.full_name} required />
                </Field>
                <Field label="Phone" htmlFor="phone" hint="Visible to staff only">
                  <Input id="phone" name="phone" defaultValue={profile.phone ?? ""} inputMode="tel" />
                </Field>
                <SubmitButton size="sm" variant="secondary" pendingLabel="Saving…">
                  Save profile
                </SubmitButton>
              </form>
            </div>
          </Card>

          <Card>
            <CardHeader title="Change password" subtitle="At least 12 characters" />
            <form action={changePassword} className="space-y-3 px-4 py-4 sm:px-5">
              <Field label="New password" htmlFor="password">
                <Input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required />
              </Field>
              <Field label="Confirm" htmlFor="confirm">
                <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={12} required />
              </Field>
              <SubmitButton size="sm" pendingLabel="Updating…">
                Update password
              </SubmitButton>
            </form>
          </Card>

          {profile.role === "admin" && (
            <Card className="p-4">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                <ShieldCheck className="h-3.5 w-3.5" /> Admin
              </p>
              <Link href="/admin" className="mt-2 inline-block text-xs font-medium text-hub-blue hover:underline">
                Open administration →
              </Link>
            </Card>
          )}

          <Card className="p-4">
            <form action="/auth/signout" method="post">
              <SubmitButton variant="secondary" className="w-full" pendingLabel="Signing out…">
                Sign out
              </SubmitButton>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
