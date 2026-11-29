import { createClient } from "@/lib/supabase/server";
import { authorizeTvKey, TV_COOKIE } from "@/lib/tv-auth";

export const dynamic = "force-dynamic";

/**
 * Read-only feed for the Hub TV. Authenticated by a device token, never by a
 * staff session, so a screen on the wall cannot be used to act as a person.
 */
export async function GET(request: Request) {
  const key = request.headers.get("cookie")?.match(
    new RegExp(`(?:^|;\\s*)${TV_COOKIE}=([^;]+)`),
  )?.[1];
  const decodedKey = key ? decodeURIComponent(key) : "";

  if (!decodedKey || !(await authorizeTvKey(decodedKey))) {
    return Response.json({ error: "Display not authorised" }, { status: 401 });
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("tv_feed");
    if (error) {
      console.error("TV feed RPC failed", { code: error.code, message: error.message });
      throw error;
    }

    return Response.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("TV feed unavailable", {
      message: error instanceof Error ? error.message : String(error),
    });
    return Response.json({ error: "Feed unavailable" }, { status: 503 });
  }
}
