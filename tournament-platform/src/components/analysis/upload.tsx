"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Film, UploadCloud } from "lucide-react";
import { SPEEDS, DEFAULT_SPEED, estimateSeconds, formatEstimate, type Speed } from "@/lib/analysis-speed";

const field = "normal-case tracking-normal font-normal h-11 w-full rounded-[2px] border !bg-[#10141b] !text-white !border-white/15 px-3 text-sm text-white placeholder:text-white/35 [color-scheme:dark] focus-visible:outline-2 focus-visible:outline-[#c9f53b]";

/** Drop a video, name it, send it. The raw file streams straight to storage with a live progress bar. */
export function AnalysisUpload({ matches, personal = false }: { matches: { id: string; label: string }[]; personal?: boolean }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [title, setTitle] = useState("");
  const [matchId, setMatchId] = useState("");
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [rights, setRights] = useState(false);
  const [speed, setSpeed] = useState<Speed>(DEFAULT_SPEED);
  const [duration, setDuration] = useState(0);

  function choose(f: File | null) {
    setPicked(f); setDuration(0);
    if (!f) return;
    const v = document.createElement("video"), u = URL.createObjectURL(f);
    v.preload = "metadata"; v.onloadedmetadata = () => { setDuration(v.duration); URL.revokeObjectURL(u); }; v.onerror = () => URL.revokeObjectURL(u); v.src = u;
  }

  function send() {
    if (!picked) { setError("Choose a video first."); return; }
    if (!rights) { setError("Confirm that you have the right to film and analyse this video."); return; }
    setError(""); setPct(0);
    const q = new URLSearchParams({ title: title.trim() || picked.name.replace(/\.[^.]+$/, "") });
    if (matchId) q.set("matchId", matchId);
    q.set("rights", "1"); q.set("speed", speed);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/analysis?${q}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && setPct(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setPct(null);
      if (xhr.status === 200) { setPicked(null); setTitle(""); if (file.current) file.current.value = ""; router.refresh(); return; }
      try { setError(JSON.parse(xhr.responseText).error ?? "Upload failed."); } catch { setError("Upload failed."); }
    };
    xhr.onerror = () => { setPct(null); setError("Upload failed. Check your connection and try again."); };
    xhr.send(picked);
  }
  const size = picked ? (picked.size > 1e9 ? `${(picked.size / 1e9).toFixed(1)} GB` : `${Math.round(picked.size / 1e6)} MB`) : "";

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) choose(f); }}
        className={`relative grid min-h-[190px] place-items-center rounded-none border-2 border-dashed p-6 [clip-path:polygon(0_0,calc(100%-18px)_0,100%_18px,100%_100%,0_100%)] text-center transition ${over ? "border-[#c9f53b] bg-[#c9f53b]/10" : "border-white/20 bg-white/[.03] hover:border-white/40"}`}>
        <input ref={file} type="file" accept="video/mp4,video/quicktime,video/webm" aria-label="Video file" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => choose(e.target.files?.[0] ?? null)} />
        {picked ? (
          <div className="pointer-events-none"><Film className="mx-auto size-10 text-[#c9f53b]" /><p className="mt-3 max-w-[280px] truncate font-semibold">{picked.name}</p><p className="text-sm text-white/50">{size}. Click to choose a different file.</p></div>
        ) : (
          <div className="pointer-events-none"><UploadCloud className="mx-auto size-10 text-white/50" /><p className="mt-3 text-lg font-semibold">Drop a match video here</p><p className="mt-1 text-sm text-white/50">or click to browse. MP4, MOV or WebM, up to 2 GB. A wide, high camera works best.</p></div>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <label className="text-[11px] font-bold uppercase tracking-[.14em] text-white/60">Name<input className={`${field} mt-1.5`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Lions v Rovers, second half" maxLength={120} /></label>
        {personal ? <p className="text-[12px] normal-case tracking-normal text-white/60">This is your own footage. Only you can see it and its numbers. You will tell us which figure on the pitch is you before any number is made.</p> : <label className="text-[11px] font-bold uppercase tracking-[.14em] text-white/60">Which match is this? (leave empty for training)
          <select className={`${field} mt-1.5`} value={matchId} onChange={(e) => setMatchId(e.target.value)}>
            <option value="">Training (stays inside your club)</option>
            {matches.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
          <span className="mt-1.5 block text-[12px] font-normal normal-case tracking-normal text-white/50">Official matches, friendlies and exhibitions share their numbers with the match card and the players&apos; profiles by themselves. Training never does.</span>
        </label>}
        <label className="text-[11px] font-bold uppercase tracking-[.14em] text-white/60">How closely to analyse
          <select className={`${field} mt-1.5`} value={speed} onChange={(e) => setSpeed(e.target.value as Speed)}>
            {(Object.keys(SPEEDS) as Speed[]).map((k) => <option key={k} value={k}>{SPEEDS[k].label}</option>)}
          </select>
          <span className="mt-1.5 block text-[12px] font-normal normal-case tracking-normal text-white/50">{SPEEDS[speed].note}{duration > 0 ? ` Estimated processing: ${formatEstimate(estimateSeconds(duration, speed))} once it reaches the front of the queue. This is an estimate and depends on how busy we are.` : ""}</span>
        </label>
        <label className="flex items-start gap-2 text-[12px] font-normal normal-case tracking-normal text-white/70"><input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 size-4 accent-[#c9f53b]" />{personal ? "I have the right to use this video, and anyone filmed has agreed where needed (for children, their parents or guardians)." : "I have the right to film and analyse this match (permission from the venue, league and, for youth players, their guardians where needed)."}</label>
        <div className="mt-auto flex items-center gap-3">
          <button type="button" onClick={send} disabled={pct !== null} className="inline-flex h-11 items-center justify-center gap-2 rounded-[2px] bg-[#c9f53b] px-5 text-sm font-bold text-black transition hover:bg-[#d8ff55] disabled:opacity-60">{pct === null ? "Upload and analyse" : `Uploading ${pct}%`}</button>
          {pct !== null && <div className="h-2 flex-1 overflow-hidden rounded-none bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-none bg-[#c9f53b] transition-[width]" style={{ width: `${pct}%` }} /></div>}
        </div>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      </div>
    </div>
  );
}
