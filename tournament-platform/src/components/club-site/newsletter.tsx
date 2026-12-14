"use client";
import { useActionState, useId, useTransition } from "react";
import { subscribe } from "@/app/actions/newsletter";

export function NewsletterForm({ clubId }: { clubId: string }) {
  const [state, action, pending] = useActionState(subscribe.bind(null, clubId), undefined);
  const [, start] = useTransition();
  const id = useId();
  if (state?.values?.subscribed) return <p role="status" className="text-sm" style={{ color: "var(--ink)" }}>Thank you. You are on the list.</p>;
  return (
    <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); start(() => action(fd)); }}>
      <label className="sr-only" htmlFor={id}>Email address</label>
      <input id={id} name="email" type="email" required placeholder="Your email" className="h-11 min-w-0 flex-1 border px-3 placeholder:opacity-60" style={{ borderColor: "color-mix(in srgb, var(--ink) 30%, transparent)", background: "color-mix(in srgb, var(--ink) 8%, transparent)", color: "var(--ink)", borderRadius: "var(--r, 0px)" }} />
      <button disabled={pending} className="h-11 px-5 text-sm font-extrabold uppercase tracking-wider disabled:opacity-60" style={{ background: "var(--accent)", color: "var(--on-accent)", borderRadius: "var(--r, 0px)" }}>{pending ? "..." : "Subscribe"}</button>
      {state?.error && <p role="alert" className="basis-full text-sm text-red-300">{state.error}</p>}
    </form>
  );
}
