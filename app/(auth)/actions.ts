"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "/";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function signIn(formData: FormData) {
  if (!isSupabaseConfigured) redirect("/setup");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));

  if (!email || !password) {
    redirect(
      `/login?error=${encodeURIComponent("Enter your email and password")}&next=${encodeURIComponent(next)}`,
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // Deliberately generic: never reveal whether the account exists.
    redirect(
      `/login?error=${encodeURIComponent("Email or password is incorrect")}&next=${encodeURIComponent(next)}`,
    );
  }

  redirect(next);
}

export async function requestPasswordReset(formData: FormData) {
  if (!isSupabaseConfigured) redirect("/setup");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) {
    redirect(`/forgot-password?error=${encodeURIComponent("Enter your email")}`);
  }

  const supabase = await createClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${appUrl}/auth/callback?next=/set-password`,
  });

  // Always the same answer, whether or not the address exists.
  redirect("/forgot-password?sent=1");
}

export async function setPassword(formData: FormData) {
  if (!isSupabaseConfigured) redirect("/setup");

  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < 12) {
    redirect(
      `/set-password?error=${encodeURIComponent("Use at least 12 characters")}`,
    );
  }
  if (password !== confirm) {
    redirect(`/set-password?error=${encodeURIComponent("Passwords do not match")}`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/login?error=${encodeURIComponent("Open the reset link from your email again")}`,
    );
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    redirect(`/set-password?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/?updated=password");
}
