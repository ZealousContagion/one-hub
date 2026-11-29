import Link from "next/link";
import { LogOut, Plus } from "lucide-react";
import { Wordmark } from "@/components/logo";
import { BottomNav, SidebarNav } from "@/components/ui/nav";
import { Badge, ButtonLink } from "@/components/ui/primitives";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function HubLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireUser();

  // Cheap, self-healing sweep: the 15-minute no-show rule must hold even on a
  // plan without pg_cron.
  const supabase = await createClient();
  await supabase.rpc("mark_no_shows");

  const { count: unread } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);

  const roleLabel =
    session.profile.role === "admin"
      ? "Admin"
      : session.profile.role === "staff"
        ? "Staff"
        : session.profile.role === "student"
          ? "Student"
          : "Visitor";

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      {/* Desktop rail */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-3 py-5 lg:flex">
        <Link href="/" className="mb-6 px-2" aria-label="One Hub home">
          <Wordmark />
        </Link>

        <SidebarNav role={session.profile.role} />

        <div className="mt-auto space-y-3 pt-6">
          <ButtonLink href="/rooms" variant="secondary" size="sm" className="w-full">
            <Plus className="h-4 w-4" /> Book a room
          </ButtonLink>

          <div className="rounded-[var(--radius-control)] bg-canvas p-3">
            <p className="truncate text-[13px] font-medium text-ink">
              {session.profile.full_name}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-muted">
              {session.profile.email}
            </p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <Badge tone="blue">{roleLabel}</Badge>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-bad"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-surface/95 px-4 py-2.5 backdrop-blur lg:hidden">
          <Link href="/" aria-label="One Hub home">
            <Wordmark />
          </Link>
          <div className="flex items-center gap-2">
            {unread ? (
              <Badge tone="gold">{unread} new</Badge>
            ) : null}
            <Link
              href="/me"
              className="flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium text-ink"
            >
              {roleLabel}
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10 lg:pt-8">
          {children}
        </main>

        <footer className="hidden border-t border-line px-6 py-4 text-[11px] text-muted lg:block">
          One Hub · {new Date().getFullYear()} · University of Zimbabwe Innovation Hub ·
          Research, Innovation and Industrialisation Directorate
        </footer>
      </div>

      <BottomNav role={session.profile.role} />
    </div>
  );
}
