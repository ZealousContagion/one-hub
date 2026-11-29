import { KeyRound } from "lucide-react";
import { cookies } from "next/headers";
import { TvDisplay } from "./tv-display";
import { TV_COOKIE } from "@/lib/tv-auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hub display" };

export default async function TvPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const cookieStore = await cookies();
  const key = cookieStore.get(TV_COOKIE)?.value;

  if (!key) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-hub-green-dark px-6 text-center text-white">
        <KeyRound className="h-10 w-10 text-hub-gold" />
        <h1 className="text-2xl font-semibold">Hub display</h1>
        <p className="max-w-md text-sm leading-relaxed text-white/65">
          This screen is read-only and needs a device key. An admin generates a
          secure display link in <span className="text-white">Admin → Display</span>.
          {error === "unauthorized" && " The display key was not authorised."}
        </p>
        <p className="text-xs text-white/40">
          Tip: press F11 for full screen, and keep the screen awake.
        </p>
      </main>
    );
  }

  return <TvDisplay />;
}
