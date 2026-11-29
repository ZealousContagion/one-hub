import Link from "next/link";
import { CalendarDays, Megaphone, Plus, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import {
  formatDate,
  formatTimeRange,
  hubToday,
  relativeDayLabel,
} from "@/lib/utils";
import type { HubEvent, Notice } from "@/lib/types";
import { deactivateNotice, postNotice } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Events" };

type Tab = "today" | "upcoming" | "past";

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; created?: string; deleted?: string; noticed?: string }>;
}) {
  const query = await searchParams;
  const { profile, supabase } = await requireUser();
  const isStaff = profile.role === "staff" || profile.role === "admin";
  const tab: Tab = query.tab === "upcoming" || query.tab === "past" ? query.tab : "today";

  const today = hubToday();
  const dayStart = `${today}T00:00:00+02:00`;
  const dayEnd = `${today}T23:59:59+02:00`;
  const nowIso = new Date().toISOString();

  let request = supabase.from("events").select("*").eq("is_published", true).order("starts_at");

  if (tab === "today") {
    request = request.gte("starts_at", dayStart).lte("starts_at", dayEnd);
  } else if (tab === "upcoming") {
    request = request.gt("starts_at", dayEnd).order("starts_at");
  } else {
    request = request.lt("starts_at", dayStart).order("starts_at", { ascending: false });
  }

  const [eventsRes, rsvpsRes, noticesRes] = await Promise.all([
    request,
    supabase.from("event_rsvps").select("event_id, user_id, status"),
    supabase
      .from("notices")
      .select("*")
      .eq("is_active", true)
      .lte("starts_at", nowIso)
      .order("starts_at", { ascending: false }),
  ]);

  const events = (eventsRes.data ?? []) as HubEvent[];
  const rsvps = (rsvpsRes.data ?? []) as Array<{ event_id: string; user_id: string }>;
  const notices = (noticesRes.data ?? []) as Notice[];

  const countByEvent = new Map<string, number>();
  const mine = new Set<string>();
  for (const rsvp of rsvps) {
    countByEvent.set(rsvp.event_id, (countByEvent.get(rsvp.event_id) ?? 0) + 1);
    if (rsvp.user_id === profile.id) mine.add(rsvp.event_id);
  }

  const tabs: Array<{ key: Tab; label: string }> = [
    { key: "today", label: "Today" },
    { key: "upcoming", label: "Upcoming" },
    { key: "past", label: "Past" },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Project 3"
        title="Events & notices"
        description="What is on, who is coming, and what everyone needs to know right now."
        action={
          isStaff ? (
            <ButtonLink href="/events/new">
              <Plus className="h-4 w-4" /> New event
            </ButtonLink>
          ) : undefined
        }
      />

      {query.created && (
        <div className="mb-4">
          <Alert tone="green">Event published. It is already on the TV.</Alert>
        </div>
      )}
      {query.deleted && (
        <div className="mb-4">
          <Alert tone="gold">Event removed.</Alert>
        </div>
      )}
      {query.noticed && (
        <div className="mb-4">
          <Alert tone="green">Noticeboard updated.</Alert>
        </div>
      )}

      <div className="mb-4 flex items-center gap-1.5">
        {tabs.map((item) => (
          <Link
            key={item.key}
            href={`/events?tab=${item.key}`}
            className={
              tab === item.key
                ? "rounded-full bg-hub-blue px-3.5 py-2 text-xs font-medium text-white"
                : "rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-medium text-muted hover:text-ink"
            }
          >
            {item.label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          {events.length === 0 ? (
            <Card>
              <EmptyState
                icon={<CalendarDays className="h-6 w-6" />}
                title={tab === "today" ? "Nothing on today" : `No ${tab} events`}
                description={
                  isStaff
                    ? "Add an event and it appears here and on the Hub TV immediately."
                    : "Check the upcoming tab, or ask staff to add it."
                }
              />
            </Card>
          ) : (
            events.map((event) => {
              const count = countByEvent.get(event.id) ?? 0;
              const going = mine.has(event.id);
              return (
                <Card key={event.id} className="overflow-hidden">
                  <Link href={`/events/${event.id}`} className="block p-4 hover:bg-canvas sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone="gold">{relativeDayLabel(event.starts_at.slice(0, 10))}</Badge>
                          {event.category && <Badge>{event.category}</Badge>}
                          {going && <Badge tone="green">You&apos;re going</Badge>}
                        </div>
                        <p className="mt-2 text-base font-semibold text-ink">{event.title}</p>
                        <p className="mt-1 text-xs text-muted">
                          {formatTimeRange(event.starts_at, event.ends_at)}
                          {event.venue ? ` · ${event.venue}` : ""}
                        </p>
                        {event.description && (
                          <p className="mt-2 line-clamp-2 text-sm text-muted">{event.description}</p>
                        )}
                      </div>
                      {event.poster_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={event.poster_url}
                          alt=""
                          className="h-16 w-16 shrink-0 rounded-[10px] object-cover"
                        />
                      )}
                    </div>
                  </Link>
                  <div className="flex items-center justify-between border-t border-line px-4 py-2.5 sm:px-5">
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                      <Users className="h-3.5 w-3.5" />
                      {count} going
                    </span>
                    <Link
                      href={`/events/${event.id}`}
                      className="inline-flex h-9 items-center rounded-[var(--radius-control)] border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-canvas"
                    >
                      View &amp; RSVP
                    </Link>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Noticeboard"
              subtitle="Shown at the top of the Hub home and on the TV"
              action={<Megaphone className="h-4 w-4 text-muted" />}
            />
            {notices.length === 0 ? (
              <EmptyState title="No active notices" description="Post one when the wifi drops." />
            ) : (
              <ul className="divide-y divide-line">
                {notices.map((notice) => (
                  <li key={notice.id} className="px-4 py-3 sm:px-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Badge
                            tone={
                              notice.severity === "critical"
                                ? "red"
                                : notice.severity === "warning"
                                  ? "gold"
                                  : "neutral"
                            }
                          >
                            {notice.severity}
                          </Badge>
                          <p className="truncate text-sm font-medium">{notice.title}</p>
                        </div>
                        {notice.body && <p className="mt-1 text-xs text-muted">{notice.body}</p>}
                        <p className="mt-1 text-[10px] text-muted">
                          posted {formatDate(notice.starts_at)}
                          {notice.expires_at ? ` · expires ${formatDate(notice.expires_at)}` : ""}
                        </p>
                      </div>
                      {isStaff && (
                        <form action={deactivateNotice}>
                          <input type="hidden" name="notice_id" value={notice.id} />
                          <SubmitButton size="sm" variant="ghost" pendingLabel="…">
                            Hide
                          </SubmitButton>
                        </form>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {isStaff && (
            <Card>
              <CardHeader title="Post a notice" subtitle="Staff only" />
              <form action={postNotice} className="space-y-3 px-4 py-4 sm:px-5">
                <Field label="Title" htmlFor="notice_title">
                  <Input id="notice_title" name="title" placeholder="WiFi down" required minLength={3} />
                </Field>
                <Field label="Details" htmlFor="notice_body">
                  <Textarea id="notice_body" name="body" placeholder="Back by 14:00. Use the mobile hotspot." />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Severity" htmlFor="severity">
                    <Select id="severity" name="severity" defaultValue="info">
                      <option value="info">Info</option>
                      <option value="warning">Warning</option>
                      <option value="critical">Critical</option>
                    </Select>
                  </Field>
                  <Field label="Expires" htmlFor="expires_on" hint="Optional">
                    <Input id="expires_on" name="expires_on" type="date" min={today} />
                  </Field>
                </div>
                <SubmitButton className="w-full" pendingLabel="Posting…">
                  Post to noticeboard
                </SubmitButton>
              </form>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
