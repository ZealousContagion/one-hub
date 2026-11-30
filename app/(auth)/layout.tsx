import Link from "next/link";
import { HubMark } from "@/components/logo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-hub-blue p-10 text-white lg:flex lg:flex-col">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full border-[28px] border-hub-gold/25"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-hub-blue-dark"
        />

        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20">
            <HubMark className="h-7 w-7" />
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight">One Hub</p>
            <p className="text-[11px] uppercase tracking-[0.16em] text-white/60">
              University of Zimbabwe
            </p>
          </div>
        </div>

        <div className="relative mt-auto max-w-md">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight">
            One login for the whole Innovation Hub.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-white/75">
            Book a room without double-booking it, track who has the projector,
            see which events are on today, and know who is in the building — from
            one account.
          </p>

          <ul className="mt-7 space-y-2.5 text-sm text-white/85">
            {[
              "Rooms and hot desks, never double-booked",
              "Equipment in and out with a full history",
              "Events and notices on the Hub TV",
              "Reception knows who is free right now",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-hub-gold" />
                {line}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative mt-10 text-[11px] text-white/45">
          Research, Innovation and Industrialisation Directorate
        </p>
      </div>

      {/* Form panel */}
      <div className="flex min-h-dvh flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link href="/" className="flex items-center gap-2.5">
              <HubMark />
              <span className="text-sm font-semibold">One Hub</span>
            </Link>
            <span className="text-[11px] text-muted">UZ Innovation Hub</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
