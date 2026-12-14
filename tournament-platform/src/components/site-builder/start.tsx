"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { STARTERS } from "@/lib/site/spec";
import { startSite } from "@/app/actions/site-builder";

const LOOK: Record<string, string> = { stadium: "linear-gradient(135deg,#0b0b0f,#23232b 60%,#c9f53b)", editorial: "linear-gradient(135deg,#f6f2ea,#ddd3c0 60%,#111)", fanhub: "linear-gradient(135deg,#111,#e3342f 70%,#fff)", minimal: "linear-gradient(135deg,#fff,#eee 60%,#999)" };
/** First visit: pick a starting point. Everything in it can be changed afterwards. */
export function StartPicker() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [which, setWhich] = useState(""), [err, setErr] = useState("");
  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <div><h2 className="text-lg font-semibold">Pick a starting point</h2><p className="text-sm text-black/60">Each one is a full website with a home page, menu and sections already filled with your club&apos;s name. Change anything, add pages, restyle it.</p></div>
      <ul className="grid gap-4 sm:grid-cols-2">{STARTERS.map((s) => (
        <li key={s.id}><button type="button" disabled={pending} onClick={() => { setWhich(s.id); setErr(""); start(async () => { const r = await startSite(s.id); if (r.ok) router.refresh(); else setErr(r.error); }); }} className="group w-full overflow-hidden rounded-lg border border-black/15 bg-white text-left hover:border-black/50 disabled:opacity-60">
          <span className="block h-32" style={{ background: LOOK[s.id] ?? LOOK.stadium }} /><span className="block p-4"><b className="flex items-center gap-2">{s.name}{pending && which === s.id && <Loader2 className="size-4 animate-spin" />}</b><span className="text-sm text-black/60">{s.blurb}</span></span></button></li>))}</ul>
      {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
    </div>
  );
}
