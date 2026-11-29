import { createHash, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

async function authorize(key: string): Promise<boolean> {
  const envToken = process.env.TV_DEVICE_TOKEN;
  if (envToken && safeEqual(key, envToken)) return true;

  if (!isSupabaseConfigured || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false;

  const admin = createAdminClient();
  const hash = createHash("sha256").update(key).digest("hex");

  const { data } = await admin
    .from("devices")
    .select("id")
    .eq("token_hash", hash)
    .eq("is_active", true)
    .maybeSingle<{ id: string }>();

  if (!data) return false;

  await admin.from("devices").update({ last_seen_at: new Date().toISOString() }).eq("id", data.id);
  return true;
}

/**
 * Read-only feed for the Hub TV. Authenticated by a device token, never by a
 * staff session, so a screen on the wall cannot be used to act as a person.
 */
export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key") ?? "";

  if (!key || !(await authorize(key))) {
    return Response.json({ error: "Display not authorised" }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("tv_feed");
    if (error) throw error;

    return Response.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ error: "Feed unavailable" }, { status: 503 });
  }
}
