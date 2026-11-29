import Link from "next/link";
import { ChevronLeft, ChevronRight, DoorOpen, QrCode, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AvailabilityBar } from "@/components/availability-bar";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
} from "@/components/ui/primitives";
import { addDays, formatTime, hubToday, relativeDayLabel } from "@/lib/utils";
import type { Booking, Resource } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rooms" };

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date: dateParam } = await searchParams;
  const { profile, supabase } = await requireUser();

  const today = hubToday();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam ?? "") ? dateParam! : today;
  const dayStart = `${date}T00:00:00+02:00`;
  const dayEnd = `${date}T23:59:59+02:00`;

  const [resourcesRes, bookingsRes] = await Promise.all([
    supabase.from("resources").select("*").eq("is_active", true).order("sort_order").order("name"),
    supabase
      .from("bookings")
      .select("id, resource_id, user_id, starts_at, ends_at, status")
      .gte("starts_at", dayStart)
      .lte("starts_at", dayEnd)
      .in("status", ["booked", "checked_in", "pending"]),
  ]);

  const resources = (resourcesRes.data ?? []) as Resource[];
  const bookings = (bookingsRes.data ?? []) as Array<
    Pick<Booking, "id" | "resource_id" | "user_id" | "starts_at" | "ends_at" | "status">
  >;

  const now = new Date();
  const byResource = new Map<string, typeof bookings>();
  for (const booking of bookings) {
    const list = byResource.get(booking.resource_id) ?? [];
    list.push(booking);
    byResource.set(booking.resource_id, list);
  }

  const totalBookings = bookings.length;

  return (
    <div>
      <PageHeader
        eyebrow="Project 5"
        title="Rooms & desks"
        description="Every space in the Hub, with live availability. Overlaps are rejected by the database, not by trust."
        action={
          <div className="flex items-center gap-1.5 rounded-[var(--radius-control)] border border-line bg-surface p-1">
            <Link
              href={`/rooms?date=${addDays(date, -1)}`}
              className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-canvas"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <span className="min-w-[112px] text-center text-xs font-medium">
              {relativeDayLabel(date)}
            </span>
            <Link
              href={`/rooms?date=${addDays(date, 1)}`}
              className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-canvas"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted">
        <Badge tone="green">Free</Badge>
        <Badge tone="gold">Booked</Badge>
        <Badge tone="neutral">Pending approval</Badge>
        <span className="ml-auto">
          {totalBookings} booking{totalBookings === 1 ? "" : "s"} on {relativeDayLabel(date).toLowerCase()}
        </span>
      </div>

      {resources.length === 0 ? (
        <Card>
          <EmptyState
            icon={<DoorOpen className="h-6 w-6" />}
            title="No rooms configured"
            description="An admin adds Meeting Room 1, the Podcast Room, the Maker Lab and the hot desks from Admin → Spaces."
            action={
              profile.role === "admin" ? (
                <ButtonLink href="/admin/spaces" size="sm" variant="secondary">
                  Add a space
                </ButtonLink>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {resources.map((resource) => {
            const roomBookings = byResource.get(resource.id) ?? [];
            const current = roomBookings.find(
              (b) =>
                (b.status === "booked" || b.status === "checked_in") &&
                new Date(b.starts_at) <= now &&
                new Date(b.ends_at) > now,
            );
            const next = roomBookings
              .filter((b) => new Date(b.starts_at) > now)
              .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];

            return (
              <Card key={resource.id} className="flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/rooms/${resource.slug}?date=${date}`}
                      className="text-sm font-semibold text-ink hover:text-hub-green"
                    >
                      {resource.name}
                    </Link>
                    <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" /> {resource.capacity}
                      </span>
                      {resource.location && <span>· {resource.location}</span>}
                    </p>
                  </div>
                  <Badge tone={current ? "gold" : "green"}>
                    {current ? `Until ${formatTime(current.ends_at)}` : "Free"}
                  </Badge>
                </div>

                <div className="mt-3">
                  <AvailabilityBar
                    date={date}
                    bookings={roomBookings}
                    currentUserId={profile.id}
                    showTicks
                  />
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <p className="truncate text-[11px] text-muted">
                    {next
                      ? `Next: ${formatTime(next.starts_at)}`
                      : roomBookings.length
                        ? "No later bookings"
                        : "Open all day"}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`/api/qr/room/${resource.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted hover:border-hub-green hover:text-hub-green"
                      aria-label={`QR code for ${resource.name}`}
                    >
                      <QrCode className="h-3.5 w-3.5" />
                    </a>
                    <ButtonLink
                      href={`/rooms/${resource.slug}?date=${date}`}
                      size="sm"
                      variant="secondary"
                    >
                      Book
                    </ButtonLink>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <p className="mt-5 text-xs text-muted">
        Bookings run from 07:00 to 20:00, maximum 4 hours each. Check in within 15
        minutes of the start time or the slot is released automatically.
      </p>
    </div>
  );
}
