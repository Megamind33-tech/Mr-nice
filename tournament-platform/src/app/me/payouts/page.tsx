import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PayoutPanel } from "@/components/payouts/payout-panel";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { canChangeAccounts, partiesFor } from "@/lib/payouts-server";
import { visitorRegion } from "@/lib/region";

export const metadata: Metadata = { title: `Payouts | ${BRAND.name}` };

export default async function MyPayouts({ searchParams }: PageProps<"/me/payouts">) {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/payouts");
  const sp = await searchParams;
  const parties = (await partiesFor(user.id)).filter((p) => p.type !== "club");
  const want = String(sp.party ?? "seller");
  const party = parties.find((p) => p.type === want && (!sp.id || p.id === sp.id)) ?? parties[0];
  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="mk-h text-5xl">Payouts</h1>
      <p className="mt-2 text-black/65">Money GSN collected for you, where it is paid, and every payout. Paid only when the payment provider confirms the transfer.</p>
      {parties.length > 1 && <nav aria-label="Whose payouts" className="mt-5 flex flex-wrap gap-2 text-sm">{parties.map((p) => <Link key={`${p.type}${p.id}`} href={p.href} aria-current={p === party ? "page" : undefined} className={`rounded-full px-3 py-1.5 ring-1 ring-black/15 ${p === party ? "bg-[#14160f] text-white" : ""}`}>{p.type === "seller" ? "Your sales" : p.name}</Link>)}</nav>}
      <div className="mt-6"><PayoutPanel party={{ type: party.type, id: party.id }} defaultCurrency={(await visitorRegion()).currency} canEditAccounts={await canChangeAccounts(user.id, party)} /></div>
    </main>
  );
}
