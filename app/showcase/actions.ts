"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { uploadImage } from "@/lib/upload";

function fail(message: string) {
  redirect(`/showcase/new?error=${encodeURIComponent(message)}`);
}

export async function submitProject(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const team = String(formData.get("team_name") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const problem = String(formData.get("problem_solved") ?? "").trim();
  const category = String(formData.get("category") ?? "App");
  const year = Number(formData.get("year") ?? new Date().getFullYear());
  const repo = String(formData.get("repo") ?? "").trim();
  const demo = String(formData.get("demo") ?? "").trim();
  const department = String(formData.get("department") ?? "").trim();
  const supervisor = String(formData.get("supervisor") ?? "").trim();
  const academicTrack = String(formData.get("academic_track") ?? "").trim();

  if (title.length < 3) fail("Give the project a title");
  if (team.length < 2) fail("Name the team");
  if (summary.length < 20) fail("Write at least a sentence in the summary");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/showcase/new");

  const media = formData.get("media");
  const upload =
    media instanceof File
      ? await uploadImage(supabase, "showcase-media", user.id, media, "project")
      : null;

  if (upload && !upload.ok) fail(upload.error);

  const links: Record<string, string> = {};
  if (repo) links.Repository = repo;
  if (demo) links["Live demo"] = demo;

  const { error } = await supabase.from("showcase_projects").insert({
    title,
    team_name: team,
    summary,
    description: description || null,
    problem_solved: problem || null,
    category,
    year: Number.isFinite(year) ? year : new Date().getFullYear(),
    media_url: upload?.ok ? upload.url : null,
    links,
    department: department || null,
    supervisor_name: supervisor || null,
    academic_track: academicTrack || null,
    owner_id: user.id,
    status: "pending",
  });

  if (error) fail(error.message);

  revalidatePath("/showcase");
  redirect("/showcase?submitted=1");
}

export async function withdrawProject(formData: FormData) {
  const projectId = String(formData.get("project_id") ?? "");
  const supabase = await createClient();

  const { error } = await supabase
    .from("showcase_projects")
    .update({ status: "draft" })
    .eq("id", projectId);

  if (error) fail(error.message);

  revalidatePath("/showcase");
  redirect("/showcase?withdrawn=1");
}
