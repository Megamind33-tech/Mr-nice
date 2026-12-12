import type { Metadata } from "next";
import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { resolveReport } from "@/app/actions/report";
import { setPlan } from "@/app/actions/domain";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default function Admin() {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-5xl px-5 py-16 text-black/60">Loading...</p>}><Queue /></Suspense></div>
  );
}

async function Queue() {
  if (!(await requireAdmin())) return <main className="mx-auto max-w-3xl px-5 py-16"><h1 className="mk-h text-4xl">Not available</h1><p className="mt-3 text-black/60">This page is for platform admins. Admins are set with the ADMIN_EMAILS setting.</p></main>;
  const db = await getDb();
  const rows = await db.select().from(schema.reports).orderBy(desc(schema.reports.createdAt)).limit(100);
  const named = await Promise.all(rows.map(async (r) => {
    if (r.targetType === "player") { const [p] = await db.select({ name: schema.players.name, hidden: schema.players.hidden, club: schema.clubs.name }).from(schema.players).innerJoin(schema.clubs, eq(schema.clubs.id, schema.players.clubId)).where(eq(schema.players.id, r.targetId)); return { r, label: p ? `Player ${p.name} (${p.club})${p.hidden ? " [hidden]" : ""}` : "Player (deleted)" }; }
    if (r.targetType === "match") { const [m] = await db.select({ opp: schema.matches.opponentName, club: schema.clubs.name, on: schema.matches.playedOn }).from(schema.matches).innerJoin(schema.clubs, eq(schema.clubs.id, schema.matches.clubId)).where(eq(schema.matches.id, r.targetId)); const [v] = await db.select({ h: schema.matchVideos.hidden }).from(schema.matchVideos).where(eq(schema.matchVideos.matchId, r.targetId)).limit(1); return { r, label: m ? `Match footage: ${m.club} vs ${m.opp} (${m.on})${v?.h ? " [hidden]" : ""}` : "Match (deleted)" }; }
    if (r.targetType === "listing") { const [l] = await db.select({ title: schema.marketListings.title, hidden: schema.marketListings.hidden }).from(schema.marketListings).where(eq(schema.marketListings.id, r.targetId)); return { r, label: l ? `Listing: "${l.title}"${l.hidden ? " [hidden]" : ""}` : "Listing (deleted)" }; }
    if (r.targetType === "comment") { const [cm] = await db.select({ body: schema.videoComments.body, hidden: schema.videoComments.hidden }).from(schema.videoComments).where(eq(schema.videoComments.id, r.targetId)); return { r, label: cm ? `Comment: "${cm.body.slice(0, 120)}"${cm.hidden ? " [hidden]" : ""}` : "Comment (deleted)" }; }
    const [c] = await db.select({ name: schema.clubs.name, s: schema.clubs.suspended }).from(schema.clubs).where(eq(schema.clubs.id, r.targetId)); return { r, label: c ? `Club ${c.name}${c.s ? " [suspended]" : ""}` : "Club (deleted)" };
  }));
  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <section className="mb-12 border border-black/10 bg-[#f4f5ef] p-6"><h2 className="mk-h text-3xl">Club plans</h2><p className="mt-1 text-sm text-black/60">Payments are not connected, so Premium is granted manually. Enter a club&apos;s web address slug.</p>
        <form className="mt-4 flex flex-wrap gap-3" action={async (fd: FormData) => { "use server"; await setPlan(String(fd.get("slug") ?? ""), fd.get("plan") === "free" ? "free" : "premium"); }}><input name="slug" required placeholder="club-slug" className="h-11 border border-black/20 bg-white px-3" /><select name="plan" className="h-11 border border-black/20 bg-white px-3"><option value="premium">Premium</option><option value="free">Free</option></select><button className="mk-h bg-[#c9f53b] px-5 text-lg text-black">Set plan</button></form><p className="mt-2 text-sm"><a href="/admin/billing" className="underline">Billing: prices, codes, refunds, gifts</a> · <a href="/admin/printers" className="underline">Print shops</a></p></section>
      <h1 className="mk-h text-5xl">Reports ({rows.filter((r) => r.status === "open").length} open)</h1>
      <ul className="mt-8 divide-y divide-black/10 border border-black/10 bg-[#f4f5ef]">{named.length === 0 && <li className="p-6 text-black/60">No reports.</li>}{named.map(({ r, label }) => (
        <li key={r.id} className="grid gap-3 p-5 md:grid-cols-[1fr_auto]"><div><b>{label}</b> <span className="ml-2 text-xs uppercase tracking-widest text-red-600">{r.reason}</span> <span className="ml-2 text-xs uppercase text-black/50">{r.status}</span>{r.details && <p className="mt-1 text-black/80">{r.details}</p>}{r.reporterEmail && <p className="text-sm text-black/50">From {r.reporterEmail}</p>}</div>
          <div className="flex flex-wrap items-start gap-2 text-sm">
            <form action={resolveReport.bind(null, r.id, "dismissed", undefined)}><button className="border border-black/30 px-3 py-1.5 hover:border-black">Dismiss</button></form>
            {r.targetType === "match" ? <><a href={`/matches/${r.targetId}`} className="border border-black/30 px-3 py-1.5 hover:border-black" target="_blank">View</a><form action={resolveReport.bind(null, r.id, "actioned", "hide-video")}><button className="bg-black text-white px-3 py-1.5">Remove footage</button></form></> : r.targetType === "comment" ? <form action={resolveReport.bind(null, r.id, "actioned", "hide-comment")}><button className="bg-black text-white px-3 py-1.5">Hide comment</button></form> : r.targetType === "listing" ? <><a href={`/market/${r.targetId}`} className="border border-black/30 px-3 py-1.5 hover:border-black" target="_blank">View</a><form action={resolveReport.bind(null, r.id, "actioned", "hide-listing")}><button className="bg-black text-white px-3 py-1.5">Hide listing</button></form></> : r.targetType === "player" ? <form action={resolveReport.bind(null, r.id, "actioned", "hide-player")}><button className="bg-black text-white px-3 py-1.5">Hide player</button></form> : <form action={resolveReport.bind(null, r.id, "actioned", "suspend-club")}><button className="bg-black text-white px-3 py-1.5">Suspend club</button></form>}
            <form action={resolveReport.bind(null, r.id, "dismissed", "restore")}><button className="border border-black/30 px-3 py-1.5 text-black">Restore</button></form>
          </div></li>))}</ul></main>
  );
}
