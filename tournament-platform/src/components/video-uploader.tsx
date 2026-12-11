"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";

const MAX_MB = 300;

export function VideoUploader({ matchId, onDone }: { matchId: string; onDone?: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);

  function upload(file: File) {
    setError(undefined);
    if (file.size > MAX_MB * 1024 * 1024) return setError(`That video is ${(file.size / 1048576).toFixed(0)} MB. The limit is ${MAX_MB} MB.`);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/matches/${matchId}/video`);
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      if (xhr.status === 200) { setDone(true); router.refresh(); onDone?.(); }
      else { try { setError(JSON.parse(xhr.responseText).error); } catch { setError("Upload failed. Please try again."); } }
    };
    xhr.onerror = () => { setProgress(null); setError("Network problem. Check your connection and try again."); };
    xhr.send(file); // raw bytes: no multipart overhead, streamed to storage on the server
  }

  return (
    <div className="grid gap-3">
      <input ref={input} id={`video-${matchId}`} type="file" accept="video/mp4,video/quicktime,video/webm" className="sr-only"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) { setDone(false); upload(f); } e.target.value = ""; }} />
      <label htmlFor={`video-${matchId}`} className="display flex h-12 cursor-pointer items-center justify-center gap-2 border-2 border-dashed border-[#00ff85]/60 px-6 text-xl text-[#00ff85] hover:bg-[#00ff85]/10 focus-within:outline-2">
        <Upload className="size-5" /> {progress === null ? "Choose a match video" : `Uploading ${progress}%`}
      </label>
      {progress !== null && <div className="h-2 bg-white/10"><div className="h-full bg-[#00ff85] transition-all" style={{ width: `${progress}%` }} /></div>}
      {error && <p role="alert" className="border-l-4 border-[#ff2d78] bg-[#ff2d78]/10 px-4 py-3 text-sm">{error}</p>}
      {done && <p role="status" className="border-l-4 border-[#00ff85] bg-[#00ff85]/10 px-4 py-3 text-sm">Video uploaded.</p>}
      <p className="text-xs text-white/50">MP4, MOV or WebM, up to {MAX_MB} MB. Use a clear recording of the full match or the key moments.</p>
    </div>
  );
}

export function DeleteVideoButton({ matchId, videoId }: { matchId: string; videoId: string }) {
  const router = useRouter();
  return (
    <button type="button" className="text-sm text-white/55 underline hover:text-[#ff2d78]"
      onClick={async () => { if (confirm("Delete this video?")) { await fetch(`/api/matches/${matchId}/video?videoId=${videoId}`, { method: "DELETE" }); router.refresh(); } }}>
      Delete video
    </button>
  );
}
