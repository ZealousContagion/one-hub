import Link from "next/link";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";
import { requestPasswordReset } from "../actions";

export const metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  const { sent, error } = await searchParams;

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="mt-1 text-sm text-muted">
        We will email you a link to set a new password.
      </p>

      {sent ? (
        <div className="mt-5">
          <Alert tone="green" title="Check your inbox">
            If that address has an account, a reset link is on its way. The link
            expires after one hour.
          </Alert>
        </div>
      ) : (
        <>
          {error && (
            <div className="mt-4">
              <Alert tone="red">{error}</Alert>
            </div>
          )}
          <form action={requestPasswordReset} className="mt-6 space-y-4">
            <Field label="Email" htmlFor="email">
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@innovhub.uz.ac.zw"
                required
              />
            </Field>
            <Button type="submit" size="lg" className="w-full">
              Send reset link
            </Button>
          </form>
        </>
      )}

      <p className="mt-6 text-xs text-muted">
        No email? Ask the Hub admin to reset your account from{" "}
        <span className="font-medium text-ink">Admin → People</span>.{" "}
        <Link href="/login" className="font-medium text-hub-green hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
