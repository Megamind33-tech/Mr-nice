import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Images, Layers } from "lucide-react";
import { btnGhost, btnPrimary, PageHead, Panel } from "@/components/workspace/ui";
import { Jersey } from "@/components/kit/jersey";
import { KitStatus } from "@/components/kit/status";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { clubDesigns, clubOrders, crestUrl, jerseyOf, toDesign } from "@/lib/kit/server";
import { formatMoney } from "@/lib/billing/rules";
import { BRAND } from "@/lib/brand";
import { kitStudioUrl, STUDIO_GARMENTS } from "@/lib/kit/studio-url";

export const metadata: Metadata = { title: `Jerseys | ${BRAND.name}` };

export default async function Kit() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/kit");
  const [designs, orders] = await Promise.all([clubDesigns(ctx.club.id), clubOrders(ctx.club.id)]);
  const crest = crestUrl(ctx.club.logoKey);
  const studio = kitStudioUrl();
  return (
    <>
      <PageHead title="Jerseys" sub="Design your kit, then send it to a print shop with every player's name, number and size. The printer quotes, prints and tells you when it is ready."
        actions={<><Link href="/kit-studio?view=mockup" className={btnGhost}><Images className="size-4" aria-hidden />Photo mockup</Link><Link href="/kit-studio" className={btnPrimary}><Layers className="size-4" aria-hidden />Open kit editor</Link></>} />
      <Panel title="Start from a real garment" className="mb-6">
        {studio ? <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{STUDIO_GARMENTS.map((g) => (
          <li key={g.id}><Link href="/kit-studio?view=mockup" className="group block">
            {/* eslint-disable-next-line @next/next/no-img-element -- served by the studio app on its own host */}
            <img src={`${studio}${g.photo}`} alt={g.label} loading="lazy" className="aspect-[4/5] w-full rounded-md bg-[#e9e9e9] object-cover transition group-hover:opacity-90" />
            <span className="mt-2 block text-sm font-semibold">{g.label}</span></Link></li>))}</ul>
          : <p className="text-sm text-black/60">The Sportswear Studio isn&apos;t connected on this server yet. An administrator sets KIT_STUDIO_URL.</p>}
      </Panel>
      {designs.length > 0 && <Panel title="Earlier designs" className="mb-6">
        {designs.length ? <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{designs.map((d) => (
          <li key={d.id} className="min-w-0"><Link href={d.engine === "jersey" ? `/kit-studio?design=${d.id}` : d.engine === "studio" ? `/dashboard/kit/studio/${d.id}` : `/dashboard/kit/designs/${d.id}`} className="block rounded-md border border-black/10 bg-gradient-to-b from-white to-[#eef0ea] p-2 hover:border-black/40">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {d.engine === "jersey" ? (jerseyOf(d)?.preview ? <img src={jerseyOf(d)!.preview!} alt="" className="aspect-[400/440] w-full object-contain" /> : <span className="grid aspect-[400/440] place-items-center text-xs text-black/45">No preview yet</span>) : d.engine === "studio" ? (d.previewKey ? <img src={`/media/${d.previewKey}`} alt="" className="aspect-[400/440] w-full object-contain" /> : <span className="grid aspect-[400/440] place-items-center text-xs text-black/45">No preview yet</span>)
              : <Jersey design={toDesign(d)} crest={crest} label={d.name} className="aspect-[400/440]" />}<span className="mt-1 block truncate text-center text-sm font-semibold">{d.name}</span></Link></li>))}</ul>
          : null}
      </Panel>}
      <Panel title="Print orders" pad={false} action={designs.length ? <Link href="/dashboard/kit/orders/new" className={btnGhost}>New print order</Link> : undefined}>
        {orders.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-black/50"><tr><th scope="col" className="px-4 py-2 font-medium">Design</th><th scope="col" className="px-3 py-2 font-medium">Printer</th><th scope="col" className="px-3 py-2 text-right font-medium">Shirts</th><th scope="col" className="px-3 py-2 text-right font-medium">Price</th><th scope="col" className="px-3 py-2 font-medium">Status</th><th scope="col" className="px-4 py-2 font-medium">Updated</th></tr></thead>
          <tbody className="divide-y divide-black/5">{orders.map(({ o, printer, design, shirts }) => (
            <tr key={o.id}><td className="px-4 py-2.5"><Link href={`/dashboard/kit/orders/${o.id}`} className="font-semibold underline-offset-2 hover:underline">{design ?? "Deleted design"}</Link></td><td className="px-3 py-2.5">{printer}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{shirts}</td><td className="px-3 py-2.5 text-right tabular-nums">{o.quoteMinor ? formatMoney(o.quoteMinor, o.currency) : "-"}</td>
              <td className="px-3 py-2.5"><KitStatus status={o.status} /></td><td className="px-4 py-2.5 text-black/55">{o.updatedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</td></tr>))}</tbody></table></div>
          : <p className="px-4 py-6 text-center text-sm text-black/55">No print orders yet.</p>}
      </Panel>
    </>
  );
}
