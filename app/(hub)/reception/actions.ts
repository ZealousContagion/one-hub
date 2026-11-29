"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function fail(message: string) {
  redirect(`/reception?error=${encodeURIComponent(message)}`);
}

export async function setStaffStatus(formData: FormData) {
  const state = String(formData.get("state") ?? "in_office");
  const freeUntil = String(formData.get("free_until") ?? "");
  const busyUntil = String(formData.get("busy_until") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  const allowed = ["in_office", "in_meeting", "wfh", "out", "on_leave"];
  if (!allowed.includes(state)) fail("Pick a valid status");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Harare" });
  const toIso = (value: string) => (value ? new Date(`${today}T${value}:00+02:00`).toISOString() : null);

  const { error } = await supabase.from("staff_status").upsert(
    {
      user_id: user.id,
      state,
      free_until: state === "in_office" ? toIso(freeUntil) : null,
      busy_until: state === "in_meeting" ? toIso(busyUntil) : null,
      note: note || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (error) fail(error.message);

  revalidatePath("/reception");
  revalidatePath("/");
  redirect("/reception?updated=1");
}

export async function checkInVisitor(formData: FormData) {
  const name = String(formData.get("full_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const host = String(formData.get("host") ?? "");
  const purpose = String(formData.get("purpose") ?? "").trim();

  if (name.length < 2) fail("Enter the visitor name");
  if (purpose.length < 2) fail("Enter the purpose of the visit");

  const supabase = await createClient();
  const { error } = await supabase.rpc("check_in_visitor", {
    p_full_name: name,
    p_phone: phone || null,
    p_host: host || null,
    p_purpose: purpose,
  });

  if (error) fail(error.message.replace(/^.*?:\s*/, ""));

  revalidatePath("/reception");
  revalidatePath("/");
  redirect("/reception?checkedin=1");
}

export async function checkOutVisitor(formData: FormData) {
  const visitorId = String(formData.get("visitor_id") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("check_out_visitor", { p_visitor_id: visitorId });

  if (error) fail(error.message.replace(/^.*?:\s*/, ""));

  revalidatePath("/reception");
  revalidatePath("/");
  redirect("/reception?checkedout=1");
}
