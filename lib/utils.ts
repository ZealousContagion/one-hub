import { HUB_TIMEZONE } from "@/lib/env";

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/**
 * Zimbabwe has used a fixed UTC+2 offset with no daylight saving since 1903,
 * so hub-local wall-clock time can be converted exactly without a tz library.
 */
export const HUB_UTC_OFFSET = "+02:00";

export function toHubDateString(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: HUB_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function hubToday(): string {
  return toHubDateString(new Date());
}

/** "2026-11-29" + "10:30" -> exact UTC instant for Harare wall time. */
export function fromHubDateTime(date: string, time: string): Date {
  const value = new Date(`${date}T${time.length === 5 ? time : "00:00"}:00${HUB_UTC_OFFSET}`);
  if (Number.isNaN(value.getTime())) {
    throw new Error(`Invalid date/time: ${date} ${time}`);
  }
  return value;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00${HUB_UTC_OFFSET}`);
  d.setUTCDate(d.getUTCDate() + days);
  return toHubDateString(d);
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

export function minutesBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 60_000);
}

export function formatTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: HUB_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: HUB_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function formatDateLong(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: HUB_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | Date): string {
  return `${formatDate(value)} · ${formatTime(value)}`;
}

export function formatTimeRange(start: string | Date, end: string | Date): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

export function relativeDayLabel(dateString: string): string {
  const today = hubToday();
  if (dateString === today) return "Today";
  if (dateString === addDays(today, 1)) return "Tomorrow";
  if (dateString === addDays(today, -1)) return "Yesterday";
  return formatDate(fromHubDateTime(dateString, "12:00"));
}

export function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function relativeFuture(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const mins = minutesBetween(new Date(), date);
  if (mins <= 0) return "now";
  if (mins < 60) return `in ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `in ${hours} h`;
  return `in ${Math.floor(hours / 24)} d`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
