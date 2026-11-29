"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fromHubDateTime } from "@/lib/utils";

function backTo(slug: string, date: string, params: Record<string, string> = {}) {
  const search = new URLSearchParams({ date, ...params });
  return `/rooms/${slug}?${search.toString()}`;
}

function message(error: { code?: string; message: string }): string {
  if (error.code === "23P01") {
    return "That slot was just taken. Pick another time.";
  }
  if (error.code === "42501") return "You do not have permission to do that.";
  return error.message.replace(/^.*?:\s*/, "");
}

export async function createBooking(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const resourceId = String(formData.get("resource_id") ?? "");
  const date = String(formData.get("date") ?? "");
  const start = String(formData.get("start") ?? "");
  const end = String(formData.get("end") ?? "");
  const purpose = String(formData.get("purpose") ?? "").trim();

  if (!resourceId || !date || !start || !end) {
    redirect(backTo(slug, date, { error: "Choose a date and both times" }));
  }

  let startsAt: string;
  let endsAt: string;
  try {
    startsAt = fromHubDateTime(date, start).toISOString();
    endsAt = fromHubDateTime(date, end).toISOString();
  } catch {
    redirect(backTo(slug, date, { error: "Those times are not valid" }));
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_booking", {
    p_resource_id: resourceId,
    p_starts_at: startsAt,
    p_ends_at: endsAt,
    p_purpose: purpose,
  });

  if (error) {
    redirect(backTo(slug, date, { error: message(error) }));
  }

  revalidatePath("/rooms");
  revalidatePath(`/rooms/${slug}`);
  revalidatePath("/");
  redirect(backTo(slug, date, { booked: "1" }));
}

export async function checkInBooking(formData: FormData) {
  const bookingId = String(formData.get("booking_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const date = String(formData.get("date") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("check_in_booking", { p_booking_id: bookingId });

  if (error) {
    redirect(backTo(slug, date, { error: message(error) }));
  }

  revalidatePath("/rooms");
  revalidatePath(`/rooms/${slug}`);
  revalidatePath("/");
  redirect(backTo(slug, date, { checkedin: "1" }));
}

export async function approveBooking(formData: FormData) {
  const bookingId = String(formData.get("booking_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const date = String(formData.get("date") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_booking", { p_booking_id: bookingId });

  if (error) {
    redirect(backTo(slug, date, { error: message(error) }));
  }

  revalidatePath("/rooms");
  revalidatePath(`/rooms/${slug}`);
  revalidatePath("/");
  redirect(backTo(slug, date, { approved: "1" }));
}

export async function cancelBooking(formData: FormData) {
  const bookingId = String(formData.get("booking_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const date = String(formData.get("date") ?? "");
  const reason = String(formData.get("reason") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_booking", {
    p_booking_id: bookingId,
    p_reason: reason || null,
  });

  if (error) {
    redirect(backTo(slug, date, { error: message(error) }));
  }

  revalidatePath("/rooms");
  revalidatePath(`/rooms/${slug}`);
  revalidatePath("/");
  redirect(backTo(slug, date, { cancelled: "1" }));
}
