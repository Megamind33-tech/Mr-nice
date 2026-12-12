import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sendOffer } from "@/app/actions/brand";
import { OfferForm } from "@/components/workspace/offer-form";
import { Empty, PageHead, Panel, btnGhost } from "@/components/workspace/ui";
import { brandFor, offerTarget } from "@/lib/brand-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `New offer | ${BRAND.name}` };
const UUID = /^[0-9a-f-]{36}$/i;

export default async function NewOffer({ params, searchParams }: PageProps<"/brand/[slug]/offers/new">) {
  await connection(); // per-request data
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const q = await searchParams;
  const kind = typeof q.player === "string" ? "player" : "club";
  const id = String(q[kind] ?? "");
  const target = UUID.test(id) ? await offerTarget(kind, id) : null;
  const b = `/brand/${slug}`;
  if (!target) return (<><PageHead title="New offer" crumbs={[["Offers", `${b}/offers`], ["New"]]} />
    <Empty title="Choose who the offer is for" body="Find a club or an adult player first, then press Send offer next to them." action={<div className="flex gap-2"><Link href={`${b}/clubs`} className={btnGhost}>Find clubs</Link><Link href={`${b}/players`} className={btnGhost}>Find players</Link></div>} /></>);
  return (
    <>
      <PageHead title={`Offer to ${target.name}`} sub={`${kind === "club" ? "Club" : "Player"} · ${target.sub ?? ""}`} crumbs={[["Offers", `${b}/offers`], ["New"]]} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,42rem)_1fr]">
        <Panel><OfferForm action={sendOffer.bind(null, slug, kind, target.id)} kind={kind} currency={target.currency} /></Panel>
        <Panel title="What happens next" className="self-start">
          <ol className="grid gap-3 text-sm text-black/70">
            <li><b className="text-black">1. They are notified.</b> {kind === "player" ? "The player, or their club if the player has not claimed their profile," : "The club's owner and finance staff"} see the offer in their inbox.</li>
            <li><b className="text-black">2. You talk it through.</b> Both sides can message on the offer.</li>
            <li><b className="text-black">3. They accept or decline.</b> You can withdraw it until they answer.</li>
            <li><b className="text-black">4. You pay them directly.</b> Payment is not taken through {BRAND.name} yet. Mark the deal completed when it has run.</li>
          </ol>
        </Panel>
      </div>
    </>
  );
}
