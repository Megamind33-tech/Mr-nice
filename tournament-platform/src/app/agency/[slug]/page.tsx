import { connection } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { agencyFor, agencyReports, agencyStats, agencyTransfers } from "@/lib/talent-data";
import { canRepresent, canScout, RECOMMENDATION, TRANSFER_STATUS, type TransferStatus } from "@/lib/talent";
import { btnGhost, btnLime, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { Desk, Pipeline, StatRow } from "@/components/workspace/desk";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Agency overview | ${BRAND.name}` };

export default async function AgencyOverview({ params }: PageProps<"/agency/[slug]">) {
  await connection();
  const { slug } = await params;
  const ctx = await agencyFor(slug);
  if (!ctx) notFound();
  const b = `/agency/${slug}`, a = ctx.agency;
  const [s, reports, deals] = await Promise.all([agencyStats(a.id), canScout(a.kind) ? agencyReports(a.id) : [], canRepresent(a.kind) ? agencyTransfers(a.id) : []]);
  return (
    <>
      <PageHead title={a.name} sub="Find players, keep your reports and follow your clients' deals."
        actions={<><Link href={`${b}/shortlist`} className={btnGhost}>Shortlist</Link><Link href={`${b}/players`} className={btnLime}>Search players</Link></>} />
      {canRepresent(a.kind) && !a.verifiedAt && (
        <p role="status" className="mb-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950"><ShieldAlert className="mt-0.5 size-4 shrink-0" />
          {a.licenceNumber ? `We are checking licence ${a.licenceNumber} (${a.licenceAuthority}). You can search, shortlist and scout now, and represent players once it is verified.` : <>Add your agent licence in <Link href={`${b}/settings`} className="underline">Profile and team</Link> so it can be verified.</>}
        </p>)}
      <Desk heading={canRepresent(a.kind) ? "Your clients and their deals" : "Your scouting"}
        side={<div className="flex flex-wrap gap-2 md:flex-col"><Link href={`${b}/players`} className={btnLime}>Search players</Link>{canRepresent(a.kind) && <Link href={`${b}/clients`} className={btnGhost}>Clients</Link>}{canScout(a.kind) && <Link href={`${b}/reports`} className={btnGhost}>Reports</Link>}</div>}>
        <Pipeline stages={[
          { label: "Shortlisted", n: s.shortlist, href: `${b}/shortlist` },
          ...(canScout(a.kind) ? [{ label: "Reports written", n: s.reports, href: `${b}/reports` }] : []),
          ...(canRepresent(a.kind) ? [{ label: "Waiting for a player", n: s.pending, href: `${b}/clients`, note: "Requests not yet answered" }, { label: "Clients", n: s.clients, href: `${b}/clients` }, { label: "Open deals", n: s.deals, href: `${b}/deals`, hot: true }] : []),
        ]} />
      </Desk>
      {canRepresent(a.kind) && <StatRow items={[["Deals in progress", s.deals], ["Active clients", s.clients]]} />}
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {canScout(a.kind) && (
          <Panel title="Latest reports" pad={false} action={<Link href={`${b}/reports`} className="text-sm text-black/60 hover:text-black hover:underline">All reports</Link>}>
            {reports.length ? <ul className="divide-y divide-black/5">{reports.slice(0, 6).map(({ r, player, playerId }) => (
              <li key={r.id}><Link href={`${b}/players/${playerId}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-black/[0.02]">
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{player}</span><span className="block truncate text-xs text-black/55">{r.watchedOn} · {r.context}</span></span>
                <span className="shrink-0 text-xs font-semibold">{RECOMMENDATION[r.recommendation as keyof typeof RECOMMENDATION]}</span></Link></li>))}</ul>
              : <div className="p-4"><Empty title="No reports yet" body="Open a player from search and write a report after you watch them." /></div>}
          </Panel>)}
        {canRepresent(a.kind) && (
          <Panel title="Client deals" pad={false} action={<Link href={`${b}/deals`} className="text-sm text-black/60 hover:text-black hover:underline">All deals</Link>}>
            {deals.length ? <ul className="divide-y divide-black/5">{deals.slice(0, 6).map(({ o, player, buyer }) => (
              <li key={o.id}><Link href={`/transfers/offers/${o.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-black/[0.02]">
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{player.name}</span><span className="block truncate text-xs text-black/55">to {buyer}</span></span>
                <span className="shrink-0 text-xs font-semibold">{TRANSFER_STATUS[o.status as TransferStatus]}</span></Link></li>))}</ul>
              : <div className="p-4"><Empty title="No deals yet" body="Offers clubs make for players you represent show here." /></div>}
          </Panel>)}
      </div>
    </>
  );
}
