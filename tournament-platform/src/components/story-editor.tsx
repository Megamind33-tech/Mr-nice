"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDown, ArrowUp, GripVertical, ImageIcon, Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { saveStory } from "@/app/actions/news";
import { BLOCK_TYPES, blankBlock, type Block, type BlockType } from "@/lib/site/story";
import { videoEmbed } from "@/lib/site/spec";
import { btnGhost, btnLime, btnPrimary } from "./workspace/ui";

export type StoryValues = { id: string; title: string; category: string; imageKey: string; excerpt: string; status: "draft" | "published" | "scheduled"; publishAt: string; blocks: Block[] };
const field = "w-full rounded-md border border-black/20 bg-white px-3 py-2 text-[15px] outline-none focus:border-black focus:ring-2 focus:ring-[#c9f53b]";
const small = "text-xs font-semibold uppercase tracking-wider text-black/55";

async function upload(file: File): Promise<string> {
  const r = await fetch("/api/images", { method: "POST", body: file });
  const j = (await r.json().catch(() => ({}))) as { key?: string; error?: string };
  if (!r.ok || !j.key) throw new Error(j.error ?? "Upload failed. Use a JPG, PNG or WebP photo under 8 MB.");
  return j.key;
}
function Photo({ value, onChange, label, big }: { value: string; onChange: (k: string) => void; label: string; big?: boolean }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => input.current?.click()} aria-label={`${label}: choose a photo`} className={`grid shrink-0 place-items-center overflow-hidden rounded-md border border-dashed border-black/30 bg-black/[.03] hover:border-black ${big ? "h-28 w-48" : "h-20 w-32"}`}>
          {value ? <img src={`/media/${value}`} alt="" className="size-full object-cover" /> : busy ? <Loader2 className="size-5 animate-spin" /> : <ImageIcon className="size-5 text-black/50" />}</button>
        <div className="grid gap-1"><button type="button" onClick={() => input.current?.click()} className={btnGhost}>{value ? "Change photo" : "Upload photo"}</button>{value && <button type="button" onClick={() => onChange("")} className="text-left text-xs underline text-black/60">Remove</button>}</div>
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={`${label} file`} onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setBusy(true); setErr(""); try { onChange(await upload(f)); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); e.target.value = ""; } }} />
      {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
    </div>
  );
}
const Grow = ({ value, onChange, rows = 4, label, className = "" }: { value: string; onChange: (v: string) => void; rows?: number; label: string; className?: string }) => (
  <textarea aria-label={label} value={value} rows={rows} onChange={(e) => onChange(e.target.value)} className={`${field} resize-y ${className}`} />
);

function BlockEditor({ b, set }: { b: Block; set: (n: Block) => void }) {
  switch (b.t) {
    case "p": return <Grow label="Paragraph" value={b.text} rows={5} onChange={(text) => set({ ...b, text })} />;
    case "h2": return <input aria-label="Heading" value={b.text} maxLength={160} onChange={(e) => set({ ...b, text: e.target.value })} placeholder="Heading" className={`${field} text-2xl font-bold`} />;
    case "h3": return <input aria-label="Subheading" value={b.text} maxLength={160} onChange={(e) => set({ ...b, text: e.target.value })} placeholder="Subheading" className={`${field} text-lg font-bold`} />;
    case "image": return <div className="grid gap-2"><Photo label="Story photo" value={b.key} onChange={(key) => set({ ...b, key })} /><input aria-label="Photo caption" value={b.caption} maxLength={200} onChange={(e) => set({ ...b, caption: e.target.value })} placeholder="Caption (optional)" className={field} /></div>;
    case "quote": return <div className="grid gap-2"><Grow label="Quote" value={b.text} rows={3} onChange={(text) => set({ ...b, text })} className="text-lg italic" /><input aria-label="Who said it" value={b.by} maxLength={80} onChange={(e) => set({ ...b, by: e.target.value })} placeholder="Who said it" className={field} /></div>;
    case "video": return <div className="grid gap-1.5"><input aria-label="Video link" value={b.url} maxLength={400} onChange={(e) => set({ ...b, url: e.target.value })} placeholder="https://youtube.com/watch?v=…" className={field} />
      {b.url && !videoEmbed(b.url) && <p role="alert" className="text-xs text-red-700">Use a YouTube, Vimeo or MP4 link.</p>}
      {b.url && videoEmbed(b.url) && <p className="text-xs text-black/60">Looks good. The video plays inside the story.</p>}</div>;
    case "list": return <div className="grid gap-1.5">{b.items.map((it, i) => <div key={i} className="flex gap-1.5"><input aria-label={`List item ${i + 1}`} value={it} maxLength={200} onChange={(e) => set({ ...b, items: b.items.map((x, j) => (j === i ? e.target.value : x)) })} className={field} /><button type="button" aria-label={`Remove item ${i + 1}`} onClick={() => set({ ...b, items: b.items.filter((_, j) => j !== i) })} className="grid size-10 shrink-0 place-items-center rounded-md border border-black/15 hover:border-red-600"><Minus className="size-4" /></button></div>)}
      {b.items.length < 20 && <button type="button" onClick={() => set({ ...b, items: [...b.items, ""] })} className={`${btnGhost} justify-self-start`}><Plus className="size-4" />Add item</button>}</div>;
    case "hr": return <hr className="my-2 border-black/30" />;
  }
}

