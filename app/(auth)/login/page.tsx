import Link from "next/link";
import { Alert } from "@/components/ui/primitives";
import { LoginForm } from "./login-form";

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

      <LoginForm next={next ?? "/"} />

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
