"use client";
import { useRef, useState } from "react";
import { fmtClock } from "@/lib/analysis";

export type PlaylistClip = { id: string; label: string; note: string; startSec: number; endSec: number };

/** Plays a player's clips one after another from the single match video, with the coach's note under each. */
export function PlaylistPlayer({ token, clips }: { token: string; clips: PlaylistClip[] }) {
  const [i, setI] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const clip = clips[i];
  const go = (n: number) => { const k = Math.max(0, Math.min(clips.length - 1, n)); setI(k); const v = video.current; if (v) { v.currentTime = clips[k].startSec; void v.play(); } };
  return (
    <div>
      <div className="overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
        <video
          ref={video} src={`/api/analysis/clip/${token}/video#t=${clips[0].startSec}`} controls playsInline autoPlay muted className="aspect-video w-full"
          onTimeUpdate={(e) => { const v = e.currentTarget; if (v.currentTime >= clip.endSec) { if (i < clips.length - 1) go(i + 1); else { v.pause(); v.currentTime = clip.startSec; } } }}
        />
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div><p className="font-[family-name:var(--font-display)] text-2xl font-bold uppercase tracking-wide">{clip.label}</p>
          <p className="text-sm text-white/55">Clip {i + 1} of {clips.length} · {fmtClock(clip.startSec)} to {fmtClock(clip.endSec)}</p></div>
        <div className="flex gap-2">
          <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="h-10 rounded-[2px] border border-white/15 bg-white/[.06] px-4 text-sm font-semibold disabled:opacity-40">Back</button>
          <button type="button" onClick={() => go(i + 1)} disabled={i === clips.length - 1} className="h-10 rounded-[2px] bg-[#c9f53b] px-4 text-sm font-bold text-black disabled:opacity-40">Next</button>
        </div>
      </div>
      {clip.note && <div className="mt-4 rounded-2xl border border-white/10 bg-white/[.05] p-5"><p className="text-[11px] font-semibold uppercase tracking-[.14em] text-white/50">Coach&apos;s note</p><p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed">{clip.note}</p></div>}
      <ol className="mt-4 divide-y divide-white/10 border-t border-white/10">{clips.map((c, k) => (
        <li key={c.id}><button type="button" onClick={() => go(k)} aria-current={k === i} className={`flex w-full items-center justify-between gap-3 px-1 py-2.5 text-left text-sm transition hover:bg-white/[.05] ${k === i ? "text-[#c9f53b]" : "text-white/75"}`}><span className="font-semibold">{c.label}</span><span className="tabular-nums text-white/50">{fmtClock(c.startSec)}</span></button></li>))}</ol>
    </div>
  );
}
