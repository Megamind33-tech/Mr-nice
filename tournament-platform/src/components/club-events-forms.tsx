"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { checkIn, removeRsvp, saveClubEvent } from "@/app/actions/club-events";
import { Field } from "./form-bits";
import { ActionForm, Area, ImagePicker } from "./manager-bits";
import { EVENT_KINDS } from "@/lib/club-events";

export type EventValues = { id: string; title: string; kind: string; startsAt: string; endsAt: string; venue: string; description: string; capacity: string; imageKey: string; rsvpOpen: boolean };

/** Create or edit a club event. startsAt/endsAt are "YYYY-MM-DDTHH:mm" in UTC, the same clock the website shows. */
export function EventForm({ v }: { v?: EventValues }) {
  return (
    <ActionForm action={saveClubEvent.bind(null, v?.id ?? "")} submit={v ? "Save changes" : "Create event"}>
      <Field label="Event name" name="title" required defaultValue={v?.title} placeholder="Open training day" />
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold text-black/80">Kind
          <select name="kind" defaultValue={v?.kind ?? "Training"} className="h-12 border border-black/20 bg-[#f4f5ef] px-3 text-black">{EVENT_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
        <Field label="Venue" name="venue" defaultValue={v?.venue} placeholder="Heroes Stadium, Gate B" />
      </div>
      <div className="grid gap-4 md:grid-cols-2"><Field label="Starts (UTC)" name="startsAt" type="datetime-local" required defaultValue={v?.startsAt} /><Field label="Ends (optional)" name="endsAt" type="datetime-local" defaultValue={v?.endsAt} /></div>
      <div className="grid gap-4 md:grid-cols-2"><Field label="Places (leave empty for no limit)" name="capacity" inputMode="numeric" defaultValue={v?.capacity} /><label className="flex items-center gap-3 self-end pb-3 text-sm font-semibold"><input type="checkbox" name="rsvpOpen" defaultChecked={v ? v.rsvpOpen : true} className="size-5 accent-black" />People can RSVP</label></div>
      <ImagePicker name="imageKey" label="Photo" current={v?.imageKey} />
      <Area name="description" label="Details" rows={6} defaultValue={v?.description} hint="What to bring, who it is for, how to get there." />
    </ActionForm>
  );
}

/** The door: type a guest's code, or tap Check in on a row. Says plainly what happened. */
export function DoorDesk({ eventId, guests }: { eventId: string; guests: { id: string; name: string; email: string; phone: string | null; guests: number; code: string; checkedIn: string | null }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [code, setCode] = useState(""), [q, setQ] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (input: Parameters<typeof checkIn>[1]) => start(async () => { const r = await checkIn(eventId, input); setNote({ ok: r.ok, text: r.message }); if (r.ok) setCode(""); router.refresh(); });
  const list = guests.filter((g) => !q || `${g.name} ${g.email} ${g.code}`.toLowerCase().includes(q.toLowerCase()));
  const inside = guests.filter((g) => g.checkedIn).reduce((n, g) => n + g.guests, 0), total = guests.reduce((n, g) => n + g.guests, 0);
  return (
    <div className="grid gap-5">
      <form className="grid gap-2 rounded-lg border border-black/10 bg-white p-4" onSubmit={(e) => { e.preventDefault(); if (code.trim()) run({ code }); }}>
        <label htmlFor="door-code" className="text-sm font-semibold">Check in by code</label>
        <div className="flex gap-2"><input id="door-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="EV-ABCD-EFGH" autoComplete="off" autoCapitalize="characters" className="h-12 min-w-0 flex-1 border border-black/20 bg-[#f4f5ef] px-4 font-mono text-lg uppercase" />
          <button disabled={pending} className="h-12 bg-[#c9f53b] px-6 font-bold text-black disabled:opacity-60">Check in</button></div>
        {note && <p role="status" className={`border-l-4 px-3 py-2 text-sm ${note.ok ? "border-green-600 bg-green-50" : "border-red-500 bg-red-50"}`}>{note.text}</p>}
      </form>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm"><b>{inside}</b> of <b>{total}</b> people checked in · {guests.length} RSVPs</p>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or code" aria-label="Search guests" className="h-10 w-64 max-w-full border border-black/20 bg-[#f4f5ef] px-3 text-sm" /></div>
      {list.length ? <ul className="divide-y divide-black/10 rounded-lg border border-black/10 bg-white">{list.map((g) => (
        <li key={g.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
          <span className="min-w-0 flex-1"><b className="block truncate">{g.name}{g.guests > 1 ? ` (+${g.guests - 1})` : ""}</b><span className="block truncate text-black/55">{g.email}{g.phone ? ` · ${g.phone}` : ""}</span></span>
          <span className="font-mono text-xs text-black/60">{g.code}</span>
          {g.checkedIn ? <button disabled={pending} onClick={() => run({ rsvpId: g.id, undo: true })} className="h-9 rounded border border-green-600 bg-green-50 px-3 text-xs font-semibold text-green-800">Checked in · undo</button>
            : <button disabled={pending} onClick={() => run({ rsvpId: g.id })} className="h-9 rounded bg-black px-4 text-xs font-bold text-white disabled:opacity-60">Check in</button>}
          <button disabled={pending} aria-label={`Remove ${g.name}`} onClick={() => { if (confirm(`Remove ${g.name} from the list?`)) start(async () => { await removeRsvp(eventId, g.id); router.refresh(); }); }} className="h-9 px-2 text-xs text-black/50 underline hover:text-red-700">Remove</button>
        </li>))}</ul> : <p className="rounded-lg border border-dashed border-black/20 p-6 text-center text-sm text-black/55">{guests.length ? "No one matches that search." : "No one has RSVP'd yet."}</p>}
    </div>
  );
}
