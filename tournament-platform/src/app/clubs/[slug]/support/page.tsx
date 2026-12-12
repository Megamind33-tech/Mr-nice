import { connection } from "next/server";
/* eslint-disable @next/next/no-img-element */
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/club-site/checkout";
import { D, Wrap } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { STOCK, img } from "@/components/club-site/types";
import { getCampaigns, money } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";

export default async function Support({ params }: PageProps<"/clubs/[slug]/support">) {
  await connection(); // per-request data
  const club = await loadSiteClub((await params).slug);
  if (!club) notFound();
  const campaigns = await getCampaigns(club.id);
  const list = campaigns.length ? campaigns : [{ id: "", title: "Support the club", description: `Every contribution helps ${club.name} train, travel and develop its players.`, goalCents: null, imageKey: null, raisedCents: 0 }];
  return <><title>{`Support us | ${club.name}`}</title><PageHero skin={club.skinId} title="Support the club" kicker="Donations" image={STOCK.girl} />
    <Wrap className="space-y-16 py-14">{list.map((c) => (
      <section key={c.id || "general"} className="grid gap-10 lg:grid-cols-2">
        <div><div className="aspect-[16/10] overflow-hidden"><img src={img(c.imageKey, STOCK.training)} alt="" className="h-full w-full object-cover" /></div>
          <h2 style={D(club.skinId)} className="mt-6 text-4xl">{c.title}</h2><p className="mt-3 whitespace-pre-line text-lg leading-relaxed" style={{ color: "var(--muted)" }}>{c.description}</p>
          {c.goalCents ? <div className="mt-6"><div className="h-3 w-full" style={{ background: "var(--line)" }}><div className="h-full" style={{ width: `${Math.min(100, (c.raisedCents / c.goalCents) * 100)}%`, background: "var(--accent)" }} /></div><p className="mt-2 text-sm font-semibold">{money(c.raisedCents, club.currency)} raised of {money(c.goalCents, club.currency)}</p></div> : null}</div>
        <div className="self-start p-6" style={{ border: "1px solid var(--line)" }}><h3 style={D(club.skinId)} className="mb-4 text-2xl">Make a donation</h3><CheckoutForm clubId={club.id} slug={club.slug} kind="donation" itemId={c.id} amount submit="Give" /></div>
      </section>))}</Wrap></>;
}
