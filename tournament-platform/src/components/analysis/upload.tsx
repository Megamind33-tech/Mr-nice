"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { btnLime } from "@/components/workspace/ui";

const input = "h-9 w-full rounded-md border border-black/15 bg-white px-3 text-sm";

/** Sends the raw file with a progress bar. Large videos stream straight to storage, never through form encoding. */
export function AnalysisUpload({ matches }: { matches: { id: string; label: string }[] }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [matchId, setMatchId] = useState("");
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState("");

  function send() {
    const f = file.current?.files?.[0];
    if (!f) { setError("Choose a video first."); return; }
    setError(""); setPct(0);
    const q = new URLSearchParams({ title: title.trim() || f.name.replace(/\.[^.]+$/, "") });
    if (matchId) q.set("matchId", matchId);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/analysis?${q}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && setPct(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setPct(null);
      if (xhr.status === 200) { if (file.current) file.current.value = ""; setTitle(""); router.refresh(); return; }
      try { setError(JSON.parse(xhr.responseText).error ?? "Upload failed."); } catch { setError("Upload failed."); }
    };
    xhr.onerror = () => { setPct(null); setError("Upload failed. Check your connection and try again."); };
    xhr.send(f);
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium">Name<input className={`${input} mt-1`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Lions v Rovers, second half" maxLength={120} /></label>
      <label className="text-sm font-medium">Match (optional)
        <select className={`${input} mt-1`} value={matchId} onChange={(e) => setMatchId(e.target.value)}>
          <option value="">Not linked to a match</option>
          {matches.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium sm:col-span-2">Video (MP4, MOV or WebM, up to 2 GB)
        <input ref={file} type="file" accept="video/mp4,video/quicktime,video/webm" className="mt-1 block w-full text-sm file:mr-3 file:h-9 file:rounded-md file:border-0 file:bg-black/5 file:px-3 file:font-semibold" />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="button" onClick={send} disabled={pct !== null} className={btnLime}>{pct === null ? "Upload and analyse" : `Uploading ${pct}%`}</button>
        {pct !== null && <div className="h-2 w-40 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-[#7aa300]" style={{ width: `${pct}%` }} /></div>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
    </div>
  );
}
