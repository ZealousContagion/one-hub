"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { uploadImage } from "@/lib/upload";
import { fromHubDateTime } from "@/lib/utils";

function fail(path: string, error: string): never {
  redirect(`${path}?error=${encodeURIComponent(error)}`);
}

export async function createEvent(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const date = String(formData.get("date") ?? "");
  const start = String(formData.get("start") ?? "");
  const end = String(formData.get("end") ?? "");
  const venue = String(formData.get("venue") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const department = String(formData.get("department") ?? "").trim();
  const audience = String(formData.get("audience") ?? "").trim();
  const isAcademic = formData.get("is_academic") === "on";

  if (title.length < 3) fail("/events/new", "Give the event a title");
  if (!date || !start || !end) fail("/events/new", "Set a date and both times");

  let startsAt: Date;
  let endsAt: Date;
  try {
    startsAt = fromHubDateTime(date, start);
    endsAt = fromHubDateTime(date, end);
  } catch {
    fail("/events/new", "Those times are not valid");
  }
  if (endsAt.getTime() <= startsAt.getTime()) fail("/events/new", "The end time must be after the start");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const poster = formData.get("poster");
  const upload =
    poster instanceof File
      ? await uploadImage(supabase, "event-posters", user.id, poster, "poster")
      : null;

  if (upload && !upload.ok) fail("/events/new", upload.error);

  const { error } = await supabase.from("events").insert({
    title,
    description: description || null,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    venue: venue || null,
    category: category || null,
    department: department || null,
    audience: audience || null,
    is_academic: isAcademic,
    poster_url: upload?.ok ? upload.url : null,
    created_by: user.id,
  });

  if (error) fail("/events/new", error.message);

  revalidatePath("/events");
  revalidatePath("/");
  redirect("/events?created=1");
}

export async function toggleRsvp(formData: FormData) {
  const eventId = String(formData.get("event_id") ?? "");
  const going = String(formData.get("going") ?? "1") === "1";
  const back = String(formData.get("back") ?? `/events/${eventId}`);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  if (going) {
    const { error } = await supabase
      .from("event_rsvps")
      .upsert(
        { event_id: eventId, user_id: user.id, status: "going" },
        { onConflict: "event_id,user_id" },
      );
    if (error) fail(back, error.message);
  } else {
    const { error } = await supabase
      .from("event_rsvps")
      .delete()
      .eq("event_id", eventId)
      .eq("user_id", user.id);
    if (error) fail(back, error.message);
  }

  revalidatePath("/events");
  revalidatePath(`/events/${eventId}`);
  redirect(back);
}

export async function deleteEvent(formData: FormData) {
  const eventId = String(formData.get("event_id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", eventId);
  if (error) fail(`/events/${eventId}`, error.message);

  revalidatePath("/events");
  revalidatePath("/");
  redirect("/events?deleted=1");
}

export async function postNotice(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const severity = String(formData.get("severity") ?? "info");
  const expires = String(formData.get("expires_on") ?? "");

  if (title.length < 3) fail("/events", "Give the notice a title");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase.from("notices").insert({
    title,
    body: body || null,
    severity: ["info", "warning", "critical"].includes(severity) ? severity : "info",
    expires_at: expires ? new Date(`${expires}T23:59:00+02:00`).toISOString() : null,
    created_by: user.id,
  });

  if (error) fail("/events", error.message);

  revalidatePath("/events");
  revalidatePath("/");
  redirect("/events?noticed=1");
}

export async function deactivateNotice(formData: FormData) {
  const noticeId = String(formData.get("notice_id") ?? "");
  const supabase = await createClient();
  await supabase.from("notices").update({ is_active: false }).eq("id", noticeId);

  revalidatePath("/events");
  revalidatePath("/");
  redirect("/events?noticed=1");
}