/** Write a story: headline, cover, blocks (paragraphs, headings, photos, quotes, video, lists), then keep as a draft, publish, or schedule. */
export function StoryEditor({ v, clubSlug }: { v: StoryValues; clubSlug: string }) {
  const router = useRouter();
  const [s, setS] = useState(v);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const update = (p: Partial<StoryValues>) => setS((o) => ({ ...o, ...p }));
  const setBlock = (i: number, n: Block) => update({ blocks: s.blocks.map((b, j) => (j === i ? n : b)) });
  const move = (i: number, to: number) => { if (to < 0 || to >= s.blocks.length) return; const a = [...s.blocks]; const [it] = a.splice(i, 1); a.splice(to, 0, it); update({ blocks: a }); };
  const add = (t: BlockType) => update({ blocks: [...s.blocks, blankBlock(t)] });
  const save = (status: StoryValues["status"]) => start(async () => {
    setMsg(null);
    const r = await saveStory(s.id, { title: s.title, category: s.category, imageKey: s.imageKey, excerpt: s.excerpt, status, publishAt: s.publishAt, blocks: s.blocks });
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setMsg({ ok: true, text: status === "published" ? "Published. It is on your website now and followers are notified." : status === "scheduled" ? "Scheduled. It will go live at the time you chose." : "Draft saved. Only your club can see it." });
    update({ id: r.id, status });
    // A new story gets its own address without reloading the page, so the editor keeps what is on screen.
    if (!s.id) window.history.replaceState(null, "", `/dashboard/site/news/${r.id}`); else router.refresh();
  });
  const live = s.status === "published" && s.id;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid gap-5">
        <label className="grid gap-1.5"><span className={small}>Headline</span><input value={s.title} maxLength={140} onChange={(e) => update({ title: e.target.value })} placeholder="Comets win the derby in stoppage time" className={`${field} h-14 text-2xl font-bold`} /></label>
        <div className="grid gap-1.5"><span className={small}>Cover photo</span><Photo big label="Cover photo" value={s.imageKey} onChange={(imageKey) => update({ imageKey })} /></div>
        <div className="grid gap-3" role="list" aria-label="Story content">
          {s.blocks.map((b, i) => (
            <div key={b.id} role="listitem" draggable onDragStart={(e) => { e.dataTransfer.setData("text/story-block", String(i)); e.dataTransfer.effectAllowed = "move"; }}
              onDragOver={(e) => { if (e.dataTransfer.types.includes("text/story-block")) { e.preventDefault(); setOver(i); } }} onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); const from = Number(e.dataTransfer.getData("text/story-block")); if (Number.isInteger(from)) move(from, i); }}
              className={`rounded-lg border bg-white ${over === i ? "border-[#7aa300] ring-2 ring-[#c9f53b]" : "border-black/12"}`}>
              <div className="flex items-center gap-1 border-b border-black/8 px-2 py-1.5"><GripVertical className="size-4 cursor-grab text-black/40" aria-hidden /><span className={`${small} flex-1`}>{BLOCK_TYPES.find((x) => x.t === b.t)?.label}</span>
                <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)} className="grid size-8 place-items-center rounded hover:bg-black/5 disabled:opacity-30"><ArrowUp className="size-4" /></button>
                <button type="button" aria-label="Move down" disabled={i === s.blocks.length - 1} onClick={() => move(i, i + 1)} className="grid size-8 place-items-center rounded hover:bg-black/5 disabled:opacity-30"><ArrowDown className="size-4" /></button>
                <button type="button" aria-label="Delete block" onClick={() => update({ blocks: s.blocks.filter((_, j) => j !== i) })} className="grid size-8 place-items-center rounded hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button></div>
              <div className="p-3"><BlockEditor b={b} set={(n) => setBlock(i, n)} /></div>
            </div>))}
          {!s.blocks.length && <p className="rounded-lg border border-dashed border-black/25 p-6 text-center text-sm text-black/60">Start with a paragraph, then add photos, quotes and video as you go.</p>}
        </div>
        <div><p className={`${small} mb-2`}>Add to the story</p><ul className="flex flex-wrap gap-2">{BLOCK_TYPES.map((t) => <li key={t.t}><button type="button" title={t.hint} onClick={() => add(t.t)} disabled={s.blocks.length >= 80} className={btnGhost}><Plus className="size-4" />{t.label}</button></li>)}</ul></div>
      </div>
      <aside className="grid content-start gap-4 lg:sticky lg:top-4 lg:self-start">
        <section className="grid gap-3 rounded-lg border border-black/12 bg-white p-4">
          <h2 className="text-sm font-semibold">Publish</h2>
          <fieldset className="grid gap-1.5"><legend className="sr-only">When</legend>
            {([["draft", "Keep as a draft", "Only your club sees it"], ["published", "Publish now", "Live on your site, followers notified"], ["scheduled", "Schedule", "Goes live at a time you pick"]] as const).map(([val, l, h]) => (
              <label key={val} className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-2.5 ${s.status === val ? "border-black bg-[#c9f53b]/25" : "border-black/12"}`}><input type="radio" name="status" checked={s.status === val} onChange={() => update({ status: val })} className="mt-1 accent-black" /><span><b className="block text-sm">{l}</b><span className="text-xs text-black/60">{h}</span></span></label>))}
          </fieldset>
          {s.status === "scheduled" && <label className="grid gap-1"><span className={small}>Goes live (UTC)</span><input type="datetime-local" value={s.publishAt} onChange={(e) => update({ publishAt: e.target.value })} className={field} /></label>}
          {msg && <p role={msg.ok ? "status" : "alert"} className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-800"}`}>{msg.text}</p>}
          <button type="button" disabled={pending} onClick={() => save(s.status)} className={s.status === "draft" ? btnPrimary : btnLime}>{pending ? <Loader2 className="size-4 animate-spin" /> : null}{s.status === "draft" ? "Save draft" : s.status === "scheduled" ? "Schedule story" : s.id && live ? "Update story" : "Publish story"}</button>
          {live && <Link href={`/clubs/${clubSlug}/news/${s.id}`} target="_blank" className={`${btnGhost} w-full`}>View on website</Link>}
        </section>
        <section className="grid gap-3 rounded-lg border border-black/12 bg-white p-4">
          <h2 className="text-sm font-semibold">Details</h2>
          <label className="grid gap-1"><span className={small}>Tag</span><input list="story-tags" value={s.category} maxLength={24} onChange={(e) => update({ category: e.target.value })} className={field} /><datalist id="story-tags">{["News", "Match report", "Club", "Interview", "Transfer", "Community", "Youth"].map((t) => <option key={t} value={t} />)}</datalist></label>
          <label className="grid gap-1"><span className={small}>Short summary</span><textarea value={s.excerpt} maxLength={240} rows={3} onChange={(e) => update({ excerpt: e.target.value })} className={`${field} resize-y`} aria-describedby="sum-hint" /><span id="sum-hint" className="text-xs text-black/55">Shown on news cards, in Google results, and when the story is shared. {240 - s.excerpt.length} left.</span></label>
        </section>
      </aside>
    </div>
  );
}
