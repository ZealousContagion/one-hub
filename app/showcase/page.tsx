import Link from "next/link";
import { LayoutGrid, Search, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
} from "@/components/ui/primitives";
import type { ShowcaseProject } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Student showcase",
  description: "Projects built at the University of Zimbabwe Innovation Hub.",
};

const CATEGORIES = ["All", "App", "Hardware", "AI", "Heritage", "Ecology"];

export default async function ShowcasePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; year?: string; submitted?: string }>;
}) {
  const query = await searchParams;
  const session = await getSession();
  const supabase = await createClient();

  const search = (query.q ?? "").trim();
  const category = query.category && query.category !== "All" ? query.category : null;
  const year = query.year ? Number(query.year) : null;

  let request = supabase
    .from("showcase_projects")
    .select("id, title, team_name, summary, category, year, media_url, featured, owner_id, status, created_at")
    .eq("status", "approved")
    .order("featured", { ascending: false })
    .order("created_at", { ascending: false });

  if (category) request = request.eq("category", category);
  if (year) request = request.eq("year", year);
  if (search) request = request.or(`title.ilike.%${search}%,team_name.ilike.%${search}%`);

  const { data } = await request;
  const projects = (data ?? []) as ShowcaseProject[];

  const { data: yearRows } = await supabase
    .from("showcase_projects")
    .select("year")
    .eq("status", "approved");

  const years = Array.from(new Set((yearRows ?? []).map((row: { year: number }) => row.year))).sort(
    (a, b) => b - a,
  );

  return (
    <div>
      {query.submitted && (
        <div className="mb-4 rounded-[var(--radius-control)] border border-ok/25 bg-ok-soft px-3.5 py-3 text-sm text-ok">
          Submitted for review. The Innovation Lead will approve it or send notes.
        </div>
      )}

      <PageHeader
        eyebrow="Project 4"
        title="Built at the Innovation Hub"
        description="Real projects from UZ students and staff — apps, hardware, heritage tech and everything between."
        action={
          <ButtonLink href={session ? "/showcase/new" : "/login?next=/showcase/new"}>
            <Sparkles className="h-4 w-4" /> Submit a project
          </ButtonLink>
        }
      />

      <form action="/showcase" method="get" className="mb-4 flex flex-col gap-2 sm:flex-row">        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            name="q"
            defaultValue={search}
            placeholder="Search projects or teams"
            className="w-full rounded-[var(--radius-control)] border border-line bg-surface py-2.5 pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-hub-green focus:outline-none focus:ring-2 focus:ring-hub-green/20"
          />
        </div>
        {category && <input type="hidden" name="category" value={category} />}
        <select
          name="year"
          defaultValue={query.year ?? ""}
          className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 text-sm"
        >
          <option value="">All years</option>
          {years.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-[var(--radius-control)] bg-hub-green px-4 py-2.5 text-sm font-medium text-white"
        >
          Filter
        </button>
      </form>

      <div className="mb-5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {CATEGORIES.map((item) => {
          const active = (category ?? "All") === item;
          const params = new URLSearchParams();
          if (item !== "All") params.set("category", item);
          if (search) params.set("q", search);
          if (query.year) params.set("year", query.year);
          return (
            <Link
              key={item}
              href={`/showcase${params.toString() ? `?${params.toString()}` : ""}`}
              className={
                active
                  ? "shrink-0 rounded-full bg-hub-green px-3.5 py-2 text-xs font-medium text-white"
                  : "shrink-0 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-medium text-muted hover:text-ink"
              }
            >
              {item}
            </Link>
          );
        })}
      </div>

      {projects.length === 0 ? (
        <Card>
          <EmptyState
            icon={<LayoutGrid className="h-6 w-6" />}
            title="No projects match"
            description="Try another category, or be the first to submit work from this year."
            action={
              <ButtonLink href="/showcase/new" size="sm" variant="secondary">
                Submit a project
              </ButtonLink>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/showcase/${project.id}`}
              className="group overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface transition-shadow hover:shadow-md"
            >
              <div className="flex h-40 items-center justify-center overflow-hidden bg-hub-green-soft">
                {project.media_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={project.media_url}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <span className="text-3xl font-semibold text-hub-green/40">
                    {project.title.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="p-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="blue">{project.category}</Badge>
                  <Badge>{project.year}</Badge>
                  {project.featured && <Badge tone="gold">Featured</Badge>}
                </div>
                <p className="mt-2 line-clamp-2 text-sm font-semibold text-ink group-hover:text-hub-green">
                  {project.title}
                </p>
                <p className="mt-0.5 text-xs text-muted">{project.team_name}</p>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">
                  {project.summary}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
