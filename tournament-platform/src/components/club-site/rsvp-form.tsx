"use client";
import { useActionState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { rsvp } from "@/app/actions/club-events";

const input = "h-12 w-full border px-4 outline-none focus:ring-2";
const style = { background: "var(--card)", color: "var(--card-ink)", borderColor: "var(--line)", borderRadius: "var(--r, 0px)" } as const;

/** "I'm going": name, email, how many. On success the page reloads showing the guest's door code. */
export function RsvpForm({ eventId, left, path }: { eventId: string; left: number | null; path: string }) {
  const [state, dispatch, pending] = useActionState(rsvp.bind(null, eventId), undefined);
  const [, start] = useTransition();
  const router = useRouter();
  const code = state?.values?.code;
  useEffect(() => { if (code) router.replace(`${path}?code=${code}`); }, [code, router, path]);
  const v = state?.values ?? {};
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); start(() => dispatch(fd)); }}>
      <label className="grid gap-1.5 text-sm font-semibold">Your name<input name="name" required autoComplete="name" defaultValue={v.name ?? ""} className={input} style={style} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold">Email<input name="email" type="email" required autoComplete="email" defaultValue={v.email ?? ""} className={input} style={style} /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Phone / WhatsApp (optional)<input name="phone" autoComplete="tel" defaultValue={v.phone ?? ""} className={input} style={style} /></label>
      </div>
      <label className="grid gap-1.5 text-sm font-semibold">How many people (including you)<input name="guests" type="number" min={1} max={left === null ? 10 : Math.max(1, Math.min(10, left))} defaultValue={v.guests ?? "1"} className={input} style={style} /></label>
      {state?.error && <p role="alert" className="border-l-4 border-red-500 bg-red-500/10 px-4 py-3 text-sm">{state.error}</p>}
      <button disabled={pending || !!code} className="h-14 px-8 text-lg font-extrabold uppercase tracking-wider transition hover:brightness-110 disabled:opacity-60" style={{ background: "var(--accent)", color: "var(--on-accent)", borderRadius: "var(--r, 0px)" }}>{pending ? "Saving…" : "I'm going"}</button>
    </form>
  );
}
