import { cn } from "@/lib/utils";

/**
 * Hub mark. Gold ring around a green core: reads correctly at 24px in the
 * header and at 400px on a poster.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-label="Innovation Hub"
      className={cn("h-9 w-9", className)}
    >
      <circle cx="24" cy="24" r="22" fill="#0B6E4F" />
      <circle cx="24" cy="24" r="15.5" fill="none" stroke="#C9A227" strokeWidth="3" />
      <path
        d="M24 14v20M14 24h20"
        stroke="#C9A227"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <Logo />
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-semibold tracking-tight text-ink">
            One Hub
          </span>
          <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
            UZ Innovation Hub
          </span>
        </span>
      )}
    </span>
  );
}
