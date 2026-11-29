import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { Badge, Card } from "@/components/ui/primitives";
import type { ShowcaseProject } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const supabase = await createClient();

  const { data: project } = await supabase
    .from("showcase_projects")
    .select("*, owner:profiles!showcase_projects_owner_id_fkey(full_name)")
    .eq("id", id)
    .maybeSingle<ShowcaseProject & { owner: { full_name: string } | null }>();

  if (!project) notFound();

  const isOwner = session?.profile.id === project.owner_id;
  const links = Object.entries(project.links ?? {}).filter(([, value]) => Boolean(value));

  return (
    <div>
      <Link
        href="/showcase"
        className="mb-4 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All projects
      </Link>

      {project.status !== "approved" && (
        <div className="mb-4 rounded-[var(--radius-control)] border border-hub-gold/40 bg-hub-gold-soft px-3.5 py-3 text-sm text-[#6f5710]">
          This project is <strong>{project.status}</strong> and not visible in the public
          gallery yet.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="blue">{project.category}</Badge>
            <Badge>{project.year}</Badge>
            {project.featured && (
              <Badge tone="gold">
                <Sparkles className="h-3 w-3" /> Project of the month
              </Badge>
            )}
          </div>

          <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            {project.title}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {project.team_name}
            {project.owner?.full_name ? ` · led by ${project.owner.full_name}` : ""}
          </p>

          <p className="mt-4 text-base leading-relaxed text-ink/90">{project.summary}</p>

          {project.media_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={project.media_url}
              alt={project.title}
              className="mt-5 w-full rounded-[var(--radius-card)] border border-line object-cover"
            />
          )}

          {project.description && (
            <section className="mt-6">
              <h2 className="text-sm font-semibold uppercase tracking-[0.1em] text-muted">
                How it works
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink/90">
                {project.description}
              </p>
            </section>
          )}

          {project.problem_solved && (
            <section className="mt-6">
              <h2 className="text-sm font-semibold uppercase tracking-[0.1em] text-muted">
                Problem solved
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink/90">
                {project.problem_solved}
              </p>
            </section>
          )}
        </div>

        <div className="space-y-4">
          <Card className="p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Links</p>
            {links.length ? (
              <ul className="mt-2 space-y-2">
                {links.map(([label, url]) => (
                  <li key={label}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-hub-green hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> {label}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted">No external links.</p>
            )}
          </Card>

          {isOwner && (
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                Your project
              </p>
              <p className="mt-2 text-xs text-muted">
                Editing an approved project sends it back for review.
              </p>
              <Link
                href="/showcase/new"
                className="mt-2 inline-block text-xs font-medium text-hub-green hover:underline"
              >
                Submit an update →
              </Link>
            </Card>
          )}

          <Card className="p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
              Built at the Hub
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Projects are reviewed by the Innovation Lead before they appear here.
              Want yours featured? Submit it and tell us what problem it solves.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
