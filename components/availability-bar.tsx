import { cn, formatTime } from "@/lib/utils";

export interface BarBooking {
  id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  user_id?: string;
}

/**
 * A day at a glance: one thin bar per room, booked blocks positioned by time.
 * Reads correctly on a 360px phone and is the primary way staff scan for gaps.
 */
export function AvailabilityBar({
  date,
  bookings,
  openHour = 7,
  closeHour = 20,
  currentUserId,
  showTicks = false,
  className,
}: {
  date: string;
  bookings: BarBooking[];
  openHour?: number;
  closeHour?: number;
  currentUserId?: string;
  showTicks?: boolean;
  className?: string;
}) {
  const windowStart = new Date(`${date}T${String(openHour).padStart(2, "0")}:00:00+02:00`).getTime();
  const windowEnd = new Date(`${date}T${String(closeHour).padStart(2, "0")}:00:00+02:00`).getTime();
  const span = windowEnd - windowStart;

  const blocks = bookings
    .filter((b) => b.status === "booked" || b.status === "checked_in" || b.status === "pending")
    .map((b) => {
      const start = Math.max(new Date(b.starts_at).getTime(), windowStart);
      const end = Math.min(new Date(b.ends_at).getTime(), windowEnd);
      if (end <= start) return null;
      return {
        ...b,
        left: ((start - windowStart) / span) * 100,
        width: Math.max(((end - start) / span) * 100, 1.2),
        mine: currentUserId ? b.user_id === currentUserId : false,
      };
    })
    .filter((b): b is NonNullable<typeof b> => b !== null);

  return (
    <div className={cn("w-full", className)}>
      <div
        className="relative h-3 w-full overflow-hidden rounded-full bg-hub-green-soft ring-1 ring-inset ring-hub-green/10"
        role="img"
        aria-label={`${bookings.length} bookings between ${openHour}:00 and ${closeHour}:00`}
      >
        {blocks.map((block) => (
          <span
            key={block.id}
            title={`${formatTime(block.starts_at)}–${formatTime(block.ends_at)}`}
            className={cn(
              "absolute inset-y-0 rounded-[3px]",
              block.status === "checked_in" && "bg-hub-green",
              block.status === "booked" && "bg-hub-gold",
              block.status === "pending" && "bg-hub-gold/50",
              block.mine && "ring-2 ring-inset ring-hub-green-dark",
            )}
            style={{ left: `${block.left}%`, width: `${block.width}%` }}
          />
        ))}
      </div>

      {showTicks && (
        <div className="mt-1 flex justify-between text-[10px] tabular-nums text-muted">
          <span>{String(openHour).padStart(2, "0")}:00</span>
          <span>{String(Math.round((openHour + closeHour) / 2)).padStart(2, "0")}:00</span>
          <span>{String(closeHour).padStart(2, "0")}:00</span>
        </div>
      )}
    </div>
  );
}
