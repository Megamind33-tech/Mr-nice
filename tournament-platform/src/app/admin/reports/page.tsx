import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { resolveReport } from "@/app/actions/report";

export const metadata: Metadata = { title: "Reports | Admin", robots: { index: false } };

export default function AdminReports() {
  return <Suspense fallback={<p className="py-16 text-black/60">Loading...</p>}><Queue /></Suspense>;
}

async function Queue() {
  await connection();
  if (!(await requireAdmin())) return <div className="py-16"><h1 className="mk-h text-4xl">Not available</h1><p className="mt-3 text-black/60">This page is for platform admins. Admins are set with the ADMIN_EMAILS setting.</p></div>;
  const db = await getDb();
  const rows = await db.select().from(schema.reports).orderBy(desc(schema.reports.createdAt)).limit(100);
  const named = await Promise.all(rows.map(async (r) => {
    if (r.targetType === "player") { const [p] = await db.select({ name: schema.players.name, hidden: schema.players.hidden, club: schema.clubs.name }).from(schema.players).leftJoin(schema.clubs, eq(schema.clubs.id, schema.players.clubId)).where(eq(schema.players.id, r.targetId)); return { r, label: p ? `Player ${p.name} (${p.club ?? "no club"})${p.hidden ? " [hidden]" : ""}` : "Player (deleted)" }; }
    if (r.targetType === "match") { const [m] = await db.select({ opp: schema.matches.opponentName, club: schema.clubs.name, on: schema.matches.playedOn }).from(schema.matches).innerJoin(schema.clubs, eq(schema.clubs.id, schema.matches.clubId)).where(eq(schema.matches.id, r.targetId)); const [v] = await db.select({ h: schema.matchVideos.hidden }).from(schema.matchVideos).where(eq(schema.matchVideos.matchId, r.targetId)).limit(1); return { r, label: m ? `Match footage: ${m.club} vs ${m.opp} (${m.on})${v?.h ? " [hidden]" : ""}` : "Match (deleted)" }; }
    if (r.targetType === "listing") { const [l] = await db.select({ title: schema.marketListings.title, hidden: schema.marketListings.hidden }).from(schema.marketListings).where(eq(schema.marketListings.id, r.targetId)); return { r, label: l ? `Listing: "${l.title}"${l.hidden ? " [hidden]" : ""}` : "Listing (deleted)" }; }
    if (r.targetType === "comment") { const [cm] = await db.select({ body: schema.videoComments.body, hidden: schema.videoComments.hidden }).from(schema.videoComments).where(eq(schema.videoComments.id, r.targetId)); return { r, label: cm ? `Comment: "${cm.body.slice(0, 120)}"${cm.hidden ? " [hidden]" : ""}` : "Comment (deleted)" }; }
    if (r.targetType === "lounge") { const [lm] = await db.select({ body: schema.loungeMessages.body, hidden: schema.loungeMessages.hidden, name: schema.users.displayName }).from(schema.loungeMessages).innerJoin(schema.users, eq(schema.users.id, schema.loungeMessages.userId)).where(eq(schema.loungeMessages.id, r.targetId)); return { r, label: lm ? `Lounge message by ${lm.name ?? "a fan"}: "${lm.body.slice(0, 120)}"${lm.hidden ? " [hidden]" : ""}` : "Lounge message (deleted)" }; }
    if (r.targetType === "opportunity") { const [o] = await db.select({ title: schema.opportunities.title, st: schema.opportunities.status, club: schema.clubs.name }).from(schema.opportunities).innerJoin(schema.clubs, eq(schema.clubs.id, schema.opportunities.clubId)).where(eq(schema.opportunities.id, r.targetId)); return { r, label: o ? `Opportunity "${o.title}" by ${o.club} [${o.st}]` : "Opportunity (deleted)" }; }
    const [c] = await db.select({ name: schema.clubs.name, s: schema.clubs.suspended }).from(schema.clubs).where(eq(schema.clubs.id, r.targetId)); return { r, label: c ? `Club ${c.name}${c.s ? " [suspended]" : ""}` : "Club (deleted)" };
  }));
  return (
    <div>
      <h1 className="mk-h text-5xl">Reports ({rows.filter((r) => r.status === "open").length} open)</h1>
      <ul className="mt-8 divide-y divide-black/10 border border-black/10 bg-[#f4f5ef]">{named.length === 0 && <li className="p-6 text-black/60">No reports.</li>}{named.map(({ r, label }) => (
        <li key={r.id} className="grid gap-3 p-5 md:grid-cols-[1fr_auto]"><div><b>{label}</b> <span className="ml-2 text-xs uppercase tracking-widest text-red-600">{r.reason}</span> <span className="ml-2 text-xs uppercase text-black/50">{r.status}</span>{r.details && <p className="mt-1 text-black/80">{r.details}</p>}{r.reporterEmail && <p className="text-sm text-black/50">From {r.reporterEmail}</p>}</div>
          <div className="flex flex-wrap items-start gap-2 text-sm">
            <form action={resolveReport.bind(null, r.id, "dismissed", undefined)}><button className="border border-black/30 px-3 py-1.5 hover:border-black">Dismiss</button></form>
            {r.targetType === "match" ? <><a href={`/matches/${r.targetId}`} className="border border-black/30 px-3 py-1.5 hover:border-black" target="_blank">View</a><form action={resolveReport.bind(null, r.id, "actioned", "hide-video")}><button className="bg-black text-white px-3 py-1.5">Remove footage</button></form></> : r.targetType === "opportunity" ? <><a href={`/opportunities/${r.targetId}`} className="border border-black/30 px-3 py-1.5 hover:border-black" target="_blank">View</a><form action={resolveReport.bind(null, r.id, "actioned", "hide-opportunity")}><button className="bg-black text-white px-3 py-1.5">Remove opportunity</button></form></> : r.targetType === "lounge" ? <form action={resolveReport.bind(null, r.id, "actioned", "hide-lounge")}><button className="bg-black text-white px-3 py-1.5">Hide message</button></form> : r.targetType === "comment" ? <form action={resolveReport.bind(null, r.id, "actioned", "hide-comment")}><button className="bg-black text-white px-3 py-1.5">Hide comment</button></form> : r.targetType === "listing" ? <><a href={`/market/${r.targetId}`} className="border border-black/30 px-3 py-1.5 hover:border-black" target="_blank">View</a><form action={resolveReport.bind(null, r.id, "actioned", "hide-listing")}><button className="bg-black text-white px-3 py-1.5">Hide listing</button></form></> : r.targetType === "player" ? <form action={resolveReport.bind(null, r.id, "actioned", "hide-player")}><button className="bg-black text-white px-3 py-1.5">Hide player</button></form> : <form action={resolveReport.bind(null, r.id, "actioned", "suspend-club")}><button className="bg-black text-white px-3 py-1.5">Suspend club</button></form>}
            <form action={resolveReport.bind(null, r.id, "dismissed", "restore")}><button className="border border-black/30 px-3 py-1.5 text-black">Restore</button></form>
          </div></li>))}</ul></div>
  );
}
