import Link from "next/link";
import { ArrowLeft, DoorOpen, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Alert,
  Badge,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
} from "@/components/ui/primitives";
import type { Resource } from "@/lib/types";
import { saveSpace } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Spaces" };

function SpaceForm({ resource }: { resource?: Resource }) {
  return (
    <form action={saveSpace} className="space-y-3">
      {resource && <input type="hidden" name="id" value={resource.id} />}

      <Field label="Name" htmlFor={`name-${resource?.id ?? "new"}`}>
        <Input
          id={`name-${resource?.id ?? "new"}`}
          name="name"
          defaultValue={resource?.name}
          placeholder="Meeting Room 1"
          required
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Type" htmlFor={`kind-${resource?.id ?? "new"}`}>
          <Select id={`kind-${resource?.id ?? "new"}`} name="kind" defaultValue={resource?.kind ?? "room"}>
            <option value="room">Room</option>
            <option value="desk_pool">Hot desks</option>
          </Select>
        </Field>
        <Field label="Capacity" htmlFor={`capacity-${resource?.id ?? "new"}`}>
          <Input
            id={`capacity-${resource?.id ?? "new"}`}
            name="capacity"
            type="number"
            min={1}
            defaultValue={resource?.capacity ?? 4}
            required
          />
        </Field>
      </div>

      <Field label="Location" htmlFor={`location-${resource?.id ?? "new"}`} hint="Optional">
        <Input
          id={`location-${resource?.id ?? "new"}`}
          name="location"
          defaultValue={resource?.location ?? ""}
          placeholder="First floor"
        />
      </Field>

      <Field
        label="Amenities"
        htmlFor={`amenities-${resource?.id ?? "new"}`}
        hint="Comma separated: projector, whiteboard, TV"
      >
        <Input
          id={`amenities-${resource?.id ?? "new"}`}
          name="amenities"
          defaultValue={(resource?.amenities ?? []).join(", ")}
        />
      </Field>

      <div className="flex flex-wrap gap-4 text-xs">
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            name="requires_approval"
            defaultChecked={resource?.requires_approval ?? false}
            className="h-4 w-4 rounded border-line"
          />
          Needs staff approval
        </label>
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            name="is_active"
            defaultChecked={resource?.is_active ?? true}
            className="h-4 w-4 rounded border-line"
          />
          Bookable
        </label>
      </div>

      <SubmitButton size="sm" pendingLabel="Saving…">
        {resource ? "Save changes" : "Add space"}
      </SubmitButton>
    </form>
  );
}

export default async function SpacesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const query = await searchParams;
  const { supabase } = await requireAdmin();

  const { data } = await supabase.from("resources").select("*").order("sort_order").order("name");
  const resources = (data ?? []) as Resource[];

  return (
    <div>
      <Link
        href="/admin"
        className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Admin
      </Link>

      <PageHeader
        eyebrow="Project 5"
        title="Spaces"
        description="Rooms and hot desks appear on the booking calendar as soon as they are added here."
      />

      {query.error && (
        <div className="mb-4">
          <Alert tone="red">{query.error}</Alert>
        </div>
      )}
      {query.saved && (
        <div className="mb-4">
          <Alert tone="green">Saved. The booking calendar is up to date.</Alert>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          {resources.length === 0 && (
            <Card className="p-4 text-sm text-muted">
              No spaces yet. Add Meeting Room 1, the Podcast Room, the Maker Lab and
              the hot desks.
            </Card>
          )}

          {resources.map((resource) => (
            <Card key={resource.id}>
              <CardHeader
                title={resource.name}
                subtitle={`${resource.kind === "desk_pool" ? "Hot desks" : "Room"} · ${resource.capacity} seats`}
                action={
                  <Badge tone={resource.is_active ? "green" : "neutral"}>
                    {resource.is_active ? "Bookable" : "Hidden"}
                  </Badge>
                }
              />
              <div className="px-4 py-4 sm:px-5">
                <details>
                  <summary className="cursor-pointer text-xs font-medium text-hub-blue">
                    Edit details
                  </summary>
                  <div className="mt-3">
                    <SpaceForm resource={resource} />
                  </div>
                </details>

                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted">
                  <div>
                    <dt className="font-medium text-ink">Location</dt>
                    <dd>{resource.location ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-ink">Approval</dt>
                    <dd>{resource.requires_approval ? "Staff approval required" : "Instant booking"}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="font-medium text-ink">Amenities</dt>
                    <dd>{resource.amenities.length ? resource.amenities.join(", ") : "—"}</dd>
                  </div>
                </dl>

                <div className="mt-3 flex gap-2">
                  <a
                    href={`/api/qr/room/${resource.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs font-medium hover:bg-canvas"
                  >
                    <DoorOpen className="h-3.5 w-3.5" /> Door QR
                  </a>
                  <Link
                    href={`/rooms/${resource.slug}`}
                    className="inline-flex h-8 items-center rounded-md border border-line px-2.5 text-xs font-medium hover:bg-canvas"
                  >
                    Open calendar
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card className="h-fit">
          <CardHeader title="Add a space" subtitle="Rooms and desk pools" action={<Plus className="h-4 w-4 text-muted" />} />
          <div className="px-4 py-4 sm:px-5">
            <SpaceForm />
          </div>
        </Card>
      </div>
    </div>
  );
}
