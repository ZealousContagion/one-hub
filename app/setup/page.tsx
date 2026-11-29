import Link from "next/link";
import { Logo } from "@/components/logo";
import { Card } from "@/components/ui/primitives";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata = { title: "Setup" };

export default function SetupPage() {
  if (isSupabaseConfigured) {
    return (
      <main className="mx-auto max-w-xl px-5 py-16">
        <Card className="p-6">
          <h1 className="text-lg font-semibold">One Hub is configured</h1>
          <p className="mt-2 text-sm text-muted">
            Supabase environment variables are present. Head to the{" "}
            <Link href="/" className="font-medium text-hub-green underline">
              home page
            </Link>
            .
          </p>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <div className="mb-6 flex items-center gap-3">
        <Logo className="h-11 w-11" />
        <div>
          <h1 className="text-xl font-semibold tracking-tight">One Hub setup</h1>
          <p className="text-sm text-muted">University of Zimbabwe Innovation Hub</p>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <h2 className="text-sm font-semibold">1 · Create the Supabase project</h2>
        <ol className="mt-2 space-y-1 text-sm text-muted">
          <li>
            Go to <span className="font-medium text-ink">supabase.com</span> → New
            project. Region: closest to Zimbabwe (e.g. eu-central-1).
          </li>
          <li>Copy the Project URL and the anon public key from Project Settings → API.</li>
        </ol>

        <h2 className="mt-6 text-sm font-semibold">2 · Add the environment file</h2>
        <p className="mt-2 text-sm text-muted">
          Create <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[12px]">.env.local</code>{" "}
          in the project root:
        </p>
        <pre className="mt-2 overflow-x-auto rounded-[var(--radius-control)] bg-ink p-4 text-[12px] leading-relaxed text-white">
{`NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...
NEXT_PUBLIC_APP_URL=http://localhost:3000`}
        </pre>

        <h2 className="mt-6 text-sm font-semibold">3 · Apply the schema</h2>
        <p className="mt-2 text-sm text-muted">
          In the Supabase SQL editor, run the files in{" "}
          <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[12px]">
            supabase/migrations
          </code>{" "}
          in order: 0001 → 0002 → 0003 → 0004.
        </p>

        <h2 className="mt-6 text-sm font-semibold">4 · Seed demo data</h2>
        <pre className="mt-2 overflow-x-auto rounded-[var(--radius-control)] bg-ink p-4 text-[12px] text-white">
{`npm run seed`}
        </pre>
        <p className="mt-2 text-xs text-muted">
          Creates 12 demo accounts (admin, staff, students) and real Hub data. Sign
          in as <span className="font-medium text-ink">admin@innovhub.uz.ac.zw</span> with
          password <span className="font-medium text-ink">OneHub2026!</span>.
        </p>
      </Card>

      <p className="mt-4 text-center text-xs text-muted">
        Restart the dev server after saving <code>.env.local</code>.
      </p>
    </main>
  );
}
