"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CastButton } from "@/components/cast-button";
import { fmtClock } from "@/lib/time";

type Src = { key: string; height: number; mime: string; label: string };
export type PlayerProps = {
  videoId: string; poster?: string; original: { key: string; mime: string; height: number | null };
  renditions: { key: string; height: number; mime: string }[]; chapters: { id: string; atSec: number; label: string }[]; startAt?: number;
};

/**
 * Player with quality selection and chapters. Quality is chosen once at the start from the connection (Auto) or by the viewer;
 * it does not switch bitrate while playing. Sources are separate MP4 files, not an adaptive stream.
 */
export function VideoPlayer({ videoId, poster, original, renditions, chapters, startAt }: PlayerProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const castTarget = useCallback(() => ref.current, []);
  const sources: Src[] = [
    ...renditions.map((r) => ({ key: r.key, height: r.height, mime: r.mime, label: `${r.height}p` })),
    { key: original.key, height: original.height ?? 9999, mime: original.mime, label: original.height ? `Original (${original.height}p)` : "Original" },
  ].sort((a, b) => a.height - b.height);
  const [choice, setChoice] = useState<string>("auto");
  const [src, setSrc] = useState<Src>(sources.find((s) => s.key === original.key)!);
  const [now, setNow] = useState(0);
  const resume = useRef<{ t: number; play: boolean } | null>(startAt ? { t: startAt, play: false } : null);

  useEffect(() => {
    const v = ref.current; if (!v) return;
    const playable = sources.filter((s) => v.canPlayType(s.mime) !== "");
    const pool = playable.length ? playable : sources;
    let pick: Src;
    if (choice !== "auto") pick = pool.find((s) => s.key === choice) ?? pool[pool.length - 1];
    else {
      const nav = navigator as Navigator & { connection?: { downlink?: number; saveData?: boolean } };
      const mbps = nav.connection?.downlink ?? 10; const save = nav.connection?.saveData;
      const cap = save || mbps < 1.5 ? 360 : mbps < 4 ? 720 : 99999;
      pick = [...pool].reverse().find((s) => s.height <= cap) ?? pool[0];
    }
    setSrc((cur) => {
      if (cur.key === pick.key) return cur;
      if (v) resume.current = { t: v.currentTime || resume.current?.t || 0, play: !v.paused };
      return pick;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choice]);

  function onLoaded() {
    const v = ref.current; const r = resume.current; if (!v || !r) return;
    v.currentTime = r.t; if (r.play) v.play().catch(() => {}); resume.current = null;
  }
  const seek = (t: number) => { const v = ref.current; if (!v) return; v.currentTime = t; v.play().catch(() => {}); v.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
  const active = [...chapters].reverse().find((c) => c.atSec <= now + 0.25);

  return (
    <div>
      <video ref={ref} id="main-player" data-video={videoId} key={src.key} controls preload="metadata" playsInline poster={poster} src={`/media/${src.key}`}
        onLoadedMetadata={onLoaded} onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} className="aspect-video w-full rounded-2xl bg-black" />
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
        {sources.length > 1 && (
          <label className="flex items-center gap-2 text-black/70">Quality
            <select value={choice} onChange={(e) => setChoice(e.target.value)} className="rounded-lg bg-[#f4f5ef] px-2 py-1 font-semibold text-black">
              <option value="auto">Auto{choice === "auto" ? ` (${src.label})` : ""}</option>
              {[...sources].reverse().map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </label>
        )}
        <CastButton key={src.key} target={castTarget} className="rounded-lg bg-[#f4f5ef] px-2.5 py-1 font-semibold text-black hover:bg-black hover:text-white" />
        {active && <span className="text-black/60">Now: <b className="text-black">{active.label}</b></span>}
      </div>
      {chapters.length > 0 && (
        <ol aria-label="Chapters" className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {chapters.map((c) => (
            <li key={c.id}><button type="button" onClick={() => seek(c.atSec)} className={`flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${active?.id === c.id ? "bg-black text-white" : "bg-[#f4f5ef] hover:bg-black/10"}`}><span className="font-semibold tabular-nums">{fmtClock(c.atSec)}</span>{c.label}</button></li>
          ))}
        </ol>
      )}
    </div>
  );
}
