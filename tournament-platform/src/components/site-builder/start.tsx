"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { STARTERS } from "@/lib/site/designs";
import { startSite } from "@/app/actions/site-builder";

const LOOK: Record<string, string> = {
  cinematic: "linear-gradient(180deg,rgba(0,0,0,.2),#000), url(/img/scene/match-eswatini.jpg) center/cover",
  neon: "radial-gradient(circle at 20% 20%,#c9f53b66,transparent 40%), radial-gradient(circle at 85% 15%,#7c3aed99,transparent 45%), #0b0b12",
  editorial: "linear-gradient(90deg,#f6f2ea 50%,transparent 50%), url(/img/womens-match.jpg) right/50% 100% no-repeat, #f6f2ea",
  heritage: "linear-gradient(rgba(244,239,230,.55),rgba(244,239,230,.55)), url(/img/team.jpg) center/cover",
  fanhub: "linear-gradient(135deg,#c9f53b,#7bd400 60%,#0b0b0f)",
  minimal: "linear-gradient(90deg,#fff 55%,transparent 55%), url(/img/girl-ball.jpg) right/45% 100% no-repeat, #fff",
};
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
