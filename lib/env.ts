/**
 * Central env access. Nothing else in the app should read process.env directly,
 * so a missing key fails in exactly one predictable place.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

/** True when the app has enough configuration to talk to Supabase. */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const HUB_NAME = "Innovation Hub";
export const HUB_ORG = "University of Zimbabwe";
export const HUB_TIMEZONE = "Africa/Harare";
