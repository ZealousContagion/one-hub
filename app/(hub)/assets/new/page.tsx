import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Alert,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
} from "@/components/ui/primitives";
import { createAsset } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add item" };

export default async function NewAssetPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const { supabase } = await requireAdmin();

  const { data: categories } = await supabase
    .from("asset_categories")
    .select("id, name")
    .order("name");

  return (
    <div>
      <Link
        href="/assets"
        className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All equipment
      </Link>

      <PageHeader
        eyebrow="Project 1"
        title="Add an item"
        description="The QR code is generated automatically from the item code."
      />

      {error && (
        <div className="mb-4">
          <Alert tone="red">{error}</Alert>
        </div>
      )}

      <Card className="max-w-xl">
        <CardHeader title="Item details" subtitle="Name and photo are what people search for" />
        <form action={createAsset} className="space-y-3 px-4 py-4 sm:px-5">
          <Field label="Name" htmlFor="name">
            <Input
              id="name"
              name="name"
              placeholder="Epson projector"
              minLength={2}
              required
              autoFocus
            />
          </Field>

          <Field label="Category" htmlFor="category_id">
            <Select id="category_id" name="category_id" defaultValue="">
              <option value="">Uncategorised</option>
              {(categories ?? []).map((category: { id: string; name: string }) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Serial number" htmlFor="serial_no" hint="Optional, but helps insurance claims">
            <Input id="serial_no" name="serial_no" placeholder="V11HXXXXXX" />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Owning department" htmlFor="department">
              <Input id="department" name="department" placeholder="Innovation Hub" />
            </Field>
            <Field label="Inventory location" htmlFor="inventory_location">
              <Input id="inventory_location" name="inventory_location" placeholder="Maker Lab cabinet" />
            </Field>
          </div>

          <Field label="Funding source" htmlFor="funding_source" hint="Optional">
            <Input id="funding_source" name="funding_source" placeholder="University grant / research project" />
          </Field>

          <Field label="Photo" htmlFor="photo" hint="PNG, JPEG or WebP up to 5 MB">
            <input
              id="photo"
              name="photo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-hub-green-soft file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-hub-green"
            />
          </Field>

          <SubmitButton pendingLabel="Adding…">Add item and generate QR</SubmitButton>
        </form>
      </Card>
    </div>
  );
}
