"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { uploadImage } from "@/lib/upload";

function message(error: { code?: string; message: string }): string {
  if (error.code === "23505") return error.message.replace(/^.*?:\s*/, "");
  if (error.code === "42501") return "You do not have permission to do that.";
  return error.message.replace(/^.*?:\s*/, "");
}

export async function borrowAsset(formData: FormData) {
  const code = String(formData.get("code") ?? "");
  const borrower = String(formData.get("borrower") ?? "");
  const dueDate = String(formData.get("due_date") ?? "");
  const condition = String(formData.get("condition") ?? "");

  if (!borrower) {
    redirect(`/assets/${code}?error=${encodeURIComponent("Choose who is taking the item")}`);
  }
  if (!dueDate) {
    redirect(`/assets/${code}?error=${encodeURIComponent("Set a return date")}`);
  }

  // Due by 17:00 Harare time on the chosen day.
  const dueAt = new Date(`${dueDate}T17:00:00+02:00`).toISOString();

  const supabase = await createClient();
  const { error } = await supabase.rpc("borrow_asset", {
    p_code: code,
    p_borrower: borrower,
    p_due_at: dueAt,
    p_condition: condition || null,
  });

  if (error) {
    redirect(`/assets/${code}?error=${encodeURIComponent(message(error))}`);
  }

  revalidatePath("/assets");
  revalidatePath(`/assets/${code}`);
  revalidatePath("/");
  redirect(`/assets/${code}?borrowed=1`);
}

export async function returnAsset(formData: FormData) {
  const code = String(formData.get("code") ?? "");
  const condition = String(formData.get("condition") ?? "");
  const damage = String(formData.get("damage_note") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("return_asset", {
    p_code: code,
    p_condition: condition || null,
    p_damage_note: damage || null,
  });

  if (error) {
    redirect(`/assets/${code}?error=${encodeURIComponent(message(error))}`);
  }

  revalidatePath("/assets");
  revalidatePath(`/assets/${code}`);
  revalidatePath("/");
  redirect(`/assets/${code}?returned=1`);
}

export async function createAsset(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const categoryId = String(formData.get("category_id") ?? "");
  const serial = String(formData.get("serial_no") ?? "").trim();
  const department = String(formData.get("department") ?? "").trim();
  const inventoryLocation = String(formData.get("inventory_location") ?? "").trim();
  const fundingSource = String(formData.get("funding_source") ?? "").trim();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  if (name.length < 2) {
    redirect(`/assets/new?error=${encodeURIComponent("Give the item a name")}`);
  }

  // Next sequential code, e.g. IH-AST-0011.
  const { data: last } = await supabase
    .from("assets")
    .select("code")
    .order("code", { ascending: false })
    .limit(1)
    .maybeSingle<{ code: string }>();

  const lastNumber = last ? Number(last.code.replace("IH-AST-", "")) : 0;
  const code = `IH-AST-${String((Number.isFinite(lastNumber) ? lastNumber : 0) + 1).padStart(4, "0")}`;

  const photo = formData.get("photo");
  const upload =
    photo instanceof File
      ? await uploadImage(supabase, "asset-photos", user.id, photo, code)
      : null;

  if (upload && !upload.ok) {
    redirect(`/assets/new?error=${encodeURIComponent(upload.error)}`);
  }

  const { error } = await supabase.from("assets").insert({
    code,
    name,
    category_id: categoryId || null,
    serial_no: serial || null,
    department: department || null,
    inventory_location: inventoryLocation || null,
    funding_source: fundingSource || null,
    photo_url: upload?.ok ? upload.url : null,
  });

  if (error) {
    redirect(`/assets/new?error=${encodeURIComponent(message(error))}`);
  }

  revalidatePath("/assets");
  redirect(`/assets/${code}?created=1`);
}

export async function retireAsset(formData: FormData) {
  const code = String(formData.get("code") ?? "");

  const supabase = await createClient();
  const { error } = await supabase
    .from("assets")
    .update({ status: "retired" })
    .eq("code", code);

  if (error) {
    redirect(`/assets/${code}?error=${encodeURIComponent(message(error))}`);
  }

  revalidatePath("/assets");
  redirect(`/assets/${code}?retired=1`);
}
