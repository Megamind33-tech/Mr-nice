import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { cancelBooking, payBooking } from "@/app/actions/experiences";
import { ActButton, WsForm } from "@/components/workspace/forms";
import { btnGhost, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { buyerCountry } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { formatMoney } from "@/lib/billing/rules";
import { BOOKING_STATUS, EXPERIENCE_KINDS, type BookingStatus, type ExperienceKind } from "@/lib/experiences";
import { bookingsForFan } from "@/lib/experiences-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Player bookings | ${BRAND.name}` };
const when = (d: Date | null) => d ? d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
const METHOD = { card: "Card", mobile_money: "Mobile money" } as const;

export default async function MyBookings() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/experiences");
  const [rows, country] = await Promise.all([bookingsForFan(user.id), buyerCountry(undefined)]);
  const currencies = [...new Set(rows.filter((r) => r.b.status === "accepted").map((r) => r.b.currency))];
  const providers = new Map(await Promise.all(currencies.map(async (c) => [c, await providersFor(country || null, c, { includeSandbox: isAdminEmail(user.email) })] as const)));
  return (
    <>
      <PageHead title="Player bookings" sub="Meet-and-greets, coaching sessions and signed items you asked for. You pay once the player accepts." />
      <Panel pad={false}>
        {rows.length ? <ul className="divide-y divide-black/5">{rows.map((r) => {
          const s = r.b.status as BookingStatus;
          const ps = providers.get(r.b.currency) ?? [];
          return (
            <li key={r.b.id} className="grid gap-2 px-4 py-4 text-sm">
              <div className="flex flex-wrap items-center gap-2"><b className="min-w-0 flex-1">{r.title} with <Link href={`/players/${r.playerId}`} className="underline">{r.player}</Link></b>
                <span className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-semibold">{BOOKING_STATUS[s]}</span></div>
              <p className="text-black/65">{EXPERIENCE_KINDS[r.kind as ExperienceKind].label} · {formatMoney(r.b.priceMinor, r.b.currency)}{r.b.agreedAt ? ` · ${when(r.b.agreedAt)}` : r.b.preferredAt ? ` · you asked for ${when(r.b.preferredAt)}` : ""}{r.place ? ` · ${r.place}` : ""}</p>
              {r.b.playerNote && <p className="rounded bg-black/[.03] p-2">&ldquo;{r.b.playerNote}&rdquo;</p>}
              {s === "accepted" && (ps.length ? <WsForm action={payBooking.bind(null, r.b.id)} submit={`Pay ${formatMoney(r.b.priceMinor, r.b.currency)}`} pendingText="Starting payment...">
                  <input type="hidden" name="country" value={country} />
                  <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Pay with</legend>{ps.map((p, i) => (
                    <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-black/15 bg-white p-3 has-[:checked]:border-[#14160f]">
                      <input type="radio" name="provider" value={p.id} defaultChecked={i === 0} className="accent-black" />
                      <span className="flex-1"><b className="font-semibold">{p.methods.map((m) => METHOD[m]).join(" or ")}</b><span className="block text-xs text-black/55">Processed securely by {p.name}.</span></span>
                      {p.testMode && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox: admins only" : "Test mode"}</span>}</label>))}</fieldset>
                </WsForm> : <p className="text-black/60">Payments are not open in your country yet. Your booking stays accepted until you can pay.</p>)}
              {(s === "requested" || s === "accepted") && <div><ActButton act={cancelBooking.bind(null, r.b.id)} confirm="Cancel this booking request?">Cancel request</ActButton></div>}
              {s === "paid" && <p className="text-black/60">Booked. Need to cancel? Ask for a refund in <Link href="/billing" className="underline">Plans and billing</Link>.</p>}
            </li>);
        })}</ul> : <div className="p-4"><Empty title="No bookings yet" body="Players can offer meet-and-greets, coaching and signed items on their channel." action={<Link href="/players" className={btnGhost}>Browse players</Link>} /></div>}
      </Panel>
    </>
  );
}
