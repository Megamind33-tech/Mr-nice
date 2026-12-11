"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";

/** Reads length and a poster frame from the chosen file in the browser, so no server-side video tools are needed. */
function inspect(file: File): Promise<{ durationSec?: number; poster?: Blob }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.muted = true; v.preload = "metadata"; v.playsInline = true; v.src = url;
    const done = (r: { durationSec?: number; poster?: Blob }) => { URL.revokeObjectURL(url); resolve(r); };
    const timer = setTimeout(() => done({}), 8000);
    v.onerror = () => { clearTimeout(timer); done({}); };
    v.onloadedmetadata = () => { v.currentTime = Math.min(Math.max(v.duration * 0.1, 1), Math.max(v.duration - 0.1, 0)); };
    v.onseeked = () => {
      clearTimeout(timer);
      const durationSec = Number.isFinite(v.duration) ? Math.round(v.duration) : undefined;
      try {
        const w = 640, h = Math.round((w * (v.videoHeight || 9)) / (v.videoWidth || 16));
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        c.getContext("2d")!.drawImage(v, 0, 0, w, h);
        c.toBlob((b) => done({ durationSec, poster: b ?? undefined }), "image/jpeg", 0.82);
      } catch { done({ durationSec }); }
    };
  });
}

const MAX_MB = 300;

export function VideoUploader({ matchId, onDone }: { matchId: string; onDone?: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");

  async function finish(file: File, videoId: string) {
    // Library details are best effort: the video is already saved, so a failure here is not shown as an upload error.
    try {
      const { durationSec, poster } = await inspect(file);
      let thumbKey: string | undefined;
      if (poster) { const r = await fetch("/api/images", { method: "POST", body: poster }); if (r.ok) thumbKey = (await r.json()).key; }
      await fetch(`/api/matches/${matchId}/video`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ videoId, title, description: desc, durationSec, thumbKey }) });
    } catch {}
    setTitle(""); setDesc(""); setDone(true); router.refresh(); onDone?.();
  }

  function upload(file: File) {
    setError(undefined);
    if (file.size > MAX_MB * 1024 * 1024) return setError(`That video is ${(file.size / 1048576).toFixed(0)} MB. The limit is ${MAX_MB} MB.`);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/matches/${matchId}/video`);
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      if (xhr.status === 200) { let id = ""; try { id = JSON.parse(xhr.responseText).videoId; } catch {} if (id) void finish(file, id); else { setDone(true); router.refresh(); onDone?.(); } }
      else { try { setError(JSON.parse(xhr.responseText).error); } catch { setError("Upload failed. Please try again."); } }
    };
    xhr.onerror = () => { setProgress(null); setError("Network problem. Check your connection and try again."); };
    xhr.send(file); // raw bytes: no multipart overhead, streamed to storage on the server
  }

  return (
    <div className="grid gap-3">
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Video title (optional), e.g. Full match: Birch FC v Cedar FC" aria-label="Video title" className="h-11 w-full border border-black/20 bg-[#f4f5ef] px-4 text-sm outline-none focus:border-black" />
      <textarea value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={2000} rows={2} placeholder="Description (optional)" aria-label="Video description" className="w-full border border-black/20 bg-[#f4f5ef] px-4 py-2 text-sm outline-none focus:border-black" />
      <input ref={input} id={`video-${matchId}`} type="file" accept="video/mp4,video/quicktime,video/webm" className="sr-only"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) { setDone(false); upload(f); } e.target.value = ""; }} />
      <label htmlFor={`video-${matchId}`} className="mk-h flex h-12 cursor-pointer items-center justify-center gap-2 border-2 border-dashed border-black/30 px-6 text-xl text-black hover:bg-[#c9f53b]/30 focus-within:outline-2">
        <Upload className="size-5" /> {progress === null ? "Choose a match video" : `Uploading ${progress}%`}
      </label>
      {progress !== null && <div className="h-2 bg-black/10"><div className="h-full bg-[#c9f53b] transition-all" style={{ width: `${progress}%` }} /></div>}
      {error && <p role="alert" className="border-l-4 border-black bg-black/5 px-4 py-3 text-sm">{error}</p>}
      {done && <p role="status" className="border-l-4 border-black bg-[#c9f53b]/30 px-4 py-3 text-sm">Video uploaded.</p>}
      <p className="text-xs text-black/50">MP4, MOV or WebM, up to {MAX_MB} MB. Use a clear recording of the full match or the key moments.</p>
    </div>
  );
}

export function DeleteVideoButton({ matchId, videoId }: { matchId: string; videoId: string }) {
  const router = useRouter();
  return (
    <button type="button" className="text-sm text-black/55 underline hover:text-red-600"
      onClick={async () => { if (confirm("Delete this video?")) { await fetch(`/api/matches/${matchId}/video?videoId=${videoId}`, { method: "DELETE" }); router.refresh(); } }}>
      Delete video
    </button>
  );
}
