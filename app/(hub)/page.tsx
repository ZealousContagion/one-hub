import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  DoorOpen,
  Package,
  TriangleAlert,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Stat,
} from "@/components/ui/primitives";
import {
  formatDateLong,
  formatTime,
  formatTimeRange,
  hubToday,
  relativeFuture,
} from "@/lib/utils";
import type { Booking, HubEvent, Notice, Resource, ShowcaseProject } from "@/lib/types";

export const dynamic = "force-dynamic";

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Harare",
      hour: "2-digit",
      hour12: false,
    }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string; updated?: string }>;
}) {
  const { denied, updated } = await searchParams;
  const { profile, supabase } = await requireUser();

  const today = hubToday();
  const nowIso = new Date().toISOString();
  const dayStart = `${today}T00:00:00+02:00`;
  const dayEnd = `${today}T23:59:59+02:00`;

  const [resourcesRes, bookingsRes, eventsRes, noticesRes, featuredRes, myBookingsRes, overdueRes, visitorsRes] =
    await Promise.all([
      supabase.from("resources").select("*").eq("is_active", true).order("sort_order"),
      supabase
        .from("bookings")
        .select("id, resource_id, user_id, starts_at, ends_at, purpose, status")
        .gte("starts_at", dayStart)
        .lte("starts_at", dayEnd)
        .in("status", ["booked", "checked_in"]),
      supabase
        .from("events")
        .select("id, title, starts_at, ends_at, venue, category")
        .eq("is_published", true)
        .gte("ends_at", nowIso)
        .order("starts_at")
        .limit(3),
      supabase
        .from("notices")
        .select("id, title, body, severity")
        .eq("is_active", true)
        .lte("starts_at", nowIso)
        .order("starts_at", { ascending: false })
        .limit(3),
      supabase
        .from("showcase_projects")
        .select("id, title, team_name, summary, category, media_url")
        .eq("status", "approved")
        .eq("featured", true)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("bookings")
        .select("id, starts_at, ends_at, purpose, status, resource:resources(name, slug)")
        .eq("user_id", profile.id)
        .gte("ends_at", nowIso)
        .in("status", ["booked", "checked_in", "pending"])
        .order("starts_at")
        .limit(3),
      supabase
        .from("loans")
        .select("id, due_at, asset:assets(name)")
        .in("status", ["open", "overdue"])
        .lt("due_at", nowIso)
        .limit(5),
      supabase
        .from("visitors")
        .select("id, full_name, host_user_id, purpose, time_in")
        .is("time_out", null),
    ]);

  const resources = (resourcesRes.data ?? []) as Resource[];
  const bookings = (bookingsRes.data ?? []) as Pick<
    Booking,
    "id" | "resource_id" | "user_id" | "starts_at" | "ends_at" | "purpose" | "status"
  >[];
  const events = (eventsRes.data ?? []) as Pick<
    HubEvent,
    "id" | "title" | "starts_at" | "ends_at" | "venue" | "category"
  >[];
  const notices = (noticesRes.data ?? []) as Pick<Notice, "id" | "title" | "body" | "severity">[];
  const featured = featuredRes.data as Pick<
    ShowcaseProject,
    "id" | "title" | "team_name" | "summary" | "category" | "media_url"
  > | null;
  const myBookings = (myBookingsRes.data ?? []) as unknown as Array<
    Pick<Booking, "id" | "starts_at" | "ends_at" | "purpose" | "status"> & {
      resource: { name: string; slug: string } | null;
    }
  >;
  const overdue = (overdueRes.data ?? []) as unknown as Array<{
    id: string;
    due_at: string;
    asset: { name: string } | null;
  }>;
  const visitorsIn = (visitorsRes.data ?? []) as Array<{ id: string; host_user_id: string | null }>;

  const isStaff = profile.role === "staff" || profile.role === "admin";
  const now = new Date();
  const busyByResource = new Map<string, (typeof bookings)[number]>();
  for (const booking of bookings) {
    if (new Date(booking.starts_at) <= now && new Date(booking.ends_at) > now) {
      busyByResource.set(booking.resource_id, booking);
    }
  }
  const freeNow = resources.filter((r) => !busyByResource.has(r.id));
  const nextEvent = events[0];
  const criticalNotice = notices.find((n) => n.severity !== "info");

  return (
    <div>
      <PageHeader
        eyebrow={formatDateLong(new Date())}
        title={`${greeting()}, ${profile.full_name.split(" ")[0]}`}
        description="Everything happening in the Hub today, in one place."
        action={
          <ButtonLink href="/rooms">
            <DoorOpen className="h-4 w-4" /> Book a room
          </ButtonLink>
        }
      />

      {denied === "admin" && (
        <div className="mb-4">
          <Alert tone="red" title="Admin only">
            That area is restricted to the Innovation Lead.
          </Alert>
        </div>
      )}
      {updated === "password" && (
        <div className="mb-4">
          <Alert tone="green">Your password has been updated.</Alert>
        </div>
      )}
      {criticalNotice && (
        <div className="mb-4">
          <Alert
            tone={criticalNotice.severity === "critical" ? "red" : "gold"}
            title={criticalNotice.title}
          >
            {criticalNotice.body ?? "Posted by Hub staff."}
          </Alert>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Rooms free now"
          value={`${freeNow.length}/${resources.length}`}
          hint={freeNow.length === 1 ? "1 room available" : "available immediately"}
          tone="green"
          icon={<DoorOpen className="h-4 w-4" />}
        />
        <Stat
          label="Next event"
          value={nextEvent ? formatTime(nextEvent.starts_at) : "—"}
          hint={nextEvent ? nextEvent.title : "Nothing scheduled"}
          tone="gold"
          icon={<CalendarDays className="h-4 w-4" />}
        />
        <Stat
          label={isStaff ? "Visitors inside" : "My bookings"}
          value={isStaff ? visitorsIn.length : myBookings.length}
          hint={isStaff ? "currently checked in" : "upcoming"}
          icon={isStaff ? <Users className="h-4 w-4" /> : <DoorOpen className="h-4 w-4" />}
        />
        <Stat
          label="Overdue items"
          value={overdue.length}
          hint={overdue.length ? "needs chasing" : "all returned"}
          tone={overdue.length ? "red" : "neutral"}
          icon={<Package className="h-4 w-4" />}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Rooms right now"
            subtitle="Live availability across the Hub"
            action={
              <Link href="/rooms" className="text-xs font-medium text-hub-blue hover:underline">
                Open calendar
              </Link>
            }
          />
          <ul className="divide-y divide-line">
            {resources.length === 0 && (
              <EmptyState
                title="No bookable spaces yet"
                description="An admin needs to add the rooms before staff can book them."
              />
            )}
            {resources.map((resource) => {
              const busy = busyByResource.get(resource.id);
              return (
                <li key={resource.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <Link
                      href={`/rooms/${resource.slug}`}
                      className="truncate text-sm font-medium text-ink hover:text-hub-blue"
                    >
                      {resource.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">
                      {resource.kind === "desk_pool" ? "Hot desks" : `Seats ${resource.capacity}`}
                      {busy ? ` · until ${formatTime(busy.ends_at)}` : " · free"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone={busy ? "gold" : "green"}>{busy ? "Busy" : "Free"}</Badge>
                    <Link
                      href={`/rooms/${resource.slug}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted hover:border-hub-blue hover:text-hub-blue"
                      aria-label={`Book ${resource.name}`}
                    >
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Next up"
              subtitle={nextEvent ? relativeFuture(nextEvent.starts_at) : "Nothing scheduled"}
              action={
                <Link href="/events" className="text-xs font-medium text-hub-blue hover:underline">
                  All events
                </Link>
              }
            />
            {nextEvent ? (
              <div className="px-4 py-4 sm:px-5">
                <p className="text-sm font-semibold text-ink">{nextEvent.title}</p>
                <p className="mt-1 text-xs text-muted">
                  {formatTimeRange(nextEvent.starts_at, nextEvent.ends_at)}
                  {nextEvent.venue ? ` · ${nextEvent.venue}` : ""}
                </p>
                <Link
                  href={`/events/${nextEvent.id}`}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-hub-blue hover:underline"
                >
                  RSVP <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <EmptyState title="No upcoming events" description="Staff can add one from Events." />
            )}
          </Card>

          <Card>
            <CardHeader
              title="My bookings"
              action={
                <Link href="/me" className="text-xs font-medium text-hub-blue hover:underline">
                  View all
                </Link>
              }
            />
            {myBookings.length ? (
              <ul className="divide-y divide-line">
                {myBookings.map((booking) => (
                  <li key={booking.id} className="px-4 py-3 sm:px-5">
                    <p className="text-sm font-medium text-ink">
                      {booking.resource?.name ?? "Room"}
                    </p>
                    <p className="text-xs text-muted">
                      {formatTimeRange(booking.starts_at, booking.ends_at)} · {booking.purpose}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="Nothing booked"
                description="Book Meeting Room 1 in two taps."
                action={
                  <ButtonLink href="/rooms" size="sm" variant="secondary">
                    Book a room
                  </ButtonLink>
                }
              />
            )}
          </Card>
        </div>
      </div>

      {overdue.length > 0 && (
        <Card className="mt-4">
          <CardHeader
            title="Overdue equipment"
            subtitle="Chase these before they disappear"
            action={<Badge tone="red">{overdue.length}</Badge>}
          />
          <ul className="divide-y divide-line">
            {overdue.map((loan) => (
              <li key={loan.id} className="flex items-center gap-3 px-4 py-3 text-sm sm:px-5">
                <TriangleAlert className="h-4 w-4 shrink-0 text-bad" />
                <span className="font-medium text-ink">{loan.asset?.name ?? "Item"}</span>
                <span className="text-xs text-muted">
                  was due {formatTime(loan.due_at)} on {formatDateLong(loan.due_at).split(",")[0]}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {featured && (
        <Card className="mt-4 overflow-hidden">
          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-hub-blue-soft text-lg font-semibold text-hub-blue">
              {featured.title.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Badge tone="gold">Project of the month</Badge>
                <Badge>{featured.category}</Badge>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-ink">{featured.title}</p>
              <p className="text-xs text-muted">{featured.team_name}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted">{featured.summary}</p>
            </div>
            <ButtonLink
              href={`/showcase/${featured.id}`}
              variant="secondary"
              size="sm"
              className="shrink-0"
            >
              View project
            </ButtonLink>
          </div>
        </Card>
      )}
    </div>
  );
}
