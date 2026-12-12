import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { saveNeed } from "@/app/actions/supply";
import { NeedForm } from "@/components/workspace/supply-forms";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { clubForUser } from "@/lib/club-studio";
import { needLabel, NEED_STATUS, type NeedStatus } from "@/lib/supply";
import { needsOf } from "@/lib/supply-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Suppliers and quotes | ${BRAND.name}` };

export default async function Needs() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/needs");
  const rows = await needsOf(ctx.club.id);
  return (
    <>
      <PageHead title="Suppliers and quotes" sub="Post what the club needs, ask suppliers in the marketplace for a price, and compare their answers. You agree payment and delivery with the supplier directly; GSN takes no payment and no fee for quotes." />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="needs-h">
          <h2 id="needs-h" className="mb-3 text-lg font-semibold">Your needs</h2>
          {!rows.length ? <Empty title="No needs posted" body="Post one with the form, then ask matching suppliers for prices." /> : (
            <ul className="grid gap-3">{rows.map(({ n, asked, priced }) => (
              <li key={n.id}><Link href={`/dashboard/needs/${n.id}`} className="block rounded-lg border border-black/10 bg-white p-4 hover:border-black/40">
                <div className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-semibold">{n.title}</span>
                  <span className={`rounded px-2 py-0.5 text-xs ${n.status === "open" ? "bg-[#c9f53b]/40" : "bg-black/5 text-black/60"}`}>{NEED_STATUS[n.status as NeedStatus]}</span></div>
                <p className="mt-1 text-sm text-black/60">{needLabel(n.kind)}{n.budgetMinor ? ` · budget ${formatMoney(n.budgetMinor, n.currency)}` : ""}{n.neededBy ? ` · by ${n.neededBy}` : ""}</p>
                <p className="mt-2 text-sm">{asked ? `${asked} supplier${asked === 1 ? "" : "s"} asked` : "No suppliers asked yet"}{priced ? <b> · {priced} price{priced === 1 ? "" : "s"} to review</b> : ""}</p>
              </Link></li>))}</ul>)}
        </section>
        <Panel title="Post a need"><NeedForm action={saveNeed} currency={ctx.club.currency} country={ctx.club.country ?? ""} /></Panel>
      </div>
    </>
  );
}
