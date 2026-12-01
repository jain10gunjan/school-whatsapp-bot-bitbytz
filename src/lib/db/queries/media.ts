import type { MediaAsset } from "@/lib/db/types";
import { mapMediaAsset } from "@/lib/db/types";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { supabase } from "@/lib/supabase/server";
import { config } from "@/lib/config";
import { SCHOOL } from "@/lib/bot/school/data";

export async function latestBrochure(): Promise<MediaAsset | null> {
  const { data, error } = await supabase
    .from(T.MediaAsset)
    .select("*")
    .eq("kind", "brochure")
    .order("createdAt", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapMediaAsset(data as Record<string, unknown>);
}

export async function resolveBrochureDocument(): Promise<{
  path: string;
  filename: string;
  caption: { hinglish: string; en: string };
  link?: string;
}> {
  if (config.school.brochurePathOverride) {
    return {
      path: config.school.brochurePathOverride,
      filename: SCHOOL.brochure.filename,
      caption: SCHOOL.brochure.caption,
      link: config.school.brochurePathOverride.startsWith("http")
        ? config.school.brochurePathOverride
        : undefined,
    };
  }
  try {
    const asset = await latestBrochure();
    if (asset?.publicUrl) {
      return {
        path: asset.publicUrl,
        filename: asset.filename || SCHOOL.brochure.filename,
        caption: SCHOOL.brochure.caption,
        link: asset.publicUrl,
      };
    }
  } catch {
    // fall through to static public file
  }
  return {
    path: SCHOOL.brochure.path,
    filename: SCHOOL.brochure.filename,
    caption: SCHOOL.brochure.caption,
  };
}

export async function insertMediaAsset(input: {
  kind: string;
  filename: string;
  storagePath: string;
  publicUrl: string | null;
  mimeType?: string;
  bytes?: number | null;
  uploadedBy?: string | null;
}): Promise<MediaAsset> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from(T.MediaAsset)
    .insert({
      id: newId(),
      kind: input.kind,
      filename: input.filename,
      storagePath: input.storagePath,
      publicUrl: input.publicUrl,
      mimeType: input.mimeType || "application/pdf",
      bytes: input.bytes ?? null,
      uploadedBy: input.uploadedBy || null,
      createdAt: now,
      updatedAt: now,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message || "media_insert_failed");
  return mapMediaAsset(data as Record<string, unknown>);
}

export async function uploadPdfToStorage(input: {
  kind: "brochure" | "inbox_upload";
  filename: string;
  bytes: Buffer;
  uploadedBy?: string | null;
}): Promise<MediaAsset> {
  const bucket = config.school.storageBucket;
  const safeName = input.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${input.kind}/${Date.now()}_${safeName}`;

  const { error: upErr } = await supabase.storage.from(bucket).upload(storagePath, input.bytes, {
    contentType: "application/pdf",
    upsert: false,
  });
  if (upErr) throw new Error(upErr.message);

  const { data: pub } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return insertMediaAsset({
    kind: input.kind,
    filename: input.filename,
    storagePath,
    publicUrl: pub.publicUrl,
    mimeType: "application/pdf",
    bytes: input.bytes.length,
    uploadedBy: input.uploadedBy,
  });
}
