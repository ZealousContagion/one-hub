import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Badge, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit log" };

const ACTION_TONE: Record<string, "green" | "gold" | "red" | "neutral"> = {
  create: "green",
  update: "gold",
  delete: "red",
};

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string }>;
}) {
  const { entity } = await searchParams;
  const { supabase } = await requireAdmin();

  let request = supabase
    .from("audit_log")
    .select("id, actor_id, action, entity, entity_id, created_at, actor:profiles!audit_log_actor_id_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(200);

  if (entity) request = request.eq("entity", entity);

  const { data } = await request;
  const rows = (data ?? []) as unknown as Array<{
    id: number;
    action: string;
    entity: string;
    entity_id: string | null;
    created_at: string;
    actor: { full_name: string } | null;
  }>;

  const entities = [
    "bookings",
    "loans",
    "assets",
    "visitors",
    "events",
    "notices",
    "showcase_projects",
    "resources",
  ];

  return (
    <div>
      <Link
        href="/admin"
        className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Admin
      </Link>

      <PageHeader
        eyebrow="Security"
        title="Audit log"
        description="Append-only record of every sensitive change. Nothing here can be edited or deleted from the app."
      />

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <Link
          href="/admin/audit"
          className={
            !entity
              ? "rounded-full bg-hub-green px-3 py-1.5 text-xs font-medium text-white"
              : "rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted"
          }
        >
          Everything
        </Link>
        {entities.map((item) => (
          <Link
            key={item}
            href={`/admin/audit?entity=${item}`}
            className={
              entity === item
                ? "rounded-full bg-hub-green px-3 py-1.5 text-xs font-medium text-white"
                : "rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
            }
          >
            {item.replace("_", " ")}
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader title="Events" subtitle={`${rows.length} entries`} />
        {rows.length === 0 ? (
          <EmptyState title="Nothing recorded yet" description="Actions appear here as people use the Hub." />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-xs sm:px-5">
                <Badge tone={ACTION_TONE[row.action] ?? "neutral"}>{row.action}</Badge>
                <span className="font-medium text-ink">{row.entity.replace("_", " ")}</span>
                {row.entity_id && (
                  <span className="font-mono text-[10px] text-muted">{row.entity_id.slice(0, 8)}</span>
                )}
                <span className="ml-auto text-muted">
                  {row.actor?.full_name ?? "system"} · {formatDateTime(row.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
