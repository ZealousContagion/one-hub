import { createHash, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export const TV_COOKIE = "one_hub_tv";

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function authorizeTvKey(key: string): Promise<boolean> {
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

  await admin
    .from("devices")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", data.id);
  return true;
}
