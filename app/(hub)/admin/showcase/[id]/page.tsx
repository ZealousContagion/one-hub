import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, X } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Alert,
  Badge,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
} from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import type { ShowcaseProject } from "@/lib/types";
import { reviewProject } from "../../actions";

export const dynamic = "force-dynamic";

export default async function ReviewProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  await requireAdmin();

  const supabase = await createClient();
  const { data: project } = await supabase
    .from("showcase_projects")
    .select("*, owner:profiles!showcase_projects_owner_id_fkey(full_name, email)")
    .eq("id", id)
    .maybeSingle<ShowcaseProject & { owner: { full_name: string; email: string } | null }>();

  if (!project) notFound();

  return (
    <div>
      <Link
        href="/admin"
        className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Admin
      </Link>

      <PageHeader
        eyebrow={`Submitted ${formatDateTime(project.created_at)}`}
        title={project.title}
        description={`${project.team_name} · ${project.category} · ${project.year}`}
      />

      {error && (
        <div className="mb-4">
          <Alert tone="red">{error}</Alert>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Submission"
            action={<Badge tone={project.status === "pending" ? "gold" : project.status === "approved" ? "green" : "red"}>{project.status}</Badge>}
          />
          <div className="space-y-4 px-4 py-4 sm:px-5">
            {project.media_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={project.media_url}
                alt=""
                className="max-h-64 w-full rounded-[var(--radius-control)] object-cover"
              />
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Summary</p>
              <p className="mt-1 text-sm leading-relaxed">{project.summary}</p>
            </div>
            {project.problem_solved && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Problem solved</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{project.problem_solved}</p>
              </div>
            )}
            {project.description && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">How it works</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{project.description}</p>
              </div>
            )}
            <p className="text-xs text-muted">
              Owner: {project.owner?.full_name} · {project.owner?.email}
            </p>
            {Object.entries(project.links ?? {}).length > 0 && (
              <ul className="space-y-1 text-xs">
                {Object.entries(project.links ?? {}).map(([label, url]) => (
                  <li key={label}>
                    <a href={url} target="_blank" rel="noreferrer" className="text-hub-blue hover:underline">
                      {label}: {url}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Approve" subtitle="Publishes to the public gallery" />
            <form action={reviewProject} className="space-y-3 px-4 py-4 sm:px-5">
              <input type="hidden" name="project_id" value={project.id} />
              <input type="hidden" name="decision" value="approved" />
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  name="featured"
                  defaultChecked={project.featured}
                  className="h-4 w-4 rounded border-line"
                />
                Feature as Project of the Month (shows on the TV)
              </label>
              <SubmitButton className="w-full" pendingLabel="Publishing…">
                <Check className="h-4 w-4" /> Approve &amp; publish
              </SubmitButton>
            </form>
          </Card>

          <Card>
            <CardHeader title="Send back" subtitle="The owner sees your note" />
            <form action={reviewProject} className="space-y-3 px-4 py-4 sm:px-5">
              <input type="hidden" name="project_id" value={project.id} />
              <input type="hidden" name="decision" value="rejected" />
              <Field label="What needs fixing" htmlFor="reason">
                <Input id="reason" name="reason" placeholder="Add a screenshot and the problem it solves." />
              </Field>
              <SubmitButton variant="secondary" className="w-full" pendingLabel="Sending…">
                <X className="h-4 w-4" /> Reject with notes
              </SubmitButton>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
