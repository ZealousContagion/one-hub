import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin, Trash2, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Alert,
  Badge,
  Card,
  CardHeader,
  PageHeader,
} from "@/components/ui/primitives";
import { formatDateLong, formatTimeRange, relativeFuture } from "@/lib/utils";
import type { HubEvent } from "@/lib/types";
import { deleteEvent, toggleRsvp } from "../actions";

export const dynamic = "force-dynamic";

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const { profile, supabase } = await requireUser();
  const isStaff = profile.role === "staff" || profile.role === "admin";

  const { data: event } = await supabase
    .from("events")
    .select("*, creator:profiles!events_created_by_fkey(full_name)")
    .eq("id", id)
    .maybeSingle<HubEvent & { creator: { full_name: string } | null }>();

  if (!event) notFound();

  const [rsvpsRes, myRsvpRes] = await Promise.all([
    supabase.from("event_rsvps").select("user_id, profiles(full_name)").eq("event_id", id),
    supabase
      .from("event_rsvps")
      .select("event_id")
      .eq("event_id", id)
      .eq("user_id", profile.id)
      .maybeSingle(),
  ]);

  const attendees = (rsvpsRes.data ?? []) as unknown as Array<{
    user_id: string;
    profiles: { full_name: string } | null;
  }>;
  const going = Boolean(myRsvpRes.data);
  const past = new Date(event.ends_at) < new Date();

  return (
    <div>
      <Link
        href="/events"
        className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All events
      </Link>

      {error && (
        <div className="mb-4">
          <Alert tone="red">{error}</Alert>
        </div>
      )}

      <PageHeader
        eyebrow={event.category ?? "Hub event"}
        title={event.title}
        description={formatDateLong(event.starts_at)}
        action={
          isStaff ? (
            <form action={deleteEvent}>
              <input type="hidden" name="event_id" value={event.id} />
              <SubmitButton variant="secondary" pendingLabel="Removing…">
                <Trash2 className="h-4 w-4" /> Remove
              </SubmitButton>
            </form>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          {event.poster_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={event.poster_url} alt="" className="max-h-72 w-full object-cover" />
          )}
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap gap-2">
              <Badge tone={past ? "neutral" : "gold"}>
                <CalendarDays className="h-3 w-3" />
                {past ? "Finished" : relativeFuture(event.starts_at)}
              </Badge>
              {event.venue && (
                <Badge>
                  <MapPin className="h-3 w-3" /> {event.venue}
                </Badge>
              )}
              <Badge tone="green">
                <Users className="h-3 w-3" /> {attendees.length} going
              </Badge>
            </div>

            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">When</dt>
                <dd className="font-medium">
                  {formatDateLong(event.starts_at)}, {formatTimeRange(event.starts_at, event.ends_at)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Added by</dt>
                <dd className="font-medium">{event.creator?.full_name ?? "Hub staff"}</dd>
              </div>
            </dl>

            {event.description && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">About</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink/90">
                  {event.description}
                </p>
              </div>
            )}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Are you coming?" subtitle={`${attendees.length} people going`} />
            <div className="px-4 py-4 sm:px-5">
              {past ? (
                <p className="text-sm text-muted">This event has finished.</p>
              ) : (
                <form action={toggleRsvp}>
                  <input type="hidden" name="event_id" value={event.id} />
                  <input type="hidden" name="going" value={going ? "0" : "1"} />
                  <input type="hidden" name="back" value={`/events/${event.id}`} />
                  <SubmitButton
                    variant={going ? "secondary" : "primary"}
                    className="w-full"
                    pendingLabel="Saving…"
                  >
                    {going ? "Cancel my RSVP" : "I'm coming"}
                  </SubmitButton>
                </form>
              )}

              {attendees.length > 0 && (
                <ul className="mt-4 space-y-1.5">
                  {attendees.slice(0, 8).map((row) => (
                    <li key={row.user_id} className="flex items-center gap-2 text-xs text-muted">
                      <span className="h-1.5 w-1.5 rounded-full bg-hub-gold" />
                      {row.profiles?.full_name ?? "Hub member"}
                    </li>
                  ))}
                  {attendees.length > 8 && (
                    <li className="text-xs text-muted">+{attendees.length - 8} more</li>
                  )}
                </ul>
              )}
            </div>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">On the TV</p>
            <p className="mt-1 text-xs text-muted">
              Today&apos;s events, RSVP counts and active notices rotate on the Hub
              display automatically.
            </p>
            <Link
              href="/tv"
              className="mt-2 inline-block text-xs font-medium text-hub-blue hover:underline"
            >
              Open display mode →
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
