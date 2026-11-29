import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";
import { getSession } from "@/lib/auth";
import { setPassword } from "../actions";

export const metadata = { title: "Set password" };

export default async function SetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await getSession();

  if (!session) {
    redirect(
      `/login?error=${encodeURIComponent("Open the reset link from your email again")}`,
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Choose a password</h1>
      <p className="mt-1 text-sm text-muted">
        Signed in as <span className="font-medium text-ink">{session.profile.email}</span>
      </p>

      {error && (
        <div className="mt-4">
          <Alert tone="red">{error}</Alert>
        </div>
      )}

      <form action={setPassword} className="mt-6 space-y-4">
        <Field
          label="New password"
          htmlFor="password"
          hint="At least 12 characters. A short phrase is stronger than a word."
        >
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
            autoFocus
          />
        </Field>

        <Field label="Confirm password" htmlFor="confirm">
          <Input
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </Field>

        <Button type="submit" size="lg" className="w-full">
          Save password
        </Button>
      </form>

      <p className="mt-6 text-xs text-muted">
        <Link href="/" className="font-medium text-hub-green hover:underline">
          Skip for now
        </Link>{" "}
        — you can change it later from your profile.
      </p>
    </div>
  );
}
