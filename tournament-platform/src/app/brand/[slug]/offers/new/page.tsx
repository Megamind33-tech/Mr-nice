import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sendOffer } from "@/app/actions/brand";
import { OfferForm } from "@/components/workspace/offer-form";
import { Empty, PageHead, Panel, btnGhost } from "@/components/workspace/ui";
import { brandFor, offerTarget } from "@/lib/brand-data";
import { money } from "@/lib/site-data";
import { PERIODS, type Period, type TargetKind } from "@/lib/sponsor";
import { packagesOf } from "@/lib/sponsorship-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `New offer | ${BRAND.name}` };
const UUID = /^[0-9a-f-]{36}$/i;

export default async function NewOffer({ params, searchParams }: PageProps<"/brand/[slug]/offers/new">) {
  await connection(); // per-request data
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const q = await searchParams;
  const kind: TargetKind = typeof q.player === "string" ? "player" : typeof q.tournament === "string" ? "tournament" : typeof q.competition === "string" ? "competition" : "club";
  const id = String(q[kind] ?? "");
  const target = UUID.test(id) ? await offerTarget(kind, id) : null;
  const b = `/brand/${slug}`;
  if (!target) return (<><PageHead title="New offer" crumbs={[["Offers", `${b}/offers`], ["New"]]} />
    <Empty title="Choose who the offer is for" body="Find a club, an adult player, a tournament or a competition first, then press Send offer next to them." action={<div className="flex flex-wrap gap-2"><Link href={`${b}/clubs`} className={btnGhost}>Find clubs</Link><Link href={`${b}/players`} className={btnGhost}>Find players</Link><Link href={`${b}/events`} className={btnGhost}>Find tournaments</Link></div>} /></>);
  const pkgs = await packagesOf({ kind, id: target.id }, true);
  const pkg = pkgs.find((p) => p.id === q.package);
  const here = `${b}/offers/new?${kind}=${target.id}`;
  return (
    <>
      <PageHead title={`Offer to ${target.name}`} sub={`${{ club: "Club", player: "Player", tournament: "Tournament", competition: "Competition" }[kind]} · ${target.sub ?? ""}`} crumbs={[["Offers", `${b}/offers`], ["New"]]} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,42rem)_1fr]">
        <div className="grid min-w-0 content-start gap-6">
          {pkgs.length > 0 && <Panel title={`${target.name}'s sponsorship packages`}>
            <ul className="grid gap-2">{pkgs.map((p) => { const on = p.id === pkg?.id; return (
              <li key={p.id}><Link href={on ? here : `${here}&package=${p.id}`} aria-current={on ? "true" : undefined}
                className={`block rounded-md px-3 py-2 text-sm ring-1 ${on ? "bg-[#14160f] text-white ring-[#14160f]" : "ring-black/15 hover:ring-black/40"}`}>
                <span className="font-medium">{p.title}</span><span className={on ? "text-white/60" : "text-black/50"}> · {p.priceMinor ? `${money(p.priceMinor, p.currency)} ${PERIODS[p.period as Period]}` : "price on request"} · {p.slots} slot{p.slots > 1 ? "s" : ""}</span>
                <span className={`mt-0.5 block line-clamp-2 ${on ? "text-white/75" : "text-black/60"}`}>{p.description}</span></Link></li>); })}</ul>
            <p className="mt-2 text-xs text-black/50">Choose one to fill in the offer from it. You can still change anything.</p>
          </Panel>}
          <Panel><OfferForm key={pkg?.id ?? "blank"} action={sendOffer.bind(null, slug, kind, target.id)} kind={kind} currency={pkg?.currency ?? target.currency}
            defaults={pkg ? { title: pkg.title, placements: pkg.placements, amount: pkg.priceMinor ? String(pkg.priceMinor / 100) : "" } : {}} /></Panel>
        </div>
        <Panel title="What happens next" className="self-start">
          <ol className="grid gap-3 text-sm text-black/70">
            <li><b className="text-black">1. They are notified.</b> {{ player: "The player, or their club if the player has not claimed their profile,", club: "The club's owner and finance staff", tournament: "The organising club's owner and finance staff", competition: "The association's admins and competitions officers" }[kind]} see the offer in their inbox.</li>
            <li><b className="text-black">2. You talk it through.</b> Both sides can message on the offer.</li>
            <li><b className="text-black">3. They accept or decline.</b> You can withdraw it until they answer.</li>
            <li><b className="text-black">4. You pay them directly.</b> Payment is not taken through {BRAND.name} yet. Mark the deal completed when it has run.</li>
          </ol>
        </Panel>
      </div>
    </>
  );
}
