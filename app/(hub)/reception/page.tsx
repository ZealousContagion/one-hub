import Link from "next/link";
import { Clock, LogOut, Search, UserCheck, Users } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Alert,
  Avatar,
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Stat,
} from "@/components/ui/primitives";
import { formatTime, minutesBetween } from "@/lib/utils";
import type { Profile, StaffState, StaffStatus, Visitor } from "@/lib/types";
import { checkInVisitor, checkOutVisitor, setStaffStatus } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reception" };

const STATE_META: Record<StaffState, { label: string; tone: "green" | "gold" | "neutral" | "red" }> = {
  in_office: { label: "In office", tone: "green" },
  in_meeting: { label: "In a meeting", tone: "gold" },
  wfh: { label: "Working from home", tone: "neutral" },
  out: { label: "Out", tone: "neutral" },
  on_leave: { label: "On leave", tone: "red" },
};

export default async function ReceptionPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    error?: string;
    updated?: string;
    checkedin?: string;
    checkedout?: string;
  }>;
}) {
  const query = await searchParams;
  const { profile, supabase } = await requireStaff();
  const search = (query.q ?? "").trim().toLowerCase();

  const [peopleRes, statusRes, visitorsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, role, is_blocked")
      .in("role", ["staff", "admin", "student"])
      .eq("is_blocked", false)
      .order("full_name"),
    supabase.from("staff_status").select("*"),
    supabase
      .from("visitors")
      .select("id, full_name, phone, purpose, time_in, time_out, host_user_id, host:profiles!visitors_host_user_id_fkey(full_name)")
      .is("time_out", null)
      .order("time_in", { ascending: false }),
  ]);

  const people = (peopleRes.data ?? []) as Profile[];
  const statuses = (statusRes.data ?? []) as StaffStatus[];
  const visitors = (visitorsRes.data ?? []) as unknown as Array<
    Visitor & { host: { full_name: string } | null }
  >;

  const statusByUser = new Map(statuses.map((status) => [status.user_id, status]));
  const staff = people.filter((person) => person.role === "staff" || person.role === "admin");
  const filtered = search
    ? staff.filter(
        (person) =>
          person.full_name.toLowerCase().includes(search) ||
          person.email.toLowerCase().includes(search),
      )
    : staff;

  const myStatus = statusByUser.get(profile.id);
  const inOffice = staff.filter((person) => statusByUser.get(person.id)?.state === "in_office").length;
  const away = staff.filter((person) => {
    const state = statusByUser.get(person.id)?.state;
    return state === "out" || state === "on_leave";
  }).length;

  return (
    <div>
      <PageHeader
        eyebrow="Project 2"
        title="Reception"
        description="Who is in the building, who is free, and who came to see them."
      />

      {query.error && (
        <div className="mb-4">
          <Alert tone="red">{query.error}</Alert>
        </div>
      )}
      {query.checkedin && (
        <div className="mb-4">
          <Alert tone="green" title="Visitor checked in">
            Their host has been notified that they are here.
          </Alert>
        </div>
      )}
      {query.checkedout && (
        <div className="mb-4">
          <Alert tone="green">Visitor checked out.</Alert>
        </div>
      )}
      {query.updated && (
        <div className="mb-4">
          <Alert tone="green">Your status is updated.</Alert>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="In office" value={inOffice} tone="green" icon={<UserCheck className="h-4 w-4" />} />
        <Stat label="Away" value={away} tone="red" icon={<Users className="h-4 w-4" />} />
        <Stat label="Visitors inside" value={visitors.length} icon={<Users className="h-4 w-4" />} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Staff status"
              subtitle="Tap a name to see the full detail"
              action={
                <form className="flex items-center gap-2" action="/reception" method="get">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                    <input
                      name="q"
                      defaultValue={query.q ?? ""}
                      placeholder="Find a person"
                      className="h-9 w-40 rounded-[var(--radius-control)] border border-line bg-surface pl-8 pr-2 text-xs focus:border-hub-blue focus:outline-none"
                    />
                  </div>
                </form>
              }
            />

            {filtered.length === 0 ? (
              <EmptyState title="No match" description="Try a different name or clear the search." />
            ) : (
              <ul className="divide-y divide-line">
                {filtered.map((person) => {
                  const status = statusByUser.get(person.id);
                  const meta = status ? STATE_META[status.state] : null;
                  const until = status?.busy_until ?? status?.free_until;
                  const expired = until ? new Date(until) < new Date() : false;

                  return (
                    <li key={person.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                      <Avatar name={person.full_name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">
                          {person.full_name}
                          {person.id === profile.id && (
                            <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-hub-blue">
                              you
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {status?.note
                            ? status.note
                            : until && !expired
                              ? `${status?.state === "in_meeting" ? "Busy" : "Free"} until ${formatTime(until)}`
                              : person.role === "admin"
                                ? "Innovation Lead"
                                : "Staff"}
                        </p>
                      </div>
                      {meta ? (
                        <Badge tone={expired ? "neutral" : meta.tone}>{meta.label}</Badge>
                      ) : (
                        <Badge>No status</Badge>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Visitors inside"
              subtitle="Checked in and not yet out"
              action={<Badge tone={visitors.length ? "gold" : "green"}>{visitors.length}</Badge>}
            />
            {visitors.length === 0 ? (
              <EmptyState title="Nobody waiting" description="Check a visitor in from the form on the right." />
            ) : (
              <ul className="divide-y divide-line">
                {visitors.map((visitor) => {
                  const mins = minutesBetween(new Date(visitor.time_in), new Date());
                  return (
                    <li key={visitor.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                      <Avatar name={visitor.full_name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{visitor.full_name}</p>
                        <p className="truncate text-xs text-muted">
                          {visitor.purpose}
                          {visitor.host?.full_name ? ` · seeing ${visitor.host.full_name}` : ""}
                        </p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted">
                          <Clock className="h-3 w-3" /> in at {formatTime(visitor.time_in)} · {mins} min
                        </p>
                      </div>
                      <form action={checkOutVisitor}>
                        <input type="hidden" name="visitor_id" value={visitor.id} />
                        <SubmitButton size="sm" variant="secondary" pendingLabel="…">
                          <LogOut className="h-3.5 w-3.5" /> Out
                        </SubmitButton>
                      </form>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Check a visitor in" subtitle="Takes about 20 seconds" />
            <form action={checkInVisitor} className="space-y-3 px-4 py-4 sm:px-5">
              <Field label="Visitor name" htmlFor="full_name">
                <Input id="full_name" name="full_name" placeholder="Tendai Moyo" required minLength={2} autoFocus />
              </Field>
              <Field label="Phone" htmlFor="phone" hint="Optional">
                <Input id="phone" name="phone" inputMode="tel" placeholder="0771 234 567" />
              </Field>
              <Field label="Here to see" htmlFor="host">
                <Select id="host" name="host" defaultValue="">
                  <option value="">Not sure yet</option>
                  {people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.full_name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Purpose" htmlFor="purpose">
                <Input id="purpose" name="purpose" placeholder="Meeting about the heritage app" required minLength={2} />
              </Field>
              <SubmitButton className="w-full" pendingLabel="Checking in…">
                Check in visitor
              </SubmitButton>
            </form>
          </Card>

          <Card>
            <CardHeader title="My status" subtitle="What visitors are told about you" />
            <form action={setStaffStatus} className="space-y-3 px-4 py-4 sm:px-5">
              <Field label="Status" htmlFor="state">
                <Select id="state" name="state" defaultValue={myStatus?.state ?? "in_office"}>
                  <option value="in_office">In office</option>
                  <option value="in_meeting">In a meeting</option>
                  <option value="wfh">Working from home</option>
                  <option value="out">Out</option>
                  <option value="on_leave">On leave</option>
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Free until" htmlFor="free_until" hint="If in office">
                  <Input id="free_until" name="free_until" type="time" defaultValue="11:00" />
                </Field>
                <Field label="Busy until" htmlFor="busy_until" hint="If in a meeting">
                  <Input id="busy_until" name="busy_until" type="time" defaultValue="14:00" />
                </Field>
              </div>
              <Field label="Note" htmlFor="note" hint="Optional, e.g. “At the Maker Lab”">
                <Input id="note" name="note" placeholder="At the Maker Lab" />
              </Field>
              <SubmitButton className="w-full" variant="secondary" pendingLabel="Saving…">
                Update my status
              </SubmitButton>
            </form>
          </Card>

          <p className="px-1 text-[11px] text-muted">
            Visitor records are visible to staff only. <Link href="/admin/audit" className="underline">Every check-in is audited.</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
