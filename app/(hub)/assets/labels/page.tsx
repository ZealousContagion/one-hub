import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { EmptyState, PageHeader } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";
export const metadata = { title: "QR labels" };

export default async function LabelsPage() {
  const { supabase } = await requireStaff();

  const { data: assets } = await supabase
    .from("assets")
    .select("id, code, name")
    .order("code");

  const rows = (assets ?? []) as Array<{ id: string; code: string; name: string }>;

  return (
    <div>
      <Link
        href="/assets"
        className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink no-print"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All equipment
      </Link>

      <div className="no-print">
        <PageHeader
          eyebrow="Project 1 deliverable"
          title="QR label sheet"
          description="Three labels per row on A4. Print, cut, stick. Scanning a label opens that item."
          action={
            <span className="inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-hub-green px-3 py-2 text-xs font-medium text-white">
              <Printer className="h-4 w-4" /> Use Ctrl+P
            </span>
          }
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No items to label" description="Add items first, then come back." />
      ) : (
        <div className="label-grid grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((asset) => (
            <div
              key={asset.id}
              className="label-card flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/qr/item/${asset.code}`}
                alt={`QR for ${asset.name}`}
                className="h-24 w-24 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-hub-green">
                  UZ Innovation Hub
                </p>
                <p className="mt-0.5 line-clamp-2 text-sm font-medium leading-tight text-ink">
                  {asset.name}
                </p>
                <p className="mt-1 font-mono text-[11px] text-muted">{asset.code}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
