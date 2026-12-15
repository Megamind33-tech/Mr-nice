import "server-only";
import { storage } from "@/lib/storage";
import { renderTicketPng as render, type RenderInput } from "./ticket-render-core.ts";

export type { RenderInput };

/** Reads a stored club image into memory (ticket artwork images are small: under 6 MB each). */
async function readMedia(key: string): Promise<Buffer | null> {
  const opened = await storage.open(key).catch(() => null);
  if (!opened) return null;
  const chunks: Buffer[] = [];
  for await (const c of opened.stream) chunks.push(Buffer.from(c as Uint8Array));
  return Buffer.concat(chunks);
}

/** The ticket's first page as a PNG, rendered from the studio design with the data filled in. */
export function renderTicketPng(input: RenderInput) {
  return render(input, readMedia);
}

export async function renderTicketDataUrl(input: RenderInput) {
  return `data:image/png;base64,${(await renderTicketPng(input)).toString("base64")}`;
}
