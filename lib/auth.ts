import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Profile, UserRole } from "@/lib/types";

export interface Session {
  user: User;
  profile: Profile;
  supabase: SupabaseClient;
}

/**
 * Reads the current session once per request. Returns null when there is no
 * valid session, no profile row, or the account is blocked.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  if (!isSupabaseConfigured) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  if (!profile || profile.is_blocked) return null;

  return { user, profile, supabase };
});

export async function requireUser(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

const STAFF_ROLES: UserRole[] = ["staff", "admin"];

export async function requireStaff(): Promise<Session> {
  const session = await requireUser();
  if (!STAFF_ROLES.includes(session.profile.role)) redirect("/?denied=staff");
  return session;
}

export async function requireAdmin(): Promise<Session> {
  const session = await requireUser();
  if (session.profile.role !== "admin") redirect("/?denied=admin");
  return session;
}

export function canManage(session: Session | null): boolean {
  return Boolean(session && STAFF_ROLES.includes(session.profile.role));
}

export function isAdmin(session: Session | null): boolean {
  return session?.profile.role === "admin";
}
