"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { addComment } from "@/app/actions/video";
import { addChapter } from "@/app/actions/video";

/** Counts the view once the player has started, not just on page load. */
export function ViewPing({ id }: { id: string }) {
  useEffect(() => {
    let sent = false; let el: HTMLVideoElement | null = null;
    const go = () => { if (sent) return; sent = true; fetch(`/api/videos/${id}/view`, { method: "POST" }).catch(() => {}); };
    const t = setInterval(() => { el = document.getElementById("main-player") as HTMLVideoElement | null; if (el) { clearInterval(t); el.addEventListener("play", go, { once: true }); } }, 150);
    return () => { clearInterval(t); el?.removeEventListener("play", go); };
  }, [id]);
  return null;
}

export function ShareButton() {
  const [done, setDone] = useState(false);
  const [at, setAt] = useState(false);
  async function copy() {
    const url = new URL(location.href); url.searchParams.delete("t");
    if (at) { const v = document.getElementById("main-player") as HTMLVideoElement | null; if (v && v.currentTime > 1) url.searchParams.set("t", String(Math.floor(v.currentTime))); }
    try { await navigator.clipboard.writeText(url.toString()); setDone(true); setTimeout(() => setDone(false), 2000); } catch { prompt("Copy this link", url.toString()); }
  }
  return (
    <span className="flex items-center gap-3">
      <label className="hidden items-center gap-1.5 text-xs text-black/60 sm:flex"><input type="checkbox" checked={at} onChange={(e) => setAt(e.target.checked)} /> Start at current time</label>
      <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-full bg-[#f4f5ef] px-4 py-2 text-sm font-semibold hover:bg-black/10">
        {done ? <><Check className="size-4" /> Link copied</> : <><Link2 className="size-4" /> Share</>}
      </button>
    </span>
  );
}

export function CommentForm({ videoId, parent, compact }: { videoId: string; parent?: string; compact?: boolean }) {
  const [state, action, pending] = useActionState(addComment.bind(null, videoId), undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.values?.posted === "1") ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className={compact ? "mt-2 grid gap-2" : "mb-6 grid gap-2"}>
      {parent && <input type="hidden" name="parent" value={parent} />}
      <label htmlFor={`c-body-${parent ?? "new"}`} className="sr-only">{parent ? "Write a reply" : "Add a comment"}</label>
      <textarea id={`c-body-${parent ?? "new"}`} name="body" rows={2} maxLength={500} required placeholder={parent ? "Write a reply" : "Add a comment"} defaultValue={state?.error ? state.values?.body : ""} className="w-full rounded-xl border border-black/20 bg-[#f4f5ef] px-4 py-3 outline-none focus:border-black" />
      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-full bg-black px-5 py-2 text-sm font-semibold text-white hover:bg-[#c9f53b] hover:text-black disabled:opacity-60">{pending ? "Posting..." : parent ? "Reply" : "Comment"}</button>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      </div>
    </form>
  );
}

export function ChapterForm({ videoId }: { videoId: string }) {
  const [state, action, pending] = useActionState(addChapter.bind(null, videoId), undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.values?.saved === "1") ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="flex flex-wrap items-start gap-2">
      <input name="time" required placeholder="12:30" aria-label="Time" defaultValue={state?.error ? state.values?.time : ""} className="h-10 w-24 border border-black/20 bg-[#f4f5ef] px-3 text-sm outline-none focus:border-black" />
      <input name="label" required maxLength={80} placeholder="Goal, half-time, penalty..." aria-label="Chapter name" defaultValue={state?.error ? state.values?.label : ""} className="h-10 min-w-48 flex-1 border border-black/20 bg-[#f4f5ef] px-3 text-sm outline-none focus:border-black" />
      <button disabled={pending} className="h-10 bg-black px-4 text-sm font-semibold text-white hover:bg-[#c9f53b] hover:text-black disabled:opacity-60">{pending ? "Adding..." : "Add chapter"}</button>
      {state?.error && <p role="alert" className="basis-full text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
