import Link from "next/link";
import { ArrowRight, ShieldCheck, UserPlus, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Stat,
} from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import type { Profile, ShowcaseProject } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin" };

export default async function AdminPage() {
  const { supabase } = await requireAdmin();

  const [peopleRes, pendingRes, bookingsRes, loansRes, visitorsRes, auditRes] = await Promise.all([
    supabase.from("profiles").select("id, role, is_blocked"),
    supabase
      .from("showcase_projects")
      .select("id, title, team_name, summary, category, created_at, status, owner:profiles!showcase_projects_owner_id_fkey(full_name)")
      .eq("status", "pending")
      .order("created_at"),
    supabase.from("bookings").select("id, status").in("status", ["booked", "checked_in"]),
    supabase.from("loans").select("id, status").in("status", ["open", "overdue"]),
    supabase.from("visitors").select("id, time_out").is("time_out", null),
    supabase
      .from("audit_log")
      .select("id, action, entity, created_at, actor_id")
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const people = (peopleRes.data ?? []) as Array<Pick<Profile, "id" | "role" | "is_blocked">>;
  const pending = (pendingRes.data ?? []) as unknown as Array<
    Pick<ShowcaseProject, "id" | "title" | "team_name" | "summary" | "category" | "created_at"> & {
      owner: { full_name: string } | null;
    }
  >;
  const audit = (auditRes.data ?? []) as Array<{
    id: number;
    action: string;
    entity: string;
    created_at: string;
  }>;

  const counts = {
    admins: people.filter((p) => p.role === "admin").length,
    staff: people.filter((p) => p.role === "staff").length,
    students: people.filter((p) => p.role === "student").length,
    blocked: people.filter((p) => p.is_blocked).length,
  };

  return (
    <div>
      <PageHeader
        eyebrow="Project 4"
        title="Administration"
        description="Accounts, approvals, spaces and the audit trail — the parts only the Innovation Lead touches."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Accounts" value={people.length} icon={<Users className="h-4 w-4" />} />
        <Stat label="Staff" value={counts.staff} hint={`${counts.admins} admin`} />
        <Stat label="Pending projects" value={pending.length} tone={pending.length ? "gold" : "neutral"} />
        <Stat
          label="Active loans"
          value={(loansRes.data ?? []).length}
          hint={`${(bookingsRes.data ?? []).length} bookings live`}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Projects awaiting review"
              subtitle="Nothing goes public until you approve it"
              action={<Badge tone={pending.length ? "gold" : "green"}>{pending.length}</Badge>}
            />
            {pending.length === 0 ? (
              <EmptyState title="Nothing to review" description="All submissions have been handled." />
            ) : (
              <ul className="divide-y divide-line">
                {pending.map((project) => (
                  <li key={project.id} className="px-4 py-3 sm:px-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{project.title}</p>
                        <p className="truncate text-xs text-muted">
                          {project.team_name} · {project.category} · submitted{" "}
                          {formatDate(project.created_at)}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs text-muted">{project.summary}</p>
                      </div>
                      <Link
                        href={`/admin/showcase/${project.id}`}
                        className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:bg-canvas"
                      >
                        Review
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Recent activity"
              subtitle="Every sensitive change is recorded"
              action={
                <Link href="/admin/audit" className="text-xs font-medium text-hub-blue hover:underline">
                  Full log
                </Link>
              }
            />
            {audit.length === 0 ? (
              <EmptyState title="No activity yet" />
            ) : (
              <ul className="divide-y divide-line">
                {audit.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs sm:px-5">
                    <span className="text-ink">
                      <span className="font-medium capitalize">{entry.action}</span>{" "}
                      <span className="text-muted">{entry.entity.replace("_", " ")}</span>
                    </span>
                    <span className="text-muted">{formatDate(entry.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Manage" />
            <ul className="divide-y divide-line">
              {[
                {
                  href: "/admin/people",
                  title: "People & roles",
                  body: `${people.length} accounts · ${counts.blocked} blocked`,
                  icon: <UserPlus className="h-4 w-4" />,
                },
                {
                  href: "/admin/spaces",
                  title: "Spaces",
                  body: "Rooms, desks, capacity and approval rules",
                  icon: <ArrowRight className="h-4 w-4" />,
                },
                {
                  href: "/admin/display",
                  title: "Hub TV",
                  body: "Device key and full-screen link",
                  icon: <ShieldCheck className="h-4 w-4" />,
                },
                {
                  href: "/admin/audit",
                  title: "Audit log",
                  body: "Who changed what, and when",
                  icon: <ShieldCheck className="h-4 w-4" />,
                },
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-canvas sm:px-5"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-hub-blue-soft text-hub-blue">
                      {item.icon}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink">{item.title}</span>
                      <span className="block truncate text-xs text-muted">{item.body}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
              Visitors inside now
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {(visitorsRes.data ?? []).length}
            </p>
            <Link href="/reception" className="mt-1 inline-block text-xs font-medium text-hub-blue hover:underline">
              Open reception →
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
