import { connection } from "next/server";
import { notFound } from "next/navigation";
import { D, Wrap, href } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { getOrder, money } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";
import Link from "next/link";
import { ticketsForOrder } from "@/lib/tickets-data";
import { showCode } from "@/lib/tickets";

export default async function Order({ params }: PageProps<"/clubs/[slug]/order/[id]">) {
  await connection(); // per-request data
  const { slug, id } = await params;
  const club = await loadSiteClub(slug);
  if (!club) notFound();
  const o = await getOrder(id);
  if (!o || o.clubId !== club.id) notFound();
  const tickets = o.kind === "ticket" ? (await ticketsForOrder(o.id)).filter((t) => t.status !== "void") : [];
  const paid = o.status === "paid" || o.status === "fulfilled";
  if (tickets.length && paid) return <><title>{`Your tickets | ${club.name}`}</title><PageHero skin={club.skinId} title="Your tickets" kicker={o.itemName.replace(/ ticket$/, "")} />
    <Wrap className="max-w-2xl py-14">
      <p className="text-lg" style={{ color: "var(--muted)" }}>Show one code per person at the gate, on your phone or printed. Each code gets in once. Do not share a screenshot of it before the match.</p>
      <ul className="mt-8 grid gap-6 sm:grid-cols-2">{tickets.map((t) => (
        <li key={t.id} className="p-5 text-center" style={{ background: "var(--card)", color: "var(--card-ink)" }}>
          <p className="text-sm font-bold uppercase tracking-wider opacity-70">Ticket {t.seq} of {o.quantity}</p>
          {t.status === "used" ? <p className="mx-auto my-4 flex aspect-square max-w-56 items-center justify-center bg-black/10 text-lg font-bold">Used{t.usedAt ? ` at ${t.usedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : ""}</p>
            : <div className="mx-auto my-4 max-w-56 bg-white p-2 [&_svg]:h-auto [&_svg]:w-full" role="img" aria-label={`QR code for ${showCode(t.code)}`} dangerouslySetInnerHTML={{ __html: t.qr }} />}
          <p className="font-mono text-lg font-semibold">{showCode(t.code)}</p>
          <p className="mt-1 text-sm opacity-70">{o.buyerName}</p>
        </li>))}</ul>
      <Link href={href(club)} className="mt-10 inline-block border-b-2 pb-0.5 text-sm font-bold uppercase tracking-wider" style={{ borderColor: "var(--hi)" }}>Back to {club.name}</Link>
    </Wrap></>;
  return <><title>{`Request received | ${club.name}`}</title><PageHero skin={club.skinId} title="Request received" kicker={`Reference ${o.id.slice(0, 8).toUpperCase()}`} />
    <Wrap className="max-w-2xl py-14">
      <div className="p-6" style={{ background: "var(--card)", color: "var(--card-ink)" }}>
        <p style={D(club.skinId)} className="text-2xl">{o.itemName}{o.size ? ` · ${o.size}` : ""}</p>
        <p className="mt-1 opacity-70">Quantity {o.quantity} · Total <b>{money(o.amountCents, o.currency)}</b></p>
      </div>
      <h2 style={D(club.skinId)} className="mt-10 text-2xl">How to pay</h2>
      <p className="mt-3 whitespace-pre-line text-lg" style={{ color: "var(--muted)" }}>{club.payInstructions ?? `${club.name} will contact you at ${o.buyerEmail} with payment details.`}</p>
      <p className="mt-4 text-sm" style={{ color: "var(--muted)" }}>Use reference <b>{o.id.slice(0, 8).toUpperCase()}</b> when you pay. Your request is confirmed once the club has received payment.{o.kind === "ticket" ? " Your tickets, with a QR code for the gate, appear on this page then." : ""}</p>
      <Link href={href(club)} className="mt-10 inline-block border-b-2 pb-0.5 text-sm font-bold uppercase tracking-wider" style={{ borderColor: "var(--hi)" }}>Back to {club.name}</Link>
    </Wrap></>;
}
