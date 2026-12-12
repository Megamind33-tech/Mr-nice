import Link from "next/link";
import { getUser } from "@/lib/auth";
import { myWorkspaces } from "@/lib/brand-data";
import { money } from "@/lib/site-data";
import { PERIODS, PLACEMENTS, type Period, type Placement } from "@/lib/sponsor";
import { eventSponsors, packagesOf } from "@/lib/sponsorship-data";

/**
 * The sponsor block on a tournament or competition page: current sponsors from accepted deals, and the packages the
 * organiser sells. A signed-in brand gets a direct link to make an offer; nothing here takes payment.
 */
export async function EventSponsors({ kind, id, name }: { kind: "tournament" | "competition"; id: string; name: string }) {
  const [sponsors, pkgs, user] = await Promise.all([eventSponsors(kind, id), packagesOf({ kind, id }, true), getUser()]);
  const brand = user ? (await myWorkspaces(user.id)).find((w) => w.kind === "brand") : undefined;
  if (!sponsors.length && !pkgs.length && !brand) return null;
  return (
    <section aria-labelledby={`sp-${id}`} className="border border-black/10 bg-white p-6">
      <h2 id={`sp-${id}`} className="mk-h text-3xl">Sponsors</h2>
      {sponsors.length > 0 ? (
        <ul className="mt-4 flex flex-wrap items-center gap-4">{sponsors.map((s) => {
          const inner = s.logoKey ? <img src={`/media/${s.logoKey}`} alt={s.name} className="h-10 w-auto max-w-32 object-contain" /> : <span className="font-semibold">{s.name}</span>;
          return <li key={s.brandId} title={(s.placements as Placement[]).map((p) => PLACEMENTS[p] ?? p).join(", ")}>{s.website ? <a href={s.website} rel="noopener sponsored" target="_blank">{inner}</a> : inner}</li>;
        })}</ul>
      ) : <p className="mt-2 text-sm text-black/60">{name} has no sponsors yet.</p>}
      {pkgs.length > 0 && <div className="mt-5 border-t border-black/10 pt-4">
        <h3 className="text-sm font-semibold">Sponsorship available</h3>
        <ul className="mt-2 grid gap-1.5 text-sm">{pkgs.map((p) => (
          <li key={p.id}><span className="font-medium">{p.title}</span> <span className="text-black/60">· {(p.placements as Placement[]).map((x) => PLACEMENTS[x] ?? x).join(", ")} · {p.priceMinor ? `${money(p.priceMinor, p.currency)} ${PERIODS[p.period as Period]}` : "price on request"}</span></li>))}</ul>
      </div>}
      {brand ? <Link href={`${brand.href}/offers/new?${kind}=${id}`} className="mt-4 inline-flex h-9 items-center rounded-md bg-[#c9f53b] px-3.5 text-sm font-semibold">Send {brand.name}&apos;s offer</Link>
        : pkgs.length > 0 && <p className="mt-3 text-xs text-black/55">Brands make offers from their GSN brand workspace.</p>}
    </section>
  );
}
