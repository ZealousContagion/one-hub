import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn, initials } from "@/lib/utils";
import type { BookingStatus } from "@/lib/types";

/* ------------------------------------------------------------------ Button */

type Variant = "primary" | "secondary" | "ghost" | "danger" | "gold";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-hub-blue text-white hover:bg-hub-blue-dark active:bg-hub-blue-dark disabled:bg-hub-blue/50",
  secondary:
    "border border-line bg-surface text-ink hover:bg-canvas active:bg-line/60",
  ghost: "text-ink hover:bg-hub-blue-soft",
  danger: "bg-bad text-white hover:bg-bad/90",
  gold: "bg-hub-gold text-ink hover:brightness-95",
};

const SIZES: Record<Size, string> = {
  sm: "h-9 px-3 text-sm gap-1.5",
  md: "h-11 px-4 text-sm gap-2",
  lg: "h-12 px-5 text-base gap-2",
};

const BASE =
  "inline-flex items-center justify-center rounded-[var(--radius-control)] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 select-none";

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return (
    <button
      className={cn(BASE, VARIANTS[variant], SIZES[size], className)}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return (
    <Link
      className={cn(BASE, VARIANTS[variant], SIZES[size], className)}
      {...props}
    />
  );
}

/* -------------------------------------------------------------------- Card */

export function Card({
  className,
  children,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-card)] border border-line bg-surface",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5",
        className,
      )}
    >
      <div className="min-w-0">
        <h2 className="truncate text-sm font-semibold text-ink">{title}</h2>
        {subtitle && (
          <p className="mt-0.5 truncate text-xs text-muted">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ Badge */

type Tone = "neutral" | "green" | "gold" | "red" | "blue";

const TONES: Record<Tone, string> = {
  neutral: "bg-canvas text-muted border-line",
  green: "bg-ok-soft text-ok border-ok/20",
  gold: "bg-hub-gold-soft text-[#7a6112] border-hub-gold/40",
  red: "bg-bad-soft text-bad border-bad/20",
  blue: "bg-hub-blue-soft text-hub-blue border-hub-blue/20",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const BOOKING_TONES: Record<BookingStatus, Tone> = {
  pending: "gold",
  booked: "gold",
  checked_in: "green",
  completed: "neutral",
  cancelled: "neutral",
  no_show: "red",
};

const BOOKING_LABELS: Record<BookingStatus, string> = {
  pending: "Awaiting approval",
  booked: "Booked",
  checked_in: "Checked in",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No-show",
};

export function BookingStatusPill({ status }: { status: BookingStatus }) {
  return (
    <Badge tone={BOOKING_TONES[status]}>
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          status === "checked_in" && "bg-ok",
          (status === "booked" || status === "pending") && "bg-hub-gold",
          status === "no_show" && "bg-bad",
          (status === "completed" || status === "cancelled") && "bg-muted/60",
        )}
      />
      {BOOKING_LABELS[status]}
    </Badge>
  );
}

/* ------------------------------------------------------------------ Inputs */

const CONTROL =
  "w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 text-base text-ink placeholder:text-muted/70 focus:border-hub-blue focus:outline-none focus:ring-2 focus:ring-hub-blue/20 disabled:bg-canvas sm:text-sm";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(CONTROL, className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(CONTROL, "pr-8", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(CONTROL, "min-h-24", className)} {...props} />;
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-muted">{hint}</p>}
      {error && <p className="text-[11px] font-medium text-bad">{error}</p>}
    </div>
  );
}

/* ------------------------------------------------------------- Page header */

export function PageHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-hub-blue">
            <span aria-hidden className="h-[2px] w-4 rounded-full bg-hub-gold" />
            {eyebrow}
          </p>
        )}
        <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>
        )}
      </div>
      {action && (
        <div className="w-full sm:w-auto [&>a]:w-full [&>button]:w-full sm:[&>a]:w-auto sm:[&>button]:w-auto">
          {action}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------- Stats */

export function Stat({
  label,
  value,
  hint,
  tone = "neutral",
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "neutral" | "green" | "gold" | "red";
  icon?: ReactNode;
}) {
  const accent =
    tone === "green"
      ? "text-ok"
      : tone === "gold"
        ? "text-[#8a6d12]"
        : tone === "red"
          ? "text-bad"
          : "text-ink";
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
          {label}
        </p>
        {icon && <span className="text-muted">{icon}</span>}
      </div>
      <p className={cn("mt-2 text-2xl font-semibold tabular-nums", accent)}>
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

/* ------------------------------------------------------------ Empty state */

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      {icon && <div className="mb-1 text-muted/70">{icon}</div>}
      <p className="text-sm font-medium text-ink">{title}</p>
      {description && (
        <p className="max-w-sm text-xs text-muted">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ Avatar */

export function Avatar({
  name,
  size = 36,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-hub-blue-soft text-[11px] font-semibold text-hub-blue ring-1 ring-hub-blue/15",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/* ------------------------------------------------------------------- Alert */

export function Alert({
  tone = "gold",
  title,
  children,
}: {
  tone?: "gold" | "red" | "green";
  title?: string;
  children: ReactNode;
}) {
  const styles =
    tone === "red"
      ? "border-bad/25 bg-bad-soft text-bad"
      : tone === "green"
        ? "border-ok/25 bg-ok-soft text-ok"
        : "border-hub-gold/40 bg-hub-gold-soft text-[#6f5710]";
  return (
    <div className={cn("rounded-[var(--radius-control)] border px-3.5 py-3 text-sm", styles)}>
      {title && <p className="font-semibold">{title}</p>}
      <div className={title ? "mt-0.5 text-[13px] leading-relaxed" : "text-[13px] leading-relaxed"}>
        {children}
      </div>
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-line", className)} />;
}
