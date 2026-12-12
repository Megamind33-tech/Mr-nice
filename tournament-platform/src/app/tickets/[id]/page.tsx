import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { WsForm, WsSelect } from "@/components/workspace/forms";
import { buyOrgTickets } from "@/app/actions/org-tickets";
import { getUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { buyerCountry } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { formatMoney } from "@/lib/billing/rules";
import { MAX_PER_ORDER, orderProblem } from "@/lib/tickets";
import { publicOrgEvent } from "@/lib/tickets-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Tickets | ${BRAND.name}` };
const METHOD = { card: "Card", mobile_money: "Mobile money" } as const;

export default function TicketEvent({ params }: PageProps<"/tickets/[id]">) {
  return (
    <div className="min-h-screen bg-[#f4f5ef] text-black"><SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-10"><Suspense fallback={<p className="text-black/60">Loading...</p>}><Body params={params} /></Suspense></main>
    </div>
  );
}

async function Body({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const r = await publicOrgEvent(id);
  if (!r) notFound();
  const { e } = r;
  const [user, country] = await Promise.all([getUser(), buyerCountry(undefined)]);
  const providers = user ? await providersFor(country || null, e.currency, { includeSandbox: isAdminEmail(user.email) }) : [];
  const closed = orderProblem(1, r.left, e.onSale, e.startsAt);
  const most = Math.min(MAX_PER_ORDER, r.left);
  return (
    <>
      <title>{`${e.title} | ${BRAND.name}`}</title>
      <Link href={`/associations/${r.orgSlug}`} className="text-sm text-black/60 underline">{r.org}</Link>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">{e.title}</h1>
      <p className="mt-2 text-black/75">{e.startsAt.toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
      <p className="text-black/75">{e.venue}</p>
      <p className="mt-4 text-2xl font-semibold">{formatMoney(e.priceMinor, e.currency)} <span className="text-base font-normal text-black/60">a ticket</span></p>
      {!closed && r.left <= 50 && <p className="mt-1 text-sm font-semibold text-amber-800">{r.left} left</p>}
      <section className="mt-8 rounded-lg border border-black/10 bg-white p-5">
        <h2 className="mb-4 font-semibold">Buy tickets</h2>
        {closed ? <p className="text-sm text-black/70">{closed}</p>
          : !user ? <p className="text-sm"><Link href={`/login?next=/tickets/${id}`} className="font-semibold underline">Sign in</Link> or <Link href={`/signup?next=/tickets/${id}`} className="font-semibold underline">create a free account</Link> to buy. Your tickets are kept in your account.</p>
          : !providers.length ? <p className="text-sm text-black/60">Online payment isn&apos;t open in your country yet.</p>
          : <WsForm action={buyOrgTickets.bind(null, id)} submit="Pay" pendingText="Starting payment...">
            <input type="hidden" name="country" value={country} />
            <WsSelect label="Tickets" name="qty" required options={Array.from({ length: most }, (_, i) => [String(i + 1), `${i + 1} × ${formatMoney(e.priceMinor, e.currency)} = ${formatMoney(e.priceMinor * (i + 1), e.currency)}`])} />
            <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Pay with</legend>{providers.map((p, i) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-black/15 bg-white p-3 has-[:checked]:border-[#14160f]">
                <input type="radio" name="provider" value={p.id} defaultChecked={i === 0} className="accent-black" />
                <span className="flex-1"><b className="font-semibold">{p.methods.map((m) => METHOD[m]).join(" or ")}</b><span className="block text-xs text-black/55">Processed securely by {p.name}.</span></span>
                {p.testMode && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox: admins only" : "Test mode"}</span>}</label>))}</fieldset>
          </WsForm>}
      </section>
      <div className="mt-6 flex gap-3 rounded-lg border border-black/10 bg-white p-4 text-sm text-black/70"><ShieldCheck className="size-5 shrink-0 text-emerald-700" />
        <p>Your tickets appear in <Link href="/me/tickets" className="underline">My tickets</Link> once the payment provider confirms the payment, each with its own QR code. Each ticket gets in once. Seats are held for 30 minutes while you pay. To cancel, ask for a refund in <Link href="/billing" className="underline">Plans and billing</Link>.</p></div>
    </>
  );
}
