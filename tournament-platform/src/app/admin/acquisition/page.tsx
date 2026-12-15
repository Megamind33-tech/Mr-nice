import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { funnel } from "@/lib/acquisition";
import { EVENTS } from "@/lib/consent";

export const metadata: Metadata = { title: "Player acquisition | Admin", robots: { index: false } };
export default function Acquisition() { return <Suspense fallback={<p className="py-16 text-black/60">Loading...</p>}><View /></Suspense>; }

const LABEL: Record<string, string> = { landing_view: "Saw the landing page", cta_click: "Clicked create profile", player_registered: "Registered", profile_completed: "Profile 80% complete", team_application: "Applied to a team" };

async function View() {
  await connection();
  if (!(await requireAdmin())) return <div className="py-16"><h1 className="mk-h text-4xl">Not available</h1></div>;
  const rows = await funnel(30);
  const by = new Map<string, Record<string, number>>();
  for (const r of rows) { const k = r.consented ? `${r.source ?? "(none)"} / ${r.campaign ?? "(none)"}` : "No cookie consent (not attributed)"; const m = by.get(k) ?? {}; m[r.event] = (m[r.event] ?? 0) + 1; by.set(k, m); }
  const total = (e: string) => rows.filter((r) => r.event === e).length;
  const metaOn = !!process.env.META_PIXEL_ID, capi = !!process.env.META_CAPI_TOKEN;
  return (
    <div>
      <h1 className="mk-h text-5xl">Player acquisition</h1>
      <p className="mt-2 text-black/60">Last 30 days. A campaign is shown only for visitors who accepted cookies; everyone else is counted, but not attributed. Under-18s are never sent to Meta.</p>
      <p className="mt-2 text-sm">Meta pixel: <b>{metaOn ? "configured" : "not configured (set META_PIXEL_ID)"}</b>. Conversions API: <b>{capi && metaOn ? "configured" : "not configured (set META_CAPI_TOKEN)"}</b>.</p>
      <div className="mt-6 overflow-x-auto"><table className="w-full min-w-[44rem] border border-black/10 text-left text-sm"><thead className="bg-[#f4f5ef]"><tr><th className="p-2">Source / campaign</th>{EVENTS.map((e) => <th key={e} className="p-2">{LABEL[e]}</th>)}</tr></thead>
        <tbody><tr className="border-t border-black/10 font-semibold"><td className="p-2">All visitors</td>{EVENTS.map((e) => <td key={e} className="p-2">{total(e)}</td>)}</tr>
          {[...by.entries()].map(([k, m]) => <tr key={k} className="border-t border-black/10"><td className="p-2 break-words">{k}</td>{EVENTS.map((e) => <td key={e} className="p-2">{m[e] ?? 0}</td>)}</tr>)}</tbody></table></div>
    </div>
  );
}
