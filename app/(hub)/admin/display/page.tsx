import Link from "next/link";
import { ArrowLeft, MonitorPlay, ShieldAlert } from "lucide-react";
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/auth";
import { Alert, Card, CardHeader, PageHeader } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hub TV" };

export default async function DisplayPage() {
  await requireAdmin();
  const token = process.env.TV_DEVICE_TOKEN;
  const requestHeaders = await headers();
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "https";
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const origin = host ? `${protocol}://${host}` : "https://one-hub-sigma.vercel.app";
  const url = token ? `${origin}/tv/access?key=${encodeURIComponent(token)}` : null;

  return (
    <div>
      <Link
        href="/admin"
        className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Admin
      </Link>

      <PageHeader
        eyebrow="Project 3"
        title="Hub TV"
        description="The display is read-only and authenticated by a device key, so a screen on the wall can never act as a person."
      />

      {url ? (
        <Card className="max-w-2xl">
          <CardHeader title="Display link" subtitle="Open this on the TV browser" />
          <div className="space-y-3 px-4 py-4 sm:px-5">
            <div className="flex items-start gap-3 rounded-[var(--radius-control)] bg-canvas p-3">
              <MonitorPlay className="mt-0.5 h-4 w-4 shrink-0 text-hub-green" />
              <code className="break-all font-mono text-[11px] text-ink">{url}</code>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-xs text-muted">
              <li>Open the link in the TV browser (or an HDMI stick).</li>
              <li>Press F11 for full screen and disable the screensaver.</li>
              <li>Slides rotate every 14 seconds and refresh data every 20 seconds.</li>
            </ol>
            <p className="text-[11px] text-muted">
              The key comes from <code className="rounded bg-canvas px-1">TV_DEVICE_TOKEN</code>.
              Rotate it by changing the variable and restarting the app.
            </p>
          </div>
        </Card>
      ) : (
        <Card className="max-w-2xl p-4">
          <Alert tone="gold" title="No display key set">
            Add <code className="font-mono">TV_DEVICE_TOKEN</code> to{" "}
            <code className="font-mono">.env.local</code> (any long random string), restart
            the server, then reload this page. Without it the TV shows
            &ldquo;Display not authorised&rdquo;.
          </Alert>
        </Card>
      )}

      <Card className="mt-4 max-w-2xl p-4">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-muted">
          <ShieldAlert className="h-3.5 w-3.5" /> What the TV can see
        </p>
        <ul className="mt-2 space-y-1.5 text-xs text-muted">
          <li>Today&apos;s events, active notices and the featured project.</li>
          <li>Room status and today&apos;s booking titles and bookers.</li>
          <li>Overdue equipment names and borrowers; staff who are out or on leave.</li>
          <li>No visitor names, no phone numbers, no emails.</li>
        </ul>
      </Card>
    </div>
  );
}
