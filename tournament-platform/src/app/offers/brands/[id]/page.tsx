import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { applyToBrand } from "@/app/actions/sponsorship";
import { OfferForm } from "@/components/workspace/offer-form";
import { OwnerSwitch } from "@/components/workspace/owner-switch";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { money } from "@/lib/site-data";
import { brandFit, OBJECTIVES, PERIODS, PLACEMENTS, type Objective, type Period, type Placement } from "@/lib/sponsor";
import { brandProfile, fitProfile, packagesOf, pickOwner, sponsorableFor } from "@/lib/sponsorship-data";

export const metadata: Metadata = { title: `Apply for sponsorship | ${BRAND.name}` };

export default async function ApplyToBrand({ params, searchParams }: PageProps<"/offers/brands/[id]">) {
  await connection();
  const user = await getUser();
  if (!user) return null;
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const brand = await brandProfile(id);
  const crumbs: [string, string?][] = [["Find sponsors", "/offers/brands"], [brand?.name ?? "Brand"]];
  if (!brand || !brand.openToApplications) return (<><PageHead title="Not taking applications" crumbs={crumbs} /><Empty title="This brand is not taking applications right now" body="Look at the other brands, or wait for an offer." action={<Link href="/offers/brands" className="underline">Back to sponsors</Link>} /></>);
  const list = await sponsorableFor(user.id);
  const me = pickOwner(list, q.as);
  if (!me) return (<><PageHead title={`Apply to ${brand.name}`} crumbs={crumbs} /><Empty title="Nothing to sponsor yet" body="Clubs, adult players, tournaments and association competitions can apply to brands." /></>);
  const [pkgs, fit] = await Promise.all([packagesOf(me, true), fitProfile(me)]);
  const pkg = pkgs.find((p) => p.id === q.package);
  const reasons = brandFit(brand, fit);
  const as = `as=${me.kind}-${me.id}`;
  return (
    <>
      <PageHead title={`Apply to ${brand.name}`} sub={`As ${me.name}. ${brand.name} is told, can ask questions in the messages, and accepts or declines.`} crumbs={crumbs} />
      <OwnerSwitch list={list} current={me} base={`/offers/brands/${brand.id}`} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,42rem)_minmax(0,1fr)]">
        <div className="grid min-w-0 content-start gap-6">
          {pkgs.length > 0 && <Panel title="Start from a package">
            <div className="flex flex-wrap gap-2">{pkgs.map((p) => { const on = p.id === pkg?.id; return (
              <Link key={p.id} href={`/offers/brands/${brand.id}?${as}${on ? "" : `&package=${p.id}`}`} aria-current={on ? "true" : undefined}
                className={`rounded-md px-3 py-2 text-sm ring-1 ${on ? "bg-[#14160f] text-white ring-[#14160f]" : "ring-black/15 hover:ring-black/40"}`}>
                <span className="font-medium">{p.title}</span><span className={on ? "text-white/60" : "text-black/50"}> · {p.priceMinor ? `${money(p.priceMinor, p.currency)} ${PERIODS[p.period as Period]}` : "on request"}</span></Link>); })}</div>
          </Panel>}
          <Panel title="Your application">
            <OfferForm key={pkg?.id ?? "blank"} action={applyToBrand.bind(null, brand.id, { kind: me.kind, id: me.id }, pkg?.id ?? null)} kind={me.kind} currency={pkg?.currency ?? me.currency}
              submit="Send application" asker="recipient"
              defaults={pkg ? { title: pkg.title, placements: pkg.placements, brief: pkg.description, amount: pkg.priceMinor ? String(pkg.priceMinor / 100) : "" } : {}} />
          </Panel>
        </div>
        <div className="grid min-w-0 content-start gap-6">
          <Panel title={brand.name}>
            <p className="text-sm text-black/55">{brand.industry}{brand.country ? ` · ${brand.country}` : ""}{brand.verifyStatus === "verified" && <span className="ml-1.5 font-semibold text-[#5f7f00]">· Verified by GSN</span>}</p>
            {brand.about && <p className="mt-2 whitespace-pre-line text-sm text-black/75">{brand.about}</p>}
            <dl className="mt-3 grid gap-2 text-sm">
              {brand.budgetCurrency && <div><dt className="text-black/55">Budget per deal</dt><dd className="font-medium">{brand.budgetMinMinor ? money(brand.budgetMinMinor, brand.budgetCurrency) : "Any"} to {brand.budgetMaxMinor ? money(brand.budgetMaxMinor, brand.budgetCurrency) : "any"}</dd></div>}
              {brand.wantedPlacements.length > 0 && <div><dt className="text-black/55">Looks for</dt><dd>{brand.wantedPlacements.map((p) => PLACEMENTS[p as Placement] ?? p).join(", ")}</dd></div>}
              {brand.targetCountries.length > 0 && <div><dt className="text-black/55">Where</dt><dd>{brand.targetCountries.join(", ")}</dd></div>}
              {brand.objectives.length > 0 && <div><dt className="text-black/55">Goals</dt><dd>{brand.objectives.map((o) => OBJECTIVES[o as Objective] ?? o).join(", ")}</dd></div>}
            </dl>
          </Panel>
          {reasons.length > 0 && <Panel title="Why it may fit"><ul className="grid gap-1 text-sm">{reasons.map((r) => <li key={r}>{r}</li>)}</ul></Panel>}
          <Panel title="What happens next">
            <ol className="grid gap-2 text-sm text-black/70">
              <li>1. {brand.name}&apos;s team is notified and sees your application with your public profile.</li>
              <li>2. You can talk it through in the messages, and withdraw it until they answer.</li>
              <li>3. If they accept, you agree deliverables on the deal and the logo can go on your site.</li>
              <li>4. The brand pays through {BRAND.name}, in full or in instalments. Each payment shows {BRAND.name}&apos;s programme fee and counts only once the payment provider confirms it.</li>
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
