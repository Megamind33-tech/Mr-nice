import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { OwnerSwitch } from "@/components/workspace/owner-switch";
import { Avatar, Empty, PageHead, btnGhost } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { money } from "@/lib/site-data";
import { OBJECTIVES, type Objective } from "@/lib/sponsor";
import { brandDirectory, fitProfile, pickOwner, sponsorableFor } from "@/lib/sponsorship-data";

export const metadata: Metadata = { title: `Find sponsors | ${BRAND.name}` };

export default async function FindSponsors({ searchParams }: PageProps<"/offers/brands">) {
  await connection();
  const user = await getUser();
  if (!user) return null;
  const q = await searchParams;
  const list = await sponsorableFor(user.id);
  const me = pickOwner(list, q.as);
  if (!me) return (<><PageHead title="Find sponsors" /><Empty title="Nothing to sponsor yet" body="Clubs, adult players, tournaments and association competitions can apply to brands." /></>);
  const fit = await fitProfile(me);
  const brands = await brandDirectory(fit);
  const as = `as=${me.kind}-${me.id}`;
  return (
    <>
      <PageHead title="Find sponsors" sub={`Brands on ${BRAND.name} that take applications. The reasons under each brand come from what it says it looks for and the packages ${me.name} has published.`}
        actions={<Link href={`/offers/packages?${as}`} className={btnGhost}>{fit.placements.length ? "Your packages" : "Add a package"}</Link>} />
      <OwnerSwitch list={list} current={me} base="/offers/brands" />
      {!fit.placements.length && <p className="mb-5 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Publish a package first so brands can see what you offer, and so we can show which brands fit.</p>}
      {!brands.length ? <Empty title="No brands are taking applications yet" body="When a brand opens applications it appears here. Brands can still find you and send offers." /> : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">{brands.map((b) => (
          <li key={b.id} className="flex min-w-0 flex-col rounded-lg border border-black/10 bg-white p-4">
            <div className="flex items-center gap-3 [&>*:first-child]:size-11 [&>*:first-child]:shrink-0">
              <Avatar name={b.name} src={b.logoKey ? `/media/${b.logoKey}` : null} />
              <div className="min-w-0"><p className="truncate font-semibold">{b.name}{b.verified && <span className="ml-1.5 text-xs font-semibold text-[#5f7f00]">Verified by GSN</span>}</p><p className="truncate text-sm text-black/55">{b.industry}{b.country ? ` · ${b.country}` : ""}</p></div>
            </div>
            {b.about && <p className="mt-3 line-clamp-3 text-sm text-black/70">{b.about}</p>}
            <dl className="mt-3 grid gap-1 text-sm">
              {b.budgetCurrency && <div className="flex gap-2"><dt className="text-black/55">Budget per deal</dt><dd className="font-medium">{b.budgetMinMinor ? money(b.budgetMinMinor, b.budgetCurrency) : "Any"} to {b.budgetMaxMinor ? money(b.budgetMaxMinor, b.budgetCurrency) : "any"}</dd></div>}
              {b.objectives.length > 0 && <div className="flex gap-2"><dt className="text-black/55">Goals</dt><dd>{b.objectives.map((o) => OBJECTIVES[o as Objective] ?? o).join(", ")}</dd></div>}
            </dl>
            {b.reasons.length > 0 && <ul className="mt-3 grid gap-1 text-sm">{b.reasons.map((r) => <li key={r} className="flex gap-2"><span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#7aa300]" />{r}</li>)}</ul>}
            <div className="mt-auto pt-4"><Link href={`/offers/brands/${b.id}?${as}`} className="inline-flex h-9 items-center rounded-md bg-[#14160f] px-3.5 text-sm font-semibold text-white hover:bg-black">Apply to {b.name}</Link></div>
          </li>))}</ul>
      )}
    </>
  );
}
