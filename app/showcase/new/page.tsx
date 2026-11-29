import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/lib/auth";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Alert,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { submitProject } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Submit a project" };

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await getSession();
  const year = new Date().getFullYear();

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/showcase"
        className="mb-4 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All projects
      </Link>

      <PageHeader
        eyebrow="Project 4"
        title="Submit a project"
        description="An admin reviews every submission before it appears in the public gallery."
      />

      {!session && (
        <div className="mb-4">
          <Alert tone="gold" title="Sign in required">
            <Link href="/login?next=/showcase/new" className="font-medium underline">
              Sign in with your Hub account
            </Link>{" "}
            to submit a project. Browsing stays open to everyone.
          </Alert>
        </div>
      )}

      {error && (
        <div className="mb-4">
          <Alert tone="red">{error}</Alert>
        </div>
      )}

      <Card>
        <CardHeader title="Project details" subtitle="What you built and why it matters" />
        <form action={submitProject} className="space-y-3 px-4 py-4 sm:px-5">
          <Field label="Project title" htmlFor="title">
            <Input id="title" name="title" placeholder="Heritage Lens" minLength={3} required />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Team name" htmlFor="team_name">
              <Input id="team_name" name="team_name" placeholder="Team Shona AI" required />
            </Field>
            <Field label="Year" htmlFor="year">
              <Input id="year" name="year" type="number" defaultValue={year} min={2015} max={2100} />
            </Field>
          </div>

          <Field label="Category" htmlFor="category">
            <Select id="category" name="category" defaultValue="App">
              <option>App</option>
              <option>Hardware</option>
              <option>AI</option>
              <option>Heritage</option>
              <option>Ecology</option>
            </Select>
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Department / faculty" htmlFor="department">
              <Input id="department" name="department" placeholder="Department of Computer Science" />
            </Field>
            <Field label="Academic track" htmlFor="academic_track">
              <Select id="academic_track" name="academic_track" defaultValue="Final year project">
                <option>Final year project</option>
                <option>Research project</option>
                <option>Innovation challenge</option>
                <option>Student society</option>
                <option>Staff-led project</option>
              </Select>
            </Field>
          </div>

          <Field label="Academic supervisor" htmlFor="supervisor" hint="Optional">
            <Input id="supervisor" name="supervisor" placeholder="Dr./Prof. name" />
          </Field>

          <Field
            label="One-paragraph summary"
            htmlFor="summary"
            hint="At least 20 characters. This is the card text in the gallery."
          >
            <Textarea
              id="summary"
              name="summary"
              placeholder="A phone app that identifies Shona stone sculptures from a photo and tells the story behind them."
              minLength={20}
              maxLength={600}
              required
            />
          </Field>

          <Field label="Problem solved" htmlFor="problem_solved" hint="Optional but strongly recommended">
            <Textarea
              id="problem_solved"
              name="problem_solved"
              placeholder="Visitors to the sculpture park had no way to learn the history of each piece."
            />
          </Field>

          <Field label="How it works" htmlFor="description">
            <Textarea
              id="description"
              name="description"
              placeholder="Stack, approach, what is real and what is next."
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Repository link" htmlFor="repo">
              <Input id="repo" name="repo" type="url" placeholder="https://github.com/…" />
            </Field>
            <Field label="Live demo link" htmlFor="demo">
              <Input id="demo" name="demo" type="url" placeholder="https://…" />
            </Field>
          </div>

          <Field label="Photo" htmlFor="media" hint="PNG, JPEG or WebP up to 5 MB">
            <input
              id="media"
              name="media"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-hub-green-soft file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-hub-green"
            />
          </Field>

          <SubmitButton className="w-full" pendingLabel="Submitting…" disabled={!session}>
            Submit for review
          </SubmitButton>
        </form>
      </Card>
    </div>
  );
}
