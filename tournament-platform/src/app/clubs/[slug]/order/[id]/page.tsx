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
