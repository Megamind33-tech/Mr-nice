"use client";

// Adapted from Lumio: uploads go to the platform's club image store (POST /api/images, served at /media/<key>).

export type Upload = { id: string; name: string; mime: string; size: number; width: number | null; height: number | null; url: string; createdAt: number };

export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const MAX_UPLOAD_MB = 6;

type Listener = (upload: Upload) => void;
const listeners = new Set<Listener>();

/** Lets the uploads panel refresh when an image is uploaded via drop or paste. */
export function onUploaded(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function imageSize(file: File): Promise<{ width: number | null; height: number | null }> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return { width: null, height: null };
  }
}

export async function uploadImage(file: File): Promise<Upload> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) throw new Error(`${file.name}: only PNG, JPEG and WebP are supported`);
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new Error(`${file.name} is larger than ${MAX_UPLOAD_MB} MB`);
  const res = await fetch("/api/images", { method: "POST", body: file, credentials: "same-origin" });
  const data = (await res.json().catch(() => ({}))) as { key?: string; error?: string };
  if (!res.ok || !data.key) throw new Error(data.error ?? `Upload failed (${res.status})`);
  const upload: Upload = { id: data.key, name: file.name, mime: file.type, size: file.size, ...(await imageSize(file)), url: `/media/${data.key}`, createdAt: Date.now() };
  for (const l of listeners) l(upload);
  return upload;
}
