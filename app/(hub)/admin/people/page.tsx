import Link from "next/link";
import { ArrowLeft, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Alert,
  Avatar,
  Badge,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
} from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import type { Profile } from "@/lib/types";
import { createUser, resetUserPassword, toggleBlock, updateRole } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "People" };

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    created?: string;
    updated?: string;
    blocked?: string;
    unblocked?: string;
    reset?: string;
  }>;
}) {
  const query = await searchParams;
  const { profile: me, supabase } = await requireAdmin();

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .order("role")
    .order("full_name");

  const people = (data ?? []) as Profile[];

  return (
    <div>
      <Link
        href="/admin"
        className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Admin
      </Link>

      <PageHeader
        eyebrow="Project 4"
        title="People & roles"
        description="Accounts are created here, never by self-registration. Passwords are hashed by Supabase Auth and never stored by One Hub."
      />

      {query.error && (
        <div className="mb-4">
          <Alert tone="red">{query.error}</Alert>
        </div>
      )}
      {query.created && (
        <div className="mb-4">
          <Alert tone="green" title="Account created">
            {query.created} can now sign in with the password you set. Ask them to
            change it from their profile.
          </Alert>
        </div>
      )}
      {query.updated && (
        <div className="mb-4">
          <Alert tone="green">Role updated.</Alert>
        </div>
      )}
      {query.blocked && (
        <div className="mb-4">
          <Alert tone="gold">Account blocked. They cannot sign in or use any module.</Alert>
        </div>
      )}
      {query.unblocked && (
        <div className="mb-4">
          <Alert tone="green">Account restored.</Alert>
        </div>
      )}
      {query.reset && (
        <div className="mb-4">
          <Alert tone="green">Password reset. Give the new password to the user directly.</Alert>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Accounts"
            subtitle={`${people.length} people · ${people.filter((p) => p.is_blocked).length} blocked`}
          />
          <ul className="divide-y divide-line">
            {people.map((person) => (
              <li key={person.id} className="px-4 py-3 sm:px-5">
                <div className="flex items-start gap-3">
                  <Avatar name={person.full_name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-medium">{person.full_name}</p>
                      {person.id === me.id && <Badge tone="blue">you</Badge>}
                      {person.is_blocked && <Badge tone="red">blocked</Badge>}
                    </div>
                    <p className="truncate text-xs text-muted">{person.email}</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      joined {formatDate(person.created_at)}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <form action={updateRole} className="flex items-center gap-1.5">
                        <input type="hidden" name="user_id" value={person.id} />
                        <select
                          name="role"
                          defaultValue={person.role}
                          className="h-8 rounded-md border border-line bg-surface px-2 text-xs"
                          aria-label={`Role for ${person.full_name}`}
                        >
                          <option value="admin">Admin</option>
                          <option value="staff">Staff</option>
                          <option value="student">Student</option>
                          <option value="visitor">Visitor</option>
                        </select>
                        <SubmitButton size="sm" variant="secondary" pendingLabel="…">
                          Save
                        </SubmitButton>
                      </form>

                      {person.id !== me.id && (
                        <form action={toggleBlock}>
                          <input type="hidden" name="user_id" value={person.id} />
                          <input type="hidden" name="blocked" value={person.is_blocked ? "0" : "1"} />
                          <SubmitButton
                            size="sm"
                            variant={person.is_blocked ? "secondary" : "ghost"}
                            pendingLabel="…"
                          >
                            {person.is_blocked ? "Restore" : "Block"}
                          </SubmitButton>
                        </form>
                      )}
                    </div>

                    <details className="mt-2">
                      <summary className="cursor-pointer text-[11px] font-medium text-muted hover:text-ink">
                        Reset password
                      </summary>
                      <form action={resetUserPassword} className="mt-2 flex flex-wrap items-end gap-2">
                        <input type="hidden" name="user_id" value={person.id} />
                        <input
                          name="password"
                          type="text"
                          minLength={12}
                          required
                          placeholder="New temporary password"
                          className="h-9 flex-1 rounded-md border border-line px-2 text-xs"
                        />
                        <SubmitButton size="sm" variant="secondary" pendingLabel="…">
                          <KeyRound className="h-3.5 w-3.5" /> Set
                        </SubmitButton>
                      </form>
                    </details>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Add a person" subtitle="Admin only" />
            <form action={createUser} className="space-y-3 px-4 py-4 sm:px-5">
              <Field label="Full name" htmlFor="full_name">
                <Input id="full_name" name="full_name" placeholder="Rudo Chikafu" required />
              </Field>
              <Field label="Email" htmlFor="email">
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="rudo@innovhub.uz.ac.zw"
                  required
                />
              </Field>
              <Field label="Role" htmlFor="role">
                <Select id="role" name="role" defaultValue="student">
                  <option value="student">Student</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                  <option value="visitor">Visitor</option>
                </Select>
              </Field>
              <Field
                label="Initial password"
                htmlFor="password"
                hint="12+ characters. Hand it over in person; they change it after first sign-in."
              >
                <Input
                  id="password"
                  name="password"
                  type="text"
                  minLength={12}
                  placeholder="e.g. Hub-Start-2026"
                  required
                />
              </Field>
              <SubmitButton className="w-full" pendingLabel="Creating…">
                <UserPlus className="h-4 w-4" /> Create account
              </SubmitButton>
            </form>
          </Card>

          <Card className="p-4">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-muted">
              <ShieldCheck className="h-3.5 w-3.5" /> Security notes
            </p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-muted">
              <li>Roles live in the database and are enforced by RLS, not by the UI.</li>
              <li>A user can never promote themselves; a trigger blocks it.</li>
              <li>Blocked accounts fail every policy check immediately.</li>
              <li>Creating accounts and resetting passwords needs the service-role key.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
