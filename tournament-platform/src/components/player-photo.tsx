/* eslint-disable @next/next/no-img-element */
"use client";
import { useRef, useState, useTransition } from "react";
import { Camera } from "lucide-react";
import { setPlayerPhoto } from "@/app/actions/site";

/** Small round photo button for a squad row: uploads the image, then saves it on the player. */
export function PlayerPhotoButton({ playerId, current, name }: { playerId: string; current: string | null; name: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [key, setKey] = useState(current);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  async function pick(file?: File) {
    if (!file) return;
    setErr("");
    const r = await fetch("/api/images", { method: "POST", body: file });
    const j = (await r.json()) as { key?: string; error?: string };
    if (!r.ok || !j.key) { setErr(j.error ?? "Upload failed"); return; }
    setKey(j.key);
    start(() => setPlayerPhoto(playerId, j.key!));
  }
  return (
    <span className="relative">
      <button type="button" onClick={() => input.current?.click()} aria-label={`Change photo of ${name}`} title="Upload player photo" className="flex size-12 items-center justify-center overflow-hidden rounded-full border border-white/30 bg-[#0d0710] text-white/60 hover:border-[#00ff85]">
        {key ? <img src={`/media/${key}`} alt="" className="size-full object-cover" /> : <Camera className="size-5" />}
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-hidden tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
      {busy && <span className="sr-only">Saving</span>}
      {err && <span role="alert" className="absolute left-0 top-full z-10 mt-1 whitespace-nowrap bg-black px-2 py-1 text-xs text-[#ff2d78]">{err}</span>}
    </span>
  );
}
