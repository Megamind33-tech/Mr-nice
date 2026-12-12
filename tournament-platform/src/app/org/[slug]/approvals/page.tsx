import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { StatusButtons } from "@/components/org-bits";
import { decideAffiliation, decideEntry } from "@/app/actions/entries";
import { decideRegistration } from "@/app/actions/competition";
import { orgFor } from "@/lib/org-data";
import { approvalQueue } from "@/lib/org-console";
import { ageOn, fitsAgeGroup } from "@/lib/governance";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Approvals | ${BRAND.name}` };
const ago = (d: Date) => { const h = Math.round((Date.now() - d.getTime()) / 3600000); return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`; };

export default async function Approvals({ params }: PageProps<"/org/[slug]/approvals">) {
  await connection();
  const { slug } = await params;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const q = await approvalQueue(ctx.org.id);
  const total = q.clubs.length + q.entries.length + q.players.length;
  const [canClubs, canEntries, canPlayers] = [ctx.can("approve_affiliations"), ctx.can("manage_competitions"), ctx.can("approve_registrations")];
  const note = (ok: boolean) => !ok && <p className="px-4 pt-3 text-xs text-black/50">Your role can see these but not decide them.</p>;

  return (
    <>
      <PageHead title="Approvals" sub={total ? `${total} waiting, oldest first. Approve a club before its entries.` : "Clubs, entries and player registrations that need a decision."} />
      {!total && <Panel><Empty title="All caught up" body="When a club asks to join, enters a competition or registers a player, it waits here for your decision." /></Panel>}

      {q.clubs.length > 0 && <Panel title={`Clubs asking to join (${q.clubs.length})`} pad={false} id="clubs" className="mb-6 scroll-mt-20">
        {note(canClubs)}
        <ul className="divide-y divide-black/5">{q.clubs.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0"><Link href={`/clubs/${c.clubSlug}`} target="_blank" className="font-semibold hover:underline">{c.club}</Link>
              <p className="text-xs text-black/55">{[c.city, c.country].filter(Boolean).join(", ") || "No town given"} · {c.teams} team{c.teams === 1 ? "" : "s"} · for {c.season} · {ago(c.createdAt)}</p></div>
            {canClubs && <StatusButtons next={["approved", "rejected"]} act={(to) => decideAffiliation.bind(null, slug, c.id, to as "approved" | "rejected")} />}
          </li>))}</ul>
      </Panel>}

      {q.entries.length > 0 && <Panel id="entries" title={`Competition entries (${q.entries.length})`} pad={false} className="mb-6 scroll-mt-20">
        {note(canEntries)}
        <ul className="divide-y divide-black/5">{q.entries.map((e) => {
          const full = e.maxTeams !== null && e.accepted >= e.maxTeams, clubOk = e.affiliation === "approved";
          return (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0"><p><b>{e.club}</b> · {e.team}</p>
                <p className="text-xs text-black/55">{e.competition} {e.season} · {e.accepted}{e.maxTeams ? ` of ${e.maxTeams}` : ""} accepted · {ago(e.createdAt)}</p></div>
              {canEntries && (!clubOk ? <span className="text-xs text-black/55">Approve the club first</span>
                : <StatusButtons next={full ? ["rejected"] : ["accepted", "rejected"]} act={(to) => decideEntry.bind(null, slug, e.id, to as "accepted" | "rejected")} />)}
              {canEntries && clubOk && full && <span className="w-full text-xs text-black/55 sm:w-auto">Competition is full</span>}
            </li>);
        })}</ul>
      </Panel>}

      {q.players.length > 0 && <Panel id="players" title={`Player registrations (${q.players.length})`} pad={false} className="scroll-mt-20">
        {note(canPlayers)}
        <ul className="divide-y divide-black/5">{q.players.map((p) => {
          const fits = fitsAgeGroup(p.ageGroup, p.dob, p.cutoff);
          return (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0"><p><b>{p.player}</b> <span className="text-black/55">· {p.position}</span></p>
                <p className="text-xs text-black/55">{p.club} · {p.team} ({p.ageGroup === "open" ? "open age" : p.ageGroup}) · born {p.dob}, {ageOn(p.dob, p.cutoff)} on {p.cutoff} · {ago(p.createdAt)}</p>
                {!fits && <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-800"><AlertTriangle className="size-3.5" />Too old for {p.ageGroup} on the cutoff date</p>}</div>
              {canPlayers && <StatusButtons next={fits ? ["approved", "rejected"] : ["rejected"]} act={(to) => decideRegistration.bind(null, slug, p.id, to as "approved" | "rejected")} />}
            </li>);
        })}</ul>
      </Panel>}
    </>
  );
}
