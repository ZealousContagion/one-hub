import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({
      authenticated: false,
      error: error?.message ?? "No Supabase user",
    });
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role,email,is_blocked")
    .eq("id", user.id)
    .maybeSingle();

  return NextResponse.json({
    authenticated: true,
    role: profile?.role ?? null,
    email: profile?.email ?? null,
    blocked: profile?.is_blocked ?? null,
    profileError: profileError?.message ?? null,
  });
}
