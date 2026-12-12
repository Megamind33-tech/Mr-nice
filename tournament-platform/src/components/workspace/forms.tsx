"use client";
import { useActionState, useState, useTransition } from "react";
import type { FormState } from "@/app/actions/auth";
import { btnGhost, btnPrimary } from "./ui";

export const INPUT = "h-10 w-full min-w-0 rounded-md border border-black/15 bg-white px-3 text-sm text-black placeholder:text-black/35 focus:border-black/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c9f53b]";

export function WsField({ label, name, hint, required, className = "", ...rest }: { label: string; name: string; hint?: string; required?: boolean; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={`grid content-start gap-1.5 ${className}`}>
      <label htmlFor={`w-${name}`} className="text-[13px] font-medium text-black/75">{label}{required && <span className="text-red-600"> *</span>}</label>
      <input id={`w-${name}`} name={name} required={required} aria-describedby={hint ? `w-${name}-hint` : undefined} className={INPUT} {...rest} />
      {hint && <p id={`w-${name}-hint`} className="text-xs text-black/50">{hint}</p>}
    </div>
  );
}

export function WsSelect({ label, name, options, required, className = "", ...rest }: { label: string; name: string; options: [string, string][]; required?: boolean; className?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={`grid content-start gap-1.5 ${className}`}>
      <label htmlFor={`w-${name}`} className="text-[13px] font-medium text-black/75">{label}{required && <span className="text-red-600"> *</span>}</label>
      <select id={`w-${name}`} name={name} required={required} className={INPUT} {...rest}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
    </div>
  );
}

export function WsArea({ label, name, hint, required, rows = 4, ...rest }: { label: string; name: string; hint?: string; required?: boolean; rows?: number } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={`w-${name}`} className="text-[13px] font-medium text-black/75">{label}{required && <span className="text-red-600"> *</span>}</label>
      <textarea id={`w-${name}`} name={name} rows={rows} required={required} className={`${INPUT} h-auto py-2`} {...rest} />
      {hint && <p className="text-xs text-black/50">{hint}</p>}
    </div>
  );
}

export function WsError({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">{message}</p>;
}

/** A form bound to a server action: keeps what was typed on error, clears on success. */
export function WsForm({ action, children, submit, pendingText = "Saving...", saved = "Saved.", className = "grid gap-4" }: {
  action: (p: FormState, fd: FormData) => Promise<FormState>; children: React.ReactNode; submit: string; pendingText?: string; saved?: string; className?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const [, start] = useTransition();
  const ok = state?.values?.saved;
  return (
    <form key={ok ?? "form"} className={className} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); start(() => dispatch(fd)); }}>
      {children}
      <WsError message={state?.error} />
      {ok && <p role="status" className="rounded-md bg-[#c9f53b]/25 px-3 py-2 text-sm">{saved}</p>}
      <div><button type="submit" disabled={pending} className={btnPrimary}>{pending ? pendingText : submit}</button></div>
    </form>
  );
}

/** One button that calls a server action and shows its refusal, if any, beneath it. */
export function ActButton({ act, children, pendingText, className = btnGhost, confirm: ask }: { act: () => Promise<FormState | void>; children: React.ReactNode; pendingText?: string; className?: string; confirm?: string }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <span className="inline-grid gap-1">
      <button type="button" disabled={pending} className={className}
        onClick={() => { if (ask && !window.confirm(ask)) return; start(async () => setError((await act())?.error)); }}>{pending ? (pendingText ?? children) : children}</button>
      {error && <span role="alert" className="max-w-xs text-xs text-red-700">{error}</span>}
    </span>
  );
}
