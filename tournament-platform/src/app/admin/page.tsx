import type { Metadata } from "next";
import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { resolveReport } from "@/app/actions/report";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default function Admin() {
  return (
    <div className="min-h-screen bg-[#0d0710] text-white"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-5xl px-5 py-16 text-white/60">Loading...</p>}><Queue /></Suspense></div>
  );
}

async function Queue() {
  if (!(await requireAdmin())) return <main className="mx-auto max-w-3xl px-5 py-16"><h1 className="display text-4xl">Not available</h1><p className="mt-3 text-white/60">This page is for platform admins. Admins are set with the ADMIN_EMAILS setting.</p></main>;
  const db = await getDb();
  const rows = await db.select().from(schema.reports).orderBy(desc(schema.reports.createdAt)).limit(100);
  const named = await Promise.all(rows.map(async (r) => {
    if (r.targetType === "player") { const [p] = await db.select({ name: schema.players.name, hidden: schema.players.hidden, club: schema.clubs.name }).from(schema.players).innerJoin(schema.clubs, eq(schema.clubs.id, schema.players.clubId)).where(eq(schema.players.id, r.targetId)); return { r, label: p ? `Player ${p.name} (${p.club})${p.hidden ? " [hidden]" : ""}` : "Player (deleted)" }; }
    const [c] = await db.select({ name: schema.clubs.name, s: schema.clubs.suspended }).from(schema.clubs).where(eq(schema.clubs.id, r.targetId)); return { r, label: c ? `Club ${c.name}${c.s ? " [suspended]" : ""}` : "Club (deleted)" };
  }));
  return (
    <main className="mx-auto max-w-5xl px-5 py-12"><h1 className="display text-5xl">Reports ({rows.filter((r) => r.status === "open").length} open)</h1>
      <ul className="mt-8 divide-y divide-white/10 border border-white/10 bg-[#17101c]">{named.length === 0 && <li className="p-6 text-white/60">No reports.</li>}{named.map(({ r, label }) => (
        <li key={r.id} className="grid gap-3 p-5 md:grid-cols-[1fr_auto]"><div><b>{label}</b> <span className="ml-2 text-xs uppercase tracking-widest text-[#ff2d78]">{r.reason}</span> <span className="ml-2 text-xs uppercase text-white/50">{r.status}</span>{r.details && <p className="mt-1 text-white/80">{r.details}</p>}{r.reporterEmail && <p className="text-sm text-white/50">From {r.reporterEmail}</p>}</div>
          <div className="flex flex-wrap items-start gap-2 text-sm">
            <form action={resolveReport.bind(null, r.id, "dismissed", undefined)}><button className="border border-white/30 px-3 py-1.5 hover:border-white">Dismiss</button></form>
            {r.targetType === "player" ? <form action={resolveReport.bind(null, r.id, "actioned", "hide-player")}><button className="bg-[#ff2d78] px-3 py-1.5">Hide player</button></form> : <form action={resolveReport.bind(null, r.id, "actioned", "suspend-club")}><button className="bg-[#ff2d78] px-3 py-1.5">Suspend club</button></form>}
            <form action={resolveReport.bind(null, r.id, "dismissed", "restore")}><button className="border border-[#00ff85]/50 px-3 py-1.5 text-[#00ff85]">Restore</button></form>
          </div></li>))}</ul></main>
  );
}
