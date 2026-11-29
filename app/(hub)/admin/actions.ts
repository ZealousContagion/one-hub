"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils";

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

/** Resolves the service-role client or stops with a clear message. */
function serviceClient() {
  try {
    return createAdminClient();
  } catch {
    return fail(
      "/admin/people",
      "Set SUPABASE_SERVICE_ROLE_KEY to manage accounts",
    );
  }
}

export async function createUser(formData: FormData) {
  await requireAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const role = String(formData.get("role") ?? "student");
  const password = String(formData.get("password") ?? "");

  if (!email.includes("@")) fail("/admin/people", "Enter a valid email address");
  if (fullName.length < 2) fail("/admin/people", "Enter the person's full name");
  if (password.length < 12) fail("/admin/people", "The initial password needs 12+ characters");
  if (!["admin", "staff", "student", "visitor"].includes(role)) fail("/admin/people", "Pick a role");

  const admin = serviceClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (error) fail("/admin/people", error.message);

  // The signup trigger always creates a student profile, because auth metadata
  // is client-controlled. The trusted role is written here, with the service
  // role, only after the account exists.
  if (data.user && role !== "student") {
    const { error: roleError } = await admin
      .from("profiles")
      .update({ role })
      .eq("id", data.user.id);
    if (roleError) fail("/admin/people", roleError.message);
  }

  revalidatePath("/admin/people");
  redirect(`/admin/people?created=${encodeURIComponent(email)}`);
}

export async function updateRole(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("user_id") ?? "");
  const role = String(formData.get("role") ?? "");
  if (!["admin", "staff", "student", "visitor"].includes(role)) fail("/admin/people", "Invalid role");

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
  if (error) fail("/admin/people", error.message);

  revalidatePath("/admin/people");
  redirect("/admin/people?updated=role");
}

export async function toggleBlock(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("user_id") ?? "");
  const blocked = String(formData.get("blocked") ?? "0") === "1";

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ is_blocked: blocked })
    .eq("id", userId);
  if (error) fail("/admin/people", error.message);

  revalidatePath("/admin/people");
  redirect(`/admin/people?${blocked ? "blocked" : "unblocked"}=1`);
}

export async function resetUserPassword(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("user_id") ?? "");
  const password = String(formData.get("password") ?? "");

  if (password.length < 12) fail("/admin/people", "Use at least 12 characters");

  const admin = serviceClient();
  const { error } = await admin.auth.admin.updateUserById(userId, { password });
  if (error) fail("/admin/people", error.message);

  revalidatePath("/admin/people");
  redirect("/admin/people?reset=1");
}

export async function saveSpace(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "room");
  const capacity = Number(formData.get("capacity") ?? 1);
  const location = String(formData.get("location") ?? "").trim();
  const amenities = String(formData.get("amenities") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const requiresApproval = formData.get("requires_approval") === "on";
  const isActive = formData.get("is_active") === "on";

  if (name.length < 2) fail("/admin/spaces", "Give the space a name");
  if (!Number.isFinite(capacity) || capacity < 1) fail("/admin/spaces", "Capacity must be at least 1");

  const payload = {
    name,
    slug: slugify(name),
    kind: kind === "desk_pool" ? "desk_pool" : "room",
    capacity: Math.floor(capacity),
    location: location || null,
    amenities,
    requires_approval: requiresApproval,
    is_active: isActive,
  };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("resources").update(payload).eq("id", id)
    : await supabase.from("resources").insert(payload);

  if (error) fail("/admin/spaces", error.message);

  revalidatePath("/admin/spaces");
  revalidatePath("/rooms");
  redirect("/admin/spaces?saved=1");
}

export async function reviewProject(formData: FormData) {
  await requireAdmin();
  const projectId = String(formData.get("project_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "");
  const featured = formData.get("featured") === "on";

  if (!["approved", "rejected"].includes(decision)) {
    fail(`/admin/showcase/${projectId}`, "Choose approve or reject");
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_showcase_project", {
    p_project_id: projectId,
    p_decision: decision,
    p_reason: reason || null,
  });

  if (error) fail(`/admin/showcase/${projectId}`, error.message.replace(/^.*?:\s*/, ""));

  if (decision === "approved") {
    await supabase.from("showcase_projects").update({ featured }).eq("id", projectId);
  }

  revalidatePath("/showcase");
  revalidatePath("/admin");
  redirect("/admin?reviewed=1");
}
