import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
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
import { hubToday } from "@/lib/utils";
import { createEvent } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "New event" };

export default async function NewEventPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  await requireStaff();

  return (
    <div>
      <Link
        href="/events"
        className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All events
      </Link>

      <PageHeader
        eyebrow="Project 3"
        title="New event"
        description="Published immediately — it shows on the events list and the Hub TV."
      />

      {error && (
        <div className="mb-4">
          <Alert tone="red">{error}</Alert>
        </div>
      )}

      <Card className="max-w-xl">
        <CardHeader title="Event details" />
        <form action={createEvent} className="space-y-3 px-4 py-4 sm:px-5">
          <Field label="Title" htmlFor="title">
            <Input
              id="title"
              name="title"
              placeholder="AI for Heritage Hackathon"
              minLength={3}
              required
              autoFocus
            />
          </Field>

          <Field label="Date" htmlFor="date">
            <Input id="date" name="date" type="date" defaultValue={hubToday()} min={hubToday()} required />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Starts" htmlFor="start">
              <Input id="start" name="start" type="time" defaultValue="10:00" required />
            </Field>
            <Field label="Ends" htmlFor="end">
              <Input id="end" name="end" type="time" defaultValue="12:00" required />
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Department / faculty" htmlFor="department">
              <Input
                id="department"
                name="department"
                placeholder="Faculty of Science and Engineering"
              />
            </Field>
            <Field label="Audience" htmlFor="audience">
              <Select id="audience" name="audience" defaultValue="University community">
                <option>University community</option>
                <option>Students</option>
                <option>Staff</option>
                <option>Faculty</option>
                <option>Public</option>
                <option>Invited guests</option>
              </Select>
            </Field>
          </div>

          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              name="is_academic"
              defaultChecked
              className="h-4 w-4 rounded border-line accent-hub-green"
            />
            University academic event
          </label>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Venue" htmlFor="venue">
              <Input id="venue" name="venue" placeholder="Maker Lab" />
            </Field>
            <Field label="Category" htmlFor="category">
              <Select id="category" name="category" defaultValue="Talk">
                <option>Talk</option>
                <option>Workshop</option>
                <option>Hackathon</option>
                <option>Demo day</option>
                <option>Community</option>
              </Select>
            </Field>
          </div>

          <Field label="Description" htmlFor="description">
            <Textarea
              id="description"
              name="description"
              placeholder="What happens, who should come, what to bring."
            />
          </Field>

          <Field label="Poster" htmlFor="poster" hint="Optional. PNG, JPEG or WebP up to 5 MB.">
            <input
              id="poster"
              name="poster"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-hub-green-soft file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-hub-green"
            />
          </Field>

          <SubmitButton pendingLabel="Publishing…">Publish event</SubmitButton>
        </form>
      </Card>
    </div>
  );
}
