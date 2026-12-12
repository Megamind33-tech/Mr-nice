"use client";
import { useActionState, useEffect, useRef } from "react";
import { Send } from "lucide-react";
import { postLounge, setDisplayName } from "@/app/actions/lounge";

/** Pick the name shown next to your lounge messages. Shown once, before your first message. */
export function NameForm() {
  const [state, action, pending] = useActionState(setDisplayName, undefined);
  return (
    <form action={action} className="grid gap-2 rounded-xl bg-white/5 p-4">
      <label htmlFor="displayName" className="text-sm font-semibold">Choose your lounge name</label>
      <p className="text-xs text-white/55">Other fans see this name. Your email stays private.</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input id="displayName" name="displayName" required minLength={2} maxLength={24} defaultValue={state?.values?.displayName} autoComplete="nickname"
          className="h-11 min-w-0 flex-1 rounded-lg bg-white px-3 text-black" aria-invalid={Boolean(state?.error)} aria-describedby={state?.error ? "name-err" : undefined} />
        <button disabled={pending} className="h-11 rounded-lg bg-[#c9f53b] px-4 font-semibold text-black disabled:opacity-60">{pending ? "Saving..." : "Save name"}</button>
      </div>
      {state?.error && <p id="name-err" role="alert" className="text-sm text-red-400">{state.error}</p>}
    </form>
  );
}

/** Message box. Clears itself after a message is posted; Enter sends, Shift+Enter makes a new line. */
export function Composer({ room }: { room: string }) {
  const [state, action, pending] = useActionState(postLounge.bind(null, room), undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.values?.posted) { form.current?.reset(); document.getElementById("lounge-end")?.scrollIntoView(); } }, [state?.values?.posted]);
  return (
    <form ref={form} action={action} className="grid gap-1">
      <div className="flex items-end gap-2">
        <label htmlFor="lounge-body" className="sr-only">Message</label>
        <textarea id="lounge-body" name="body" required maxLength={280} rows={1} defaultValue={state?.error ? state.values?.body : undefined} placeholder="Say something to the lounge"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          className="max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-2xl bg-white/10 px-4 py-2.5 text-white placeholder:text-white/40 focus:bg-white/15 focus:outline-2 focus:outline-[#c9f53b]" />
        <button disabled={pending} aria-label="Send" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#c9f53b] text-black disabled:opacity-60"><Send className="size-5" /></button>
      </div>
      {state?.error && <p role="alert" className="px-2 text-sm text-red-400">{state.error}</p>}
    </form>
  );
}
