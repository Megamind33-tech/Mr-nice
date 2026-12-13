"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";

/** The awards site's own form: dark, gold submit, the error said plainly next to it. */
export function AwForm({ action, submit, pending: pendingText, saved, children }: { action: (p: FormState, fd: FormData) => Promise<FormState>; submit: string; pending: string; saved: string; children: React.ReactNode }) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const v = state?.values ?? {};
  return (
    <form action={dispatch} className="grid gap-5" key={v.saved ?? "form"}>
      {children}
      {state?.error && <p role="alert" className="rounded-lg px-4 py-3 text-sm" style={{ background: "rgba(220,90,70,.14)", color: "#ffd6cc", border: "1px solid rgba(220,90,70,.45)" }}>{state.error}</p>}
      {v.saved && !state?.error && <p role="status" className="text-sm" style={{ color: "#d8b25a" }}>{saved}</p>}
      <button disabled={pending} className="aw-btn inline-flex min-h-12 items-center justify-center justify-self-start rounded-full px-8 text-base font-semibold disabled:opacity-60" style={{ background: "linear-gradient(180deg,#f0d384,#c8963a)", color: "#1a1206" }}>{pending ? pendingText : submit}</button>
    </form>
  );
}

export function AwField({ label, name, hint, area, ...rest }: { label: string; name: string; hint?: string; area?: boolean } & React.InputHTMLAttributes<HTMLInputElement> & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const cls = "w-full rounded-lg px-4 py-3 text-base outline-none focus:ring-2";
  const st = { background: "#0b2119", color: "#f6f0e1", border: "1px solid rgba(246,240,225,.18)", "--tw-ring-color": "#d8b25a" } as React.CSSProperties;
  return (
    <label className="grid gap-2 text-sm font-semibold" style={{ color: "#f6f0e1" }}>{label}
      {area ? <textarea name={name} rows={4} className={cls} style={st} {...(rest as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} /> : <input name={name} className={`${cls} min-h-12`} style={st} {...(rest as React.InputHTMLAttributes<HTMLInputElement>)} />}
      {hint && <span className="text-xs font-normal" style={{ color: "#a9bdb2" }}>{hint}</span>}
    </label>
  );
}
