/* eslint-disable @next/next/no-img-element */
"use client";
import { useActionState, useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { FormError } from "@/components/form-bits";
import type { FormState } from "@/app/actions/auth";

/** A form that keeps what you typed when validation fails, and clears itself after a successful save. */
export function ActionForm({ action, children, submit = "Save", className }: { action: (p: FormState, fd: FormData) => Promise<FormState>; children: React.ReactNode; submit?: string; className?: string }) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const [, start] = useTransition();
  const ok = state?.values?.saved;
  return (
    <form key={ok ?? "form"} className={className ?? "grid gap-4"} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); start(() => dispatch(fd)); }}>
      {children}
      <FormError message={state?.error} />
      {ok && <p role="status" className="border-l-4 border-[#00ff85] bg-[#00ff85]/10 px-4 py-3 text-sm">Saved.</p>}
      <button type="submit" disabled={pending} className="display h-12 bg-[#00ff85] px-6 text-xl text-[#2a0a33] transition hover:bg-white disabled:opacity-60">{pending ? "Saving..." : submit}</button>
    </form>
  );
}

/** Uploads an image to /api/images and stores the returned key in a hidden field. */
export function ImagePicker({ name, label, current }: { name: string; label: string; current?: string | null }) {
  const [key, setKey] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/images", { method: "POST", body: file });
      const j = (await r.json()) as { key?: string; error?: string };
      if (!r.ok || !j.key) throw new Error(j.error ?? "Upload failed.");
      setKey(j.key);
    } catch (e) { setErr(e instanceof Error ? e.message : "Upload failed."); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-semibold text-white/80">{label}</span>
      <input type="hidden" name={name} value={key} />
      <button type="button" onClick={() => input.current?.click()} className="flex h-28 items-center justify-center gap-3 overflow-hidden border border-dashed border-white/30 bg-[#17101c] text-white/70 hover:border-[#00ff85]">
        {key ? <img src={`/media/${key}`} alt="" className="h-full w-full object-cover" /> : busy ? <Loader2 className="animate-spin" /> : <><ImagePlus /> Upload image (JPG, PNG, WebP)</>}
      </button>
      {key && <button type="button" onClick={() => setKey("")} className="justify-self-start text-xs text-white/55 underline">Remove image</button>}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} aria-label={label} />
      {err && <p role="alert" className="text-xs text-[#ff2d78]">{err}</p>}
    </div>
  );
}

export function Area({ name, label, rows = 4, hint, defaultValue }: { name: string; label: string; rows?: number; hint?: string; defaultValue?: string }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={`f-${name}`} className="text-sm font-semibold text-white/80">{label}</label>
      <textarea id={`f-${name}`} name={name} rows={rows} defaultValue={defaultValue} className="border border-white/20 bg-[#17101c] p-4 text-white focus:border-[#00ff85] focus:outline-none" />
      {hint && <p className="text-xs text-white/50">{hint}</p>}
    </div>
  );
}
