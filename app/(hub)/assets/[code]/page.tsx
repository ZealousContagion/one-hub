import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, History, QrCode, TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Alert,
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
} from "@/components/ui/primitives";
import { addDays, formatDate, formatDateTime, formatTime, hubToday } from "@/lib/utils";
import type { Asset, Loan } from "@/lib/types";
import { borrowAsset, retireAsset, returnAsset } from "../actions";

export const dynamic = "force-dynamic";

export default async function AssetPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{
    error?: string;
    borrowed?: string;
    returned?: string;
    created?: string;
    retired?: string;
  }>;
}) {
  const { code } = await params;
  const query = await searchParams;
  const { profile, supabase } = await requireUser();
  const isStaff = profile.role === "staff" || profile.role === "admin";

  const { data: asset } = await supabase
    .from("assets")
    .select("*, category:asset_categories(name)")
    .eq("code", decodeURIComponent(code))
    .maybeSingle<Asset & { category: { name: string } | null }>();

  if (!asset) notFound();

  const [loansRes, peopleRes] = await Promise.all([
    supabase
      .from("loans")
      .select(
        "id, due_at, time_out, time_in, status, condition_out, condition_in, damage_note, borrower:profiles!loans_borrower_user_id_fkey(full_name), issuer:profiles!loans_issued_by_fkey(full_name)",
      )
      .eq("asset_id", asset.id)
      .order("time_out", { ascending: false }),
    supabase
      .from("profiles")
      .select("id, full_name, role")
      .in("role", ["student", "staff", "admin"])
      .eq("is_blocked", false)
      .order("full_name"),
  ]);

  const loans = (loansRes.data ?? []) as unknown as Array<
    Loan & {
      borrower: { full_name: string } | null;
      issuer: { full_name: string } | null;
    }
  >;
  const people = (peopleRes.data ?? []) as Array<{ id: string; full_name: string }>;

  const openLoan = loans.find((loan) => loan.status === "open" || loan.status === "overdue");
  const overdue = openLoan ? new Date(openLoan.due_at) < new Date() : false;

  const defaultDue = addDays(hubToday(), 7);

  return (
    <div>
      <Link
        href="/assets"
        className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All equipment
      </Link>

      <PageHeader
        eyebrow={asset.code}
        title={asset.name}
        description={[asset.category?.name, asset.serial_no ? `Serial ${asset.serial_no}` : null]
          .filter(Boolean)
          .join(" · ")}
        action={
          <div className="flex items-center gap-2">
            <a
              href={`/api/qr/item/${asset.code}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm font-medium hover:bg-canvas"
            >
              <QrCode className="h-4 w-4" /> QR label
            </a>
            {profile.role === "admin" && asset.status !== "retired" && (
              <form action={retireAsset}>
                <input type="hidden" name="code" value={asset.code} />
                <SubmitButton variant="secondary" size="md" pendingLabel="Retiring…">
                  Retire
                </SubmitButton>
              </form>
            )}
          </div>
        }
      />

      {query.error && (
        <div className="mb-4">
          <Alert tone="red">{query.error}</Alert>
        </div>
      )}
      {query.borrowed && (
        <div className="mb-4">
          <Alert tone="green" title="Checked out">
            Time out recorded. The borrower can see it in their profile.
          </Alert>
        </div>
      )}
      {query.returned && (
        <div className="mb-4">
          <Alert tone="green" title="Returned">
            Time in recorded and the item is available again.
          </Alert>
        </div>
      )}
      {query.created && (
        <div className="mb-4">
          <Alert tone="green" title="Item added">
            Print the QR label and stick it on the item.
          </Alert>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <div className="flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
              <div className="flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-control)] bg-canvas sm:w-36">
                {asset.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={asset.photo_url} alt={asset.name} className="h-full w-full object-cover" />
                ) : (
                  <span className="text-xs text-muted">No photo</span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {overdue ? (
                    <Badge tone="red">
                      <TriangleAlert className="h-3 w-3" /> Overdue
                    </Badge>
                  ) : openLoan ? (
                    <Badge tone="gold">On loan</Badge>
                  ) : asset.status === "available" ? (
                    <Badge tone="green">Available</Badge>
                  ) : (
                    <Badge>{asset.status}</Badge>
                  )}
                  {asset.condition_note && <Badge>{asset.condition_note}</Badge>}
                </div>

                {openLoan ? (
                  <dl className="mt-3 space-y-1.5 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">With</dt>
                      <dd className="font-medium">{openLoan.borrower?.full_name ?? "Unknown"}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">Since</dt>
                      <dd>{formatDateTime(openLoan.time_out)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">Due</dt>
                      <dd className={overdue ? "font-medium text-bad" : ""}>
                        {formatDate(openLoan.due_at)} · {formatTime(openLoan.due_at)}
                      </dd>
                    </div>
                    {openLoan.condition_out && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">Condition out</dt>
                        <dd>{openLoan.condition_out}</dd>
                      </div>
                    )}
                  </dl>
                ) : (
                  <p className="mt-3 text-sm text-muted">
                    In the cupboard and ready to go. Scan the label to check it out.
                  </p>
                )}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="History"
              subtitle={`${loans.length} movement${loans.length === 1 ? "" : "s"} on record`}
              action={<History className="h-4 w-4 text-muted" />}
            />
            {loans.length === 0 ? (
              <EmptyState title="No movements yet" description="The first checkout will appear here." />
            ) : (
              <ul className="divide-y divide-line">
                {loans.map((loan) => (
                  <li key={loan.id} className="px-4 py-3 sm:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">
                        {loan.borrower?.full_name ?? "Unknown"}
                      </p>
                      <Badge tone={loan.status === "returned" ? "neutral" : loan.status === "overdue" ? "red" : "gold"}>
                        {loan.status}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      Out {formatDateTime(loan.time_out)}
                      {loan.time_in ? ` · back ${formatDateTime(loan.time_in)}` : ""}
                      {loan.issuer?.full_name ? ` · issued by ${loan.issuer.full_name}` : ""}
                    </p>
                    {loan.damage_note && (
                      <p className="mt-1 text-xs font-medium text-bad">
                        Damage: {loan.damage_note}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          {!isStaff && (
            <Card className="p-4 text-sm text-muted">
              Only Hub staff can check equipment in and out. Ask at the desk with
              your item code <span className="font-medium text-ink">{asset.code}</span>.
            </Card>
          )}

          {isStaff && !openLoan && asset.status !== "retired" && (
            <Card>
              <CardHeader title="Check out" subtitle="Record who is taking it" />
              <form action={borrowAsset} className="space-y-3 px-4 py-4 sm:px-5">
                <input type="hidden" name="code" value={asset.code} />
                <Field label="Borrower" htmlFor="borrower">
                  <Select id="borrower" name="borrower" required defaultValue="">
                    <option value="" disabled>
                      Choose a person
                    </option>
                    {people.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.full_name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Return by" htmlFor="due_date">
                  <Input
                    id="due_date"
                    name="due_date"
                    type="date"
                    defaultValue={defaultDue}
                    min={hubToday()}
                    required
                  />
                </Field>
                <Field label="Condition out" htmlFor="condition" hint="Optional">
                  <Input id="condition" name="condition" placeholder="Good, with case" />
                </Field>
                <SubmitButton className="w-full" pendingLabel="Recording…">
                  Check out item
                </SubmitButton>
              </form>
            </Card>
          )}

          {isStaff && openLoan && (
            <Card>
              <CardHeader
                title="Check in"
                subtitle={`From ${openLoan.borrower?.full_name ?? "borrower"}`}
              />
              <form action={returnAsset} className="space-y-3 px-4 py-4 sm:px-5">
                <input type="hidden" name="code" value={asset.code} />
                <Field label="Condition in" htmlFor="condition_in" hint="Optional">
                  <Input id="condition_in" name="condition" placeholder="Good" />
                </Field>
                <Field
                  label="Damage note"
                  htmlFor="damage_note"
                  hint="Anything here flags the item for maintenance."
                >
                  <Input id="damage_note" name="damage_note" placeholder="Cracked lens cap" />
                </Field>
                <SubmitButton className="w-full" pendingLabel="Recording…">
                  Mark returned
                </SubmitButton>
              </form>
            </Card>
          )}

          <Card className="p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">QR code</p>
            <p className="mt-1 text-xs text-muted">
              Scanning opens this page. Print it from the label sheet and stick it
              on the item.
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/qr/item/${asset.code}`}
              alt={`QR code for ${asset.name}`}
              className="mt-3 h-32 w-32 rounded-md border border-line bg-white p-1"
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
