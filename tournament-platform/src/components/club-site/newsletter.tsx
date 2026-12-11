"use client";
import { useActionState, useTransition } from "react";
import { subscribe } from "@/app/actions/newsletter";

export function NewsletterForm({ clubId }: { clubId: string }) {
  const [state, action, pending] = useActionState(subscribe.bind(null, clubId), undefined);
  const [, start] = useTransition();
  if (state?.values?.subscribed) return <p role="status" className="text-sm text-white">Thank you. You are on the list.</p>;
  return (
    <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); start(() => action(fd)); }}>
      <label className="sr-only" htmlFor="nl-email">Email address</label>
      <input id="nl-email" name="email" type="email" required placeholder="Your email" className="h-11 min-w-0 flex-1 border border-white/30 bg-white/10 px-3 text-white placeholder:text-white/50" />
      <button disabled={pending} className="h-11 px-5 text-sm font-extrabold uppercase tracking-wider disabled:opacity-60" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>{pending ? "..." : "Subscribe"}</button>
      {state?.error && <p role="alert" className="basis-full text-sm text-red-300">{state.error}</p>}
    </form>
  );
}
