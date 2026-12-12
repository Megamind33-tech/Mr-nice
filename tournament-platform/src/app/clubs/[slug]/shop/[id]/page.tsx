import { connection } from "next/server";
/* eslint-disable @next/next/no-img-element */
import { Shirt } from "lucide-react";
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/club-site/checkout";
import { D, Wrap } from "@/components/club-site/blocks";
import { getProduct, money } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";

export default async function Product({ params }: PageProps<"/clubs/[slug]/shop/[id]">) {
  await connection(); // per-request data
  const { slug, id } = await params;
  const club = await loadSiteClub(slug);
  if (!club) notFound();
  const p = await getProduct(club.id, id);
  if (!p) notFound();
  const sizes = (p.sizes ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return <><title>{`${p.name} | ${club.name}`}</title>
    <Wrap className="grid gap-10 py-14 lg:grid-cols-2">
      <div className="aspect-square overflow-hidden" style={{ background: "var(--card)", color: "var(--accent)" }}>{p.imageKey ? <img src={`/media/${p.imageKey}`} alt={p.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><Shirt className="size-1/2" strokeWidth={1} /></div>}</div>
      <div><p className="text-sm font-bold uppercase tracking-[.3em]" style={{ color: "var(--hi)" }}>Official merchandise</p>
        <h1 style={D(club.skinId)} className="mt-2 text-4xl md:text-6xl">{p.name}</h1>
        <p style={D(club.skinId)} className="mt-3 text-4xl" ><span style={{ color: "var(--hi)" }}>{money(p.priceCents, club.currency)}</span></p>
        {p.description && <p className="mt-5 whitespace-pre-line text-lg leading-relaxed" style={{ color: "var(--muted)" }}>{p.description}</p>}
        <div className="mt-8"><CheckoutForm clubId={club.id} slug={club.slug} kind="product" itemId={p.id} sizes={sizes} quantity submit="Request this item" /></div></div>
    </Wrap></>;
}
