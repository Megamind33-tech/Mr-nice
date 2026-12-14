import { connection } from "next/server";
import { notFound } from "next/navigation";
import { D, Wrap, href } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { getOrder, money } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";
import Link from "next/link";
import { ticketsForOrder } from "@/lib/tickets-data";
import { showCode } from "@/lib/tickets";
import { payShopOrder } from "@/app/actions/shop";
import { WsForm } from "@/components/workspace/forms";
import { getUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { buyerCountry } from "@/lib/billing/server";
import { payChoices } from "@/lib/pay-choices";
import { ORDER_PURPOSE } from "@/lib/shop-checkout";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { fieldValues, parseStudioDesign } from "@/lib/ticket-studio-design";
import { DEFAULT_TEMPLATE_ID, templateDoc } from "@/lib/ticket-studio-design/templates";
import { renderTicketDataUrl } from "@/lib/ticket-render";

export default async function Order({ params }: PageProps<"/clubs/[slug]/order/[id]">) {
  await connection(); // per-request data
  const { slug, id } = await params;
  const club = await loadSiteClub(slug);
  if (!club) notFound();
  const o = await getOrder(id);
  if (!o || o.clubId !== club.id) notFound();
  const tickets = o.kind === "ticket" ? (await ticketsForOrder(o.id)).filter((t) => t.status !== "void") : [];
  const paid = o.status === "paid" || o.status === "fulfilled";
  const [ev] = tickets.length && o.itemId ? await (await getDb()).select().from(schema.ticketEvents).where(eq(schema.ticketEvents.id, o.itemId)) : [];
  const doc = parseStudioDesign(ev?.design)?.doc ?? templateDoc(DEFAULT_TEMPLATE_ID, { accent: club.accent, club: club.name });
  if (tickets.length && paid) return <><title>{`Your tickets | ${club.name}`}</title><PageHero skin={club.skinId} title="Your tickets" kicker={o.itemName.replace(/ ticket$/, "")} />
    <Wrap className="max-w-2xl py-14">
      <p className="text-lg" style={{ color: "var(--muted)" }}>Show one code per person at the gate, on your phone or printed. Each code gets in once. Do not share a screenshot of it before the match.</p>
      <ul className="mt-8 grid gap-8">{(await Promise.all(tickets.map(async (t) => {
        const values = fieldValues({ club: club.name, title: ev?.title ?? o.itemName.replace(/ ticket$/, ""), opponent: ev?.opponent, startsAt: ev?.startsAt ?? o.createdAt, venue: ev?.venue,
          price: money(Math.round(o.amountCents / Math.max(1, o.quantity)), o.currency), holder: o.buyerName, seat: `Ticket ${t.seq} of ${o.quantity}`, code: showCode(t.code) });
        const art = await renderTicketDataUrl({ doc, values, qr: t.status === "used" ? null : `TKT-${t.code}`, logoKey: club.logoKey, width: 1400 });
        return (
          <li key={t.id} className="p-3 sm:p-4" style={{ background: "var(--card)", color: "var(--card-ink)" }}>
            <div className={`relative ${t.status === "used" ? "opacity-40" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the issued ticket, drawn on the server with its own QR code */}
              <img src={art} alt={`Ticket ${t.seq} of ${o.quantity}, code ${showCode(t.code)}`} className="block h-auto w-full" />
            </div>
            <p className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-mono text-base font-semibold">{showCode(t.code)}</span>
              <span className="font-bold uppercase tracking-wider opacity-70">{t.status === "used" ? `Used${t.usedAt ? ` at ${t.usedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : ""}` : `Ticket ${t.seq} of ${o.quantity}`}</span></p>
          </li>);
      })))}</ul>
      <Link href={href(club)} className="mt-10 inline-block border-b-2 pb-0.5 text-sm font-bold uppercase tracking-wider" style={{ borderColor: "var(--hi)" }}>Back to {club.name}</Link>
    </Wrap></>;
  const user = o.status === "requested" ? await getUser() : null;
  const mine = user && (o.userId ? o.userId === user.id : o.buyerEmail === user.email.toLowerCase());
  const country = mine ? await buyerCountry(undefined) : "";
  const providers = mine && o.amountCents > 0 ? await payChoices({ userId: user.id, country: country || null, currency: o.currency, includeSandbox: isAdminEmail(user.email), purpose: ORDER_PURPOSE[o.kind as keyof typeof ORDER_PURPOSE] ?? "merchandise", grossMinor: o.amountCents }) : [];
  const online = o.status === "requested" && (
    <section className="mt-10 p-6" style={{ background: "var(--card)", color: "var(--card-ink)" }} aria-labelledby="pay-h">
      <h2 id="pay-h" style={D(club.skinId)} className="text-2xl">Pay online through GSN</h2>
      {!user ? <p className="mt-2">Sign in as {o.buyerEmail} to pay now by card or mobile money. <Link href={`/login?next=${encodeURIComponent(`/clubs/${slug}/order/${o.id}`)}`} className="font-semibold underline">Sign in</Link></p>
        : !mine ? <p className="mt-2 opacity-75">Only the account that placed this order can pay it online.</p>
        : o.amountCents === 0 ? <div className="mt-3"><WsForm action={payShopOrder.bind(null, o.id)} submit="Confirm free order" pendingText="Confirming..."><input type="hidden" name="country" value={country} /></WsForm></div>
        : providers.length ? <div className="mt-3"><WsForm action={payShopOrder.bind(null, o.id)} submit={`Pay ${money(o.amountCents, o.currency)}`} pendingText="Starting payment...">
            <input type="hidden" name="country" value={country} />
            <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-semibold">Pay with</legend>{providers.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-3 border p-3 text-sm" style={{ borderColor: "var(--line)" }}>
                <input type="radio" name="provider" value={p.id} defaultChecked={p.checked} />
                <span className="flex-1"><b>{p.title}</b><span className="block text-xs opacity-70">{p.sub}</span></span>
                {p.test && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox" : "Test mode"}</span>}</label>))}</fieldset>
          </WsForm><p className="mt-2 text-xs opacity-70">Your order counts as paid only once the payment provider confirms it.</p></div>
        : <p className="mt-2 opacity-75">Online payment in {o.currency} isn&apos;t open in your country yet. Pay the club directly below.</p>}
    </section>);
  return <><title>{`Request received | ${club.name}`}</title><PageHero skin={club.skinId} title="Request received" kicker={`Reference ${o.id.slice(0, 8).toUpperCase()}`} />
    <Wrap className="max-w-2xl py-14">
      <div className="p-6" style={{ background: "var(--card)", color: "var(--card-ink)" }}>
        <p style={D(club.skinId)} className="text-2xl">{o.itemName}{o.size ? ` · ${o.size}` : ""}</p>
        <p className="mt-1 opacity-70">Quantity {o.quantity} · Total <b>{money(o.amountCents, o.currency)}</b>{o.discountCents ? ` (${money(o.discountCents, o.currency)} off with your code)` : ""}</p>
        <p className="mt-1 text-sm font-semibold">{o.status === "paid" || o.status === "fulfilled" ? (o.paymentId ? "Paid through GSN" : "Paid") : o.status === "cancelled" ? "Cancelled" : "Waiting for payment"}</p>
      </div>
      {online}
      <h2 style={D(club.skinId)} className="mt-10 text-2xl">{o.status === "requested" ? "Or pay the club directly" : "Payment"}</h2>
      <p className="mt-3 whitespace-pre-line text-lg" style={{ color: "var(--muted)" }}>{club.payInstructions ?? `${club.name} will contact you at ${o.buyerEmail} with payment details.`}</p>
      <p className="mt-4 text-sm" style={{ color: "var(--muted)" }}>Use reference <b>{o.id.slice(0, 8).toUpperCase()}</b> when you pay. Your request is confirmed once the club has received payment.{o.kind === "ticket" ? " Your tickets, with a QR code for the gate, appear on this page then." : ""}</p>
      <Link href={href(club)} className="mt-10 inline-block border-b-2 pb-0.5 text-sm font-bold uppercase tracking-wider" style={{ borderColor: "var(--hi)" }}>Back to {club.name}</Link>
    </Wrap></>;
}
