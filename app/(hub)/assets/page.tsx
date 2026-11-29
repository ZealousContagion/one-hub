import Link from "next/link";
import { Package, Plus, Search, TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
  Stat,
} from "@/components/ui/primitives";
import { formatDate, formatTime, relativeFuture } from "@/lib/utils";
import type { Asset, Loan } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Assets" };

const FILTERS = [
  { key: "all", label: "All" },
  { key: "available", label: "Available" },
  { key: "on_loan", label: "Out" },
  { key: "overdue", label: "Overdue" },
] as const;

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  const { q, filter } = await searchParams;
  const { profile, supabase } = await requireUser();
  const isStaff = profile.role === "staff" || profile.role === "admin";
  const query = (q ?? "").trim();
  const activeFilter = FILTERS.find((f) => f.key === filter)?.key ?? "all";

  let request = supabase
    .from("assets")
    .select("id, code, name, status, photo_url, serial_no, condition_note, category:asset_categories(name)")
    .order("code");

  if (query) {
    request = request.or(`name.ilike.%${query}%,code.ilike.%${query}%`);
  }

  const [assetsRes, loansRes] = await Promise.all([
    request,
    supabase
      .from("loans")
      .select(
        "id, asset_id, due_at, time_out, status, borrower:profiles!loans_borrower_user_id_fkey(full_name), asset:assets(name, code)",
      )
      .in("status", ["open", "overdue"]),
  ]);

  const assets = (assetsRes.data ?? []) as unknown as Array<
    Asset & { category: { name: string } | null }
  >;
  const openLoans = (loansRes.data ?? []) as unknown as Array<
    Loan & { borrower: { full_name: string } | null; asset: { name: string; code: string } | null }
  >;

  const loanByAsset = new Map(openLoans.map((loan) => [loan.asset_id, loan]));
  const now = new Date();

  const withMeta = assets.map((asset) => {
    const loan = loanByAsset.get(asset.id);
    const overdue = loan ? new Date(loan.due_at) < now : false;
    return { asset, loan, overdue };
  });

  const visible = withMeta.filter(({ asset, overdue }) => {
    if (activeFilter === "available") return asset.status === "available";
    if (activeFilter === "on_loan") return asset.status === "on_loan" && !overdue;
    if (activeFilter === "overdue") return overdue;
    return true;
  });

  const counts = {
    total: assets.length,
    available: withMeta.filter((x) => x.asset.status === "available").length,
    out: withMeta.filter((x) => x.asset.status === "on_loan").length,
    overdue: withMeta.filter((x) => x.overdue).length,
  };

  return (
    <div>
      <PageHeader
        eyebrow="Project 1"
        title="Equipment"
        description="Every item that leaves the Hub has a name, a time and a due date attached to it."
        action={
          profile.role === "admin" ? (
            <ButtonLink href="/assets/new">
              <Plus className="h-4 w-4" /> Add item
            </ButtonLink>
          ) : (
            <ButtonLink href="/assets/labels" variant="secondary">
              Print QR labels
            </ButtonLink>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Items" value={counts.total} icon={<Package className="h-4 w-4" />} />
        <Stat label="Available" value={counts.available} tone="green" />
        <Stat label="Out on loan" value={counts.out} tone="gold" />
        <Stat label="Overdue" value={counts.overdue} tone={counts.overdue ? "red" : "neutral"} />
      </div>

      <form className="mt-4 flex flex-col gap-2 sm:flex-row" action="/assets" method="get">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            name="q"
            defaultValue={query}
            placeholder="Search by name or code — “projector”, IH-AST-0001"
            className="w-full rounded-[var(--radius-control)] border border-line bg-surface py-2.5 pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-hub-green focus:outline-none focus:ring-2 focus:ring-hub-green/20"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={`/assets?${new URLSearchParams({ ...(query ? { q: query } : {}), filter: f.key })}`}
              className={
                activeFilter === f.key
                  ? "rounded-full bg-hub-green px-3 py-2 text-xs font-medium text-white"
                  : "rounded-full border border-line bg-surface px-3 py-2 text-xs font-medium text-muted hover:text-ink"
              }
            >
              {f.label}
            </Link>
          ))}
        </div>
      </form>

      <Card className="mt-4 overflow-hidden">
        {visible.length === 0 ? (
          <EmptyState
            icon={<Package className="h-6 w-6" />}
            title={query ? `Nothing matches “${query}”` : "No items here yet"}
            description={
              query
                ? "Try a shorter search, or scan the QR code on the item."
                : "Admins add the first ten items from Add item."
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {visible.map(({ asset, loan, overdue }) => (
              <li key={asset.id}>
                <Link
                  href={`/assets/${asset.code}`}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-canvas sm:px-5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-canvas text-[11px] font-semibold text-muted">
                    {asset.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={asset.photo_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      asset.code.slice(-4)
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{asset.name}</p>
                    <p className="truncate text-xs text-muted">
                      {asset.code}
                      {asset.category?.name ? ` · ${asset.category.name}` : ""}
                      {loan?.borrower?.full_name ? ` · with ${loan.borrower.full_name}` : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {overdue ? (
                      <Badge tone="red">
                        <TriangleAlert className="h-3 w-3" /> Overdue
                      </Badge>
                    ) : asset.status === "on_loan" ? (
                      <Badge tone="gold">
                        {loan
                          ? `Due ${formatDate(loan.due_at)} ${formatTime(loan.due_at)}`
                          : "On loan"}
                      </Badge>
                    ) : asset.status === "available" ? (
                      <Badge tone="green">Available</Badge>
                    ) : (
                      <Badge>{asset.status}</Badge>
                    )}
                    {loan && !overdue && (
                      <span className="text-[10px] text-muted">
                        back {relativeFuture(loan.due_at)}
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {isStaff && openLoans.length > 0 && (
        <p className="mt-3 text-xs text-muted">
          Tip: scan the QR on an item with your phone camera to open it directly.
        </p>
      )}
    </div>
  );
}
