/** Rich news stories: a list of blocks, cleaned on the way in so a post can never carry markup or a stray link. Pure, shared by the editor, the actions and the public page. */
import { videoEmbed } from "./spec.ts";

export const MAX_BLOCKS = 80, MAX_TEXT = 6000, MAX_LIST = 20;
export type Block =
  | { id: string; t: "h2" | "h3" | "p"; text: string }
  | { id: string; t: "image"; key: string; caption: string }
  | { id: string; t: "quote"; text: string; by: string }
  | { id: string; t: "video"; url: string }
  | { id: string; t: "list"; items: string[] }
  | { id: string; t: "hr" };
export type BlockType = Block["t"];
export const BLOCK_TYPES: { t: BlockType; label: string; hint: string }[] = [
  { t: "p", label: "Paragraph", hint: "Body text." }, { t: "h2", label: "Heading", hint: "A big section heading." }, { t: "h3", label: "Subheading", hint: "A smaller heading." },
  { t: "image", label: "Photo", hint: "A photo with a caption." }, { t: "quote", label: "Quote", hint: "A pulled quote, like a player or coach." }, { t: "video", label: "Video", hint: "YouTube, Vimeo or an MP4 link." },
  { t: "list", label: "List", hint: "Bullet points, like a line-up." }, { t: "hr", label: "Divider", hint: "A line between parts." },
];
const KEY = /^[A-Za-z0-9][A-Za-z0-9._\/-]{2,199}$/, goodKey = (k: string) => KEY.test(k) && !k.includes("..");
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\u0000/g, "").slice(0, max) : "");
const id = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_-]{4,16}$/.test(v) ? v : Math.random().toString(36).slice(2, 10));

export function normalizeBlocks(input: unknown): Block[] {
  if (!Array.isArray(input)) return [];
  const out: Block[] = [], seen = new Set<string>();
  for (const raw of input.slice(0, MAX_BLOCKS)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    let bid = id(r.id); while (seen.has(bid)) bid = id(null); seen.add(bid);
    switch (r.t) {
      case "h2": case "h3": out.push({ id: bid, t: r.t, text: str(r.text, 160) }); break;
      case "p": out.push({ id: bid, t: "p", text: str(r.text, MAX_TEXT) }); break;
      case "image": { const key = str(r.key, 200); if (goodKey(key)) out.push({ id: bid, t: "image", key, caption: str(r.caption, 200) }); break; }
      case "quote": out.push({ id: bid, t: "quote", text: str(r.text, 500), by: str(r.by, 80) }); break;
      case "video": { const url = str(r.url, 400); out.push({ id: bid, t: "video", url: videoEmbed(url) ? url : "" }); break; }
      case "list": out.push({ id: bid, t: "list", items: (Array.isArray(r.items) ? r.items : []).slice(0, MAX_LIST).map((x) => str(x, 200)) }); break;
      case "hr": out.push({ id: bid, t: "hr" }); break;
    }
  }
  return out;
}
export const blankBlock = (t: BlockType): Block => {
  const i = id(null);
  switch (t) {
    case "image": return { id: i, t, key: "", caption: "" } as unknown as Block;
    case "quote": return { id: i, t, text: "", by: "" };
    case "video": return { id: i, t, url: "" };
    case "list": return { id: i, t, items: [""] };
    case "hr": return { id: i, t };
    default: return { id: i, t, text: "" };
  }
};

/** Plain text of a story: what cards, search and follower notifications show. */
export function blocksToText(blocks: Block[]): string {
  return blocks.map((b) => (b.t === "p" || b.t === "h2" || b.t === "h3" ? b.text : b.t === "quote" ? `“${b.text}”${b.by ? ` ${b.by}` : ""}` : b.t === "list" ? b.items.filter(Boolean).map((x) => `- ${x}`).join("\n") : b.t === "image" ? b.caption : "")).filter((x) => x.trim()).join("\n\n");
}
/** An older story written as plain text, as blocks: one paragraph per blank line. */
export const bodyToBlocks = (body: string): Block[] => body.split(/\n{2,}/).map((t) => t.trim()).filter(Boolean).map((text, i) => ({ id: `b${i}`, t: "p" as const, text }));
/** A story's blocks: its own, or its plain text turned into paragraphs. */
export const storyBlocks = (post: { blocks: unknown; body: string }): Block[] => { const b = normalizeBlocks(post.blocks); return b.length ? b : bodyToBlocks(post.body); };
/** Words per minute at 220: shown as "3 min read". */
export const readMinutes = (text: string) => Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 220));
/** Text for the card or the share preview: the club's excerpt, or the story's first part. */
export const excerptOf = (excerpt: string | null | undefined, body: string, n = 160) => (excerpt?.trim() || body.replace(/\s+/g, " ")).slice(0, n);
