"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  DoorOpen,
  Megaphone,
  Sparkles,
  TriangleAlert,
  UserMinus,
  WifiOff,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface FeedEvent {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  venue: string | null;
  category: string | null;
}

interface Feed {
  generated_at: string;
  hub_date: string;
  events_today: FeedEvent[];
  next_event: { id: string; title: string; starts_at: string; venue: string | null } | null;
  notices: Array<{ id: string; title: string; body: string | null; severity: string }>;
  rooms: Array<{
    name: string;
    slug: string;
    kind: string;
    capacity: number;
    busy_until: string | null;
    next_at: string | null;
  }>;
  todays_bookings: Array<{
    resource: string;
    starts_at: string;
    ends_at: string;
    booker: string;
    purpose: string;
    status: string;
  }>;
  overdue_assets: Array<{ name: string; code: string; borrower: string; due_at: string }>;
  staff_away: Array<{ name: string; state: string; until: string | null }>;
  featured_project: {
    id: string;
    title: string;
    team_name: string;
    summary: string;
    category: string;
    media_url: string | null;
  } | null;
}

const SLIDE_MS = 14_000;
const POLL_MS = 20_000;

function time(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Harare",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

function countdown(value: string) {
  const mins = Math.round((new Date(value).getTime() - Date.now()) / 60_000);
  if (mins <= 0) return "now";
  if (mins < 60) return `in ${mins} min`;
  return `in ${Math.floor(mins / 60)} h ${mins % 60} min`;
}

const STATE_LABEL: Record<string, string> = {
  out: "Out",
  on_leave: "On leave",
  wfh: "Working from home",
};

export function TvDisplay({ token }: { token: string }) {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clock, setClock] = useState<string>("");
  const [slide, setSlide] = useState(0);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/tv/feed?key=${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      if (response.status === 401) {
        setError("Display not authorised");
        return;
      }
      if (!response.ok) {
        // Keep the last good slide rather than blanking the wall.
        setError("reconnecting");
        return;
      }
      setFeed((await response.json()) as Feed);
      setError(null);
    } catch {
      setError("reconnecting");
    }
  }, [token]);

  useEffect(() => {
    // Defer the first fetch by a tick so the effect body itself never calls
    // setState synchronously; the interval owns all later updates.
    const kick = setTimeout(load, 0);
    const poll = setInterval(load, POLL_MS);
    return () => {
      clearTimeout(kick);
      clearInterval(poll);
    };
  }, [load]);

  useEffect(() => {
    const tick = () => {
      setClock(
        new Intl.DateTimeFormat("en-GB", {
          timeZone: "Africa/Harare",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).format(new Date()),
      );
    };
    const kick = setTimeout(tick, 0);
    const timer = setInterval(tick, 15_000);
    return () => {
      clearTimeout(kick);
      clearInterval(timer);
    };
  }, []);

  const slides = useMemo(() => {
    if (!feed) return [];
    const list: Array<{ key: string; icon: React.ReactNode; title: string; body: React.ReactNode }> = [];

    list.push({
      key: "events",
      icon: <CalendarDays className="h-7 w-7" />,
      title: "Today at the Hub",
      body: feed.events_today.length ? (
        <ul className="space-y-4">
          {feed.events_today.slice(0, 4).map((event) => (
            <li key={event.id} className="flex items-baseline gap-5">
              <span className="w-24 shrink-0 text-3xl font-semibold tabular-nums text-hub-gold">
                {time(event.starts_at)}
              </span>
              <span className="min-w-0">
                <span className="block text-3xl font-medium leading-tight text-white">
                  {event.title}
                </span>
                <span className="text-lg text-white/60">
                  {event.venue ?? "Hub"}
                  {event.category ? ` · ${event.category}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-3xl text-white/70">Nothing scheduled today. The rooms are open.</p>
      ),
    });

    if (feed.notices.length) {
      list.push({
        key: "notices",
        icon: <Megaphone className="h-7 w-7" />,
        title: "Noticeboard",
        body: (
          <ul className="space-y-5">
            {feed.notices.slice(0, 3).map((notice) => (
              <li key={notice.id} className="border-l-4 border-hub-gold pl-5">
                <p className="text-3xl font-semibold text-white">{notice.title}</p>
                {notice.body && <p className="mt-1 text-xl text-white/70">{notice.body}</p>}
              </li>
            ))}
          </ul>
        ),
      });
    }

    list.push({
      key: "rooms",
      icon: <DoorOpen className="h-7 w-7" />,
      title: "Rooms right now",
      body: (
        <div className="grid grid-cols-2 gap-4">
          {feed.rooms.map((room) => (
            <div
              key={room.slug}
              className={cn(
                "rounded-2xl border p-5",
                room.busy_until
                  ? "border-hub-gold/40 bg-hub-gold/10"
                  : "border-white/15 bg-white/5",
              )}
            >
              <p className="text-2xl font-semibold text-white">{room.name}</p>
              <p className="mt-1 text-lg text-white/70">
                {room.busy_until
                  ? `In use until ${time(room.busy_until)}`
                  : room.next_at
                    ? `Free · next booking ${time(room.next_at)}`
                    : "Free all day"}
              </p>
            </div>
          ))}
        </div>
      ),
    });

    if (feed.overdue_assets.length) {
      list.push({
        key: "assets",
        icon: <TriangleAlert className="h-7 w-7" />,
        title: "Overdue equipment",
        body: (
          <ul className="space-y-4">
            {feed.overdue_assets.slice(0, 4).map((asset) => (
              <li key={asset.code} className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
                <span className="text-3xl font-medium text-white">{asset.name}</span>
                <span className="text-xl text-hub-gold">
                  {asset.borrower} · due {time(asset.due_at)}
                </span>
              </li>
            ))}
          </ul>
        ),
      });
    }

    if (feed.staff_away.length) {
      list.push({
        key: "away",
        icon: <UserMinus className="h-7 w-7" />,
        title: "Who is not in",
        body: (
          <ul className="grid grid-cols-2 gap-x-8 gap-y-3">
            {feed.staff_away.slice(0, 6).map((person) => (
              <li key={person.name} className="flex items-baseline justify-between gap-3">
                <span className="text-2xl text-white">{person.name}</span>
                <span className="text-lg text-white/60">
                  {STATE_LABEL[person.state] ?? person.state}
                  {person.until ? ` until ${time(person.until)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        ),
      });
    }

    if (feed.featured_project) {
      list.push({
        key: "project",
        icon: <Sparkles className="h-7 w-7" />,
        title: "Project of the month",
        body: (
          <div>
            <p className="text-4xl font-semibold text-white">{feed.featured_project.title}</p>
            <p className="mt-1 text-xl text-hub-gold">{feed.featured_project.team_name}</p>
            <p className="mt-4 max-w-4xl text-2xl leading-snug text-white/75">
              {feed.featured_project.summary}
            </p>
          </div>
        ),
      });
    }

    return list;
  }, [feed]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setSlide((current) => (current + 1) % slides.length);
    }, SLIDE_MS);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (error === "Display not authorised") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-hub-green-dark px-6 text-center text-white">
        <WifiOff className="h-10 w-10 text-hub-gold" />
        <h1 className="text-2xl font-semibold">Display not authorised</h1>
        <p className="max-w-md text-sm text-white/60">
          This screen needs a valid device key. Add one in Admin → Display, then open
          <code className="mx-1 rounded bg-white/10 px-1.5 py-0.5">/tv?key=…</code>.
        </p>
      </main>
    );
  }

  const current = slides[slide % Math.max(slides.length, 1)];
  const nextEvent = feed?.next_event;

  return (
    <main className="flex min-h-dvh flex-col bg-hub-green-dark text-white">
      <header className="flex items-center justify-between gap-6 px-10 py-6">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20">
            <span className="h-5 w-5 rounded-full border-[3px] border-hub-gold" />
          </span>
          <div>
            <p className="text-lg font-semibold tracking-tight">Innovation Hub</p>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">
              University of Zimbabwe
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-4xl font-semibold tabular-nums">{clock}</p>
          <p className="text-xs uppercase tracking-[0.18em] text-white/50">Harare</p>
        </div>
      </header>

      <div className="flex flex-1 flex-col justify-center px-10 pb-6">
        {current ? (
          <section key={current.key} className="animate-[fade_600ms_ease-in-out]">
            <div className="mb-6 flex items-center gap-3 text-hub-gold">
              {current.icon}
              <h2 className="text-sm font-semibold uppercase tracking-[0.2em]">
                {current.title}
              </h2>
            </div>
            {current.body}
          </section>
        ) : (
          <p className="text-2xl text-white/60">Loading the Hub…</p>
        )}
      </div>

      <footer className="flex items-center justify-between gap-6 border-t border-white/10 px-10 py-5 text-sm">
        <div className="flex items-center gap-2 text-white/60">
          <span
            className={cn(
              "h-2 w-2 rounded-full",
              error === "reconnecting" ? "bg-hub-gold" : "bg-emerald-400",
            )}
          />
          {error === "reconnecting" ? "Reconnecting…" : "Live"}
        </div>

        {nextEvent ? (
          <p className="text-white/70">
            Next: <span className="text-white">{nextEvent.title}</span> ·{" "}
            <span className="text-hub-gold">{countdown(nextEvent.starts_at)}</span>
          </p>
        ) : (
          <p className="text-white/40">No upcoming events</p>
        )}

        <div className="flex gap-1.5">
          {slides.map((item, index) => (
            <span
              key={item.key}
              className={cn(
                "h-1.5 rounded-full transition-all",
                index === slide % Math.max(slides.length, 1)
                  ? "w-6 bg-hub-gold"
                  : "w-1.5 bg-white/25",
              )}
            />
          ))}
        </div>
      </footer>
    </main>
  );
}
