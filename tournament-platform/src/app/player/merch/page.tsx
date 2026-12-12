import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myMerch, myPlayer } from "@/lib/player-studio";
import { money } from "@/lib/site-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My merch | ${BRAND.name}` };

export default async function MerchPage() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const items = await myMerch(me.p.id);
  return (
    <>
      <PageHead title="My merch" sub="Shirts and products your club sells with your name. They show on your channel." />
      {items.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{items.map((it) => (
        <Panel key={it.id} pad={false} className="min-w-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {it.imageKey ? <img src={`/media/${it.imageKey}`} alt="" className="aspect-[4/3] w-full bg-black/5 object-cover" /> : <div className="aspect-[4/3] bg-black/5" />}
          <div className="p-4">
            <div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{it.name}</h2>{!it.active && <span className="rounded-full bg-black/5 px-2 py-0.5 text-[11px]">Off sale</span>}</div>
            <p className="text-sm text-black/60">{money(it.priceCents, me.currency)}</p>
            <p className="mt-3 text-sm"><b className="tabular-nums">{it.sold}</b> sold{it.revenue.length ? ` · ${it.revenue.map((r) => money(r.cents, r.currency)).join(" + ")}` : ""}</p>
          </div>
        </Panel>))}</div>
        : <Panel><Empty title="No merch with your name yet" body="Your club adds player shirts in its shop. Ask them to make one with your name and number." /></Panel>}
      <p className="mt-4 text-xs text-black/50">Sales go to your club. Any share for you is agreed between you and your club.</p>
    </>
  );
}
