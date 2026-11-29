import Link from "next/link";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";
import { signIn } from "../actions";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1 text-sm text-muted">
        Use your Hub account. One login covers every module.
      </p>

      {error && (
        <div className="mt-4">
          <Alert tone="red">{error}</Alert>
        </div>
      )}

      <form action={signIn} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={next ?? "/"} />
        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@innovhub.uz.ac.zw"
            required
            autoFocus
          />
        </Field>

        <Field label="Password" htmlFor="password">
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••••••"
            required
          />
        </Field>

        <Button type="submit" size="lg" className="w-full">
          Sign in
        </Button>
      </form>

      <div className="mt-4 flex items-center justify-between text-xs">
        <Link href="/forgot-password" className="font-medium text-hub-green hover:underline">
          Forgot password?
        </Link>
        <Link href="/showcase" className="text-muted hover:text-ink">
          Browse the showcase →
        </Link>
      </div>

      <div className="mt-8 rounded-[var(--radius-control)] border border-line bg-canvas px-3.5 py-3 text-[11px] leading-relaxed text-muted">
        <p className="font-medium text-ink">Accounts are created by the Hub admin.</p>
        <p className="mt-1">
          Students and staff do not self-register. Ask the Innovation Lead to add
          you, then set your own password from the link you receive.
        </p>
      </div>
    </div>
  );
}
