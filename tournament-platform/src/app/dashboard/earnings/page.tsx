import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Handshake, Heart, Hourglass, ShoppingBag, Ticket } from "lucide-react";
import { MediaEarningsPanel } from "@/components/media-earnings-panel";
import { Empty, PageHead, Panel, Stat } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { clubEarnings, clubForUser } from "@/lib/club-studio";
import { money } from "@/lib/site-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Earnings | ${BRAND.name}` };
type Row = { currency: string; cents: number };
const sum = (rows: Row[]) => rows.length ? rows.map((r) => money(r.cents, r.currency)).join(" + ") : "0";

export default async function Earnings() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const { club } = ctx;
  const e = await clubEarnings(club.id);
  const kind = (k: string) => e.byKind.filter((r) => r.kind === k);
  // Last six months in the club's own currency (other currencies are listed separately above).
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1)); return d.toISOString().slice(0, 7); });
  const series = months.map((m) => ({ m, cents: e.byMonth.find((r) => r.month === m && r.currency === club.currency)?.cents ?? 0 }));
  const top = Math.max(1, ...series.map((s) => s.cents));
  const nothing = !e.byKind.length && !e.sponsor.length && !e.pending.length;
  return (
    <>
      <PageHead title="Earnings" sub="Money from your shop, tickets, donations and sponsors. Buyers pay you directly; amounts count once you mark an order paid." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Shop" value={sum(kind("product"))} icon={ShoppingBag} />
        <Stat label="Tickets" value={sum(kind("ticket"))} icon={Ticket} />
        <Stat label="Donations" value={sum(kind("donation"))} icon={Heart} />
        <Stat label="Sponsorship" value={sum(e.sponsor)} icon={Handshake} hint="Live and completed deals" />
        <Stat label="Waiting for payment" value={sum(e.pending)} icon={Hourglass} hint={<Link href="/dashboard/site/orders" className="underline">See orders</Link>} />
      </div>
      {nothing ? <div className="mt-6"><Empty title="No money in yet" body="Add products and tickets to your website, start a donation campaign, or answer sponsorship offers." /></div> : (
        <Panel title={`Paid orders by month (${club.currency})`} className="mt-6">
          <div className="flex h-48 items-end gap-3" role="img" aria-label={`Paid orders by month: ${series.map((s) => `${s.m} ${money(s.cents, club.currency)}`).join(", ")}`}>
            {series.map((s) => (
              <div key={s.m} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-[11px] tabular-nums text-black/60">{s.cents ? money(s.cents, club.currency) : ""}</span>
                <div className="w-full max-w-16 rounded-t bg-[#14160f]" style={{ height: `${Math.max(s.cents ? 4 : 1, (s.cents / top) * 140)}px`, opacity: s.cents ? 1 : 0.15 }} />
                <span className="text-xs text-black/55">{new Date(s.m + "-01T00:00:00Z").toLocaleString("en-GB", { month: "short", timeZone: "UTC" })}</span>
              </div>))}
          </div>
        </Panel>
      )}
      <MediaEarningsPanel type="club" id={club.id} />
    </>
  );
}
