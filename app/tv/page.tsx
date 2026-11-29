import { KeyRound } from "lucide-react";
import { TvDisplay } from "./tv-display";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hub display" };

export default async function TvPage({
  searchParams,
}: {
  searchParams: Promise<{ key?: string }>;
}) {
  const { key } = await searchParams;

  if (!key) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-hub-green-dark px-6 text-center text-white">
        <KeyRound className="h-10 w-10 text-hub-gold" />
        <h1 className="text-2xl font-semibold">Hub display</h1>
        <p className="max-w-md text-sm leading-relaxed text-white/65">
          This screen is read-only and needs a device key. An admin generates one in{" "}
          <span className="text-white">Admin → Display</span>, then opens this page as{" "}
          <code className="rounded bg-white/10 px-1.5 py-0.5">/tv?key=…</code> in
          full-screen mode.
        </p>
        <p className="text-xs text-white/40">
          Tip: press F11 for full screen, and keep the screen awake.
        </p>
      </main>
    );
  }

  return <TvDisplay token={key} />;
}
