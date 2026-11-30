import Image from "next/image";
import { cn } from "@/lib/utils";

export function HubMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn("h-9 w-9 shrink-0", className)}
      role="img"
      aria-label="One Hub logo"
    >
      <rect width="32" height="32" rx="9" fill="var(--color-hub-blue)" />
      <path
        d="M10 8v16M22 8v16M10 16h12"
        fill="none"
        stroke="white"
        strokeLinecap="round"
        strokeWidth="2.5"
      />
      <circle cx="16" cy="16" r="2.5" fill="var(--color-hub-gold)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn("relative block h-9 w-9 shrink-0", className)}
      role="img"
      aria-label="University of Zimbabwe crest"
    >
      <Image
        src="/university-of-zimbabwe-logo.png"
        alt=""
        fill
        sizes="48px"
        className="object-contain"
      />
    </span>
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
