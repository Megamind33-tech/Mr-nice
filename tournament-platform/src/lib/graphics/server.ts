import "server-only";
import { randomUUID } from "node:crypto";
import { storage } from "@/lib/storage";
import { renderGraphic } from "./compose";

/** Reads a stored club image into memory. */
export async function readMedia(key: string): Promise<Buffer | null> {
  if (!storage.isValidKey(key)) return null;
  const opened = await storage.open(key).catch(() => null);
  if (!opened) return null;
  const chunks: Buffer[] = [];
  for await (const c of opened.stream) chunks.push(Buffer.from(c as Uint8Array));
  return Buffer.concat(chunks);
}

export const renderPng = (spec: unknown, width?: number) => renderGraphic(spec, readMedia, width);

/** Stores an image and returns its storage key. */
export async function storeImage(bytes: Uint8Array, ext: "png" | "jpg" | "webp" = "png"): Promise<string> {
  const key = `${randomUUID()}.${ext}`;
  const w = await storage.create(key);
  await w.write(bytes); await w.end();
  return key;
}

export type ExportFormat = "png" | "jpg" | "webp";
export function pngResponse(body: Buffer, cache: string, name?: string, type = "image/png") {
  return new Response(new Uint8Array(body), {
    headers: { "Content-Type": type, "Cache-Control": cache, "X-Content-Type-Options": "nosniff", ...(name ? { "Content-Disposition": `attachment; filename="${name}"` } : {}) },
  });
}
