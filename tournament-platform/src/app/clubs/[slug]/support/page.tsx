import { connection } from "next/server";
import { BadgeCheck } from "lucide-react";
/* eslint-disable @next/next/no-img-element */
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/club-site/checkout";
import { D, Wrap } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { STOCK, img } from "@/components/club-site/types";
import { getCampaigns, money } from "@/lib/site-data";
import { milestoneStates } from "@/lib/campaign";
import { verificationsFor } from "@/lib/campaign-verify-data";
import { loadSiteClub } from "@/lib/site-club";

export default async function Support({ params }: PageProps<"/clubs/[slug]/support">) {
  await connection(); // per-request data
  const club = await loadSiteClub((await params).slug);
  if (!club) notFound();
  // Open campaigns, and closed ones that took money: what was raised and spent stays public.
  const campaigns = (await getCampaigns(club.id, true)).filter((c) => c.active || c.raisedCents > 0);
  const list = campaigns.length ? campaigns : [{ id: "", title: "Support the club", description: `Every contribution helps ${club.name} train, travel and develop its players.`, goalCents: null, imageKey: null, raisedCents: 0, spentCents: 0, active: true, category: "general", milestones: [], updates: [] as Awaited<ReturnType<typeof getCampaigns>>[number]["updates"] }];
  const checks = (await verificationsFor(campaigns.map((c) => c.id))).filter((v) => v.status === "verified");
  const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  return <><title>{`Support us | ${club.name}`}</title><PageHero skin={club.skinId} title="Support the club" kicker="Donations" image={STOCK.girl} />
    <Wrap className="space-y-16 py-14">{list.map((c) => (
      <section key={c.id || "general"} className="grid gap-10 lg:grid-cols-2">
        <div><div className="aspect-[16/10] overflow-hidden"><img src={img(c.imageKey, STOCK.training)} alt="" className="h-full w-full object-cover" /></div>
          <h2 style={D(club.skinId)} className="mt-6 text-4xl">{c.title}</h2>
          {checks.filter((v) => v.campaignId === c.id).map((v) => <p key={v.id} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold" title={v.note ?? undefined}><BadgeCheck className="size-4" style={{ color: "var(--accent)" }} aria-hidden />Verified by <a href={`/associations/${v.orgSlug}`} className="underline">{v.org}</a>{v.decidedAt ? ` on ${day(v.decidedAt)}` : ""}</p>)}<p className="mt-3 whitespace-pre-line text-lg leading-relaxed" style={{ color: "var(--muted)" }}>{c.description}</p>
          {c.goalCents ? <div className="mt-6"><div className="h-3 w-full" style={{ background: "var(--line)" }}><div className="h-full" style={{ width: `${Math.min(100, (c.raisedCents / c.goalCents) * 100)}%`, background: "var(--accent)" }} /></div><p className="mt-2 text-sm font-semibold">{money(c.raisedCents, club.currency)} raised of {money(c.goalCents, club.currency)}</p></div> : null}
          {c.milestones.length > 0 && <ol className="mt-8 grid gap-3" aria-label="Steps">{milestoneStates(c.milestones, c.raisedCents).map((m) => (
            <li key={m.id} className="flex gap-3"><span className="mt-1.5 size-3 shrink-0 rounded-full" style={{ background: m.state === "delivered" || m.state === "funded" ? "var(--accent)" : "var(--line)" }} aria-hidden />
              <span className="min-w-0"><b>{m.title}</b> <span className="text-sm" style={{ color: "var(--muted)" }}>{money(m.targetCents, club.currency)} · {m.state === "delivered" ? "done" : m.state === "funded" ? "money raised" : m.state === "next" ? `${m.pct}% there` : "later"}</span>
                {m.deliveredNote && <span className="block text-sm" style={{ color: "var(--muted)" }}>{m.deliveredNote}</span>}</span></li>))}</ol>}
          {c.id && c.raisedCents > 0 && <p className="mt-6 text-sm" style={{ color: "var(--muted)" }}>Spent so far: <b style={{ color: "var(--ink)" }}>{money(c.spentCents, club.currency)}</b> of {money(c.raisedCents, club.currency)} received.</p>}
          {c.updates.length > 0 && <div className="mt-6"><h3 style={D(club.skinId)} className="text-xl">Where the money goes</h3><ul className="mt-3 grid gap-3">{c.updates.slice(0, 5).map((u) => (
            <li key={u.id} className="flex gap-3 text-sm">{u.receiptKey && <img src={img(u.receiptKey, STOCK.training)} alt="" className="size-14 shrink-0 object-cover" />}
              <span className="min-w-0"><span className="block text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted)" }}>{day(u.createdAt)}{u.kind === "spend" ? ` · spent ${money(u.amountCents ?? 0, club.currency)}` : ""}</span><span className="whitespace-pre-line">{u.body}</span></span></li>))}</ul></div>}</div>
        {c.active ? <div className="self-start p-6" style={{ border: "1px solid var(--line)" }}><h3 style={D(club.skinId)} className="mb-4 text-2xl">Make a donation</h3><CheckoutForm clubId={club.id} slug={club.slug} kind="donation" itemId={c.id} amount submit="Give" /></div>
          : <p className="self-start p-6 text-lg" style={{ border: "1px solid var(--line)", color: "var(--muted)" }}>This campaign is closed. Thank you to everyone who gave.</p>}
      </section>))}</Wrap></>;
}
