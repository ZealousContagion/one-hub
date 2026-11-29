import type { SupabaseClient } from "@supabase/supabase-js";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

export type UploadResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

/**
 * Uploads an image to a public bucket under the caller's user id, which is the
 * folder the storage policy allows. Returns the public URL.
 */
export async function uploadImage(
  supabase: SupabaseClient,
  bucket: "showcase-media" | "event-posters" | "asset-photos",
  userId: string,
  file: File | null,
  prefix: string,
): Promise<UploadResult | null> {
  if (!file || file.size === 0) return null;

  if (!ALLOWED.includes(file.type)) {
    return { ok: false, error: "Use a PNG, JPEG or WebP image." };
  }

  if (file.size > MAX_BYTES) {
    return { ok: false, error: "Images must be 5 MB or smaller." };
  }

  const extension = file.type.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg";
  const path = `${userId}/${prefix}-${Date.now()}.${extension}`;

  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type,
  });

  if (error) return { ok: false, error: "Upload failed. Try a smaller image." };

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { ok: true, url: data.publicUrl };
}
