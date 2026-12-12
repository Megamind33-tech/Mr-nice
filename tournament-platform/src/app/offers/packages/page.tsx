import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { savePackage, setPackageActive } from "@/app/actions/sponsorship";
import { ActButton } from "@/components/workspace/forms";
import { OwnerSwitch } from "@/components/workspace/owner-switch";
import { PackageForm } from "@/components/workspace/package-form";
import { Empty, PageHead, Panel, btnGhost } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { money } from "@/lib/site-data";
import { PERIODS, PLACEMENTS, type Period, type Placement } from "@/lib/sponsor";
import { packagesOf, pickOwner, sponsorableFor } from "@/lib/sponsorship-data";

export const metadata: Metadata = { title: `Sponsorship packages | ${BRAND.name}` };

export default async function Packages({ searchParams }: PageProps<"/offers/packages">) {
  await connection();
  const user = await getUser();
  if (!user) return null;
  const q = await searchParams;
  const list = await sponsorableFor(user.id);
  const me = pickOwner(list, q.as);
  if (!me) return (<><PageHead title="Sponsorship packages" /><Empty title="Nothing to sponsor yet" body="Packages are for clubs, adult players, tournaments and association competitions. Run one of them, or claim your player profile, first." /></>);
  const owner = { kind: me.kind, id: me.id };
  const pkgs = await packagesOf(owner);
  const editing = pkgs.find((p) => p.id === q.edit);
  const base = `/offers/packages?as=${me.kind}-${me.id}`;
  return (
    <>
      <PageHead title="Sponsorship packages" sub={`What ${me.name} sells to sponsors. Brands see active packages when they look for partners, and you can attach one when you apply.`}
        actions={<Link href={`/offers/brands?as=${me.kind}-${me.id}`} className={btnGhost}>Find sponsors</Link>} />
      <OwnerSwitch list={list} current={me} base="/offers/packages" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <div className="grid min-w-0 content-start gap-3">
          {!pkgs.length ? <Empty title="No packages yet" body={me.kind === "tournament" || me.kind === "competition" ? "Start with what a sponsor would most want, such as naming rights or ground boards at every match." : "Start with the one thing a sponsor would most want from you, such as the shirt front or a run of social posts."} /> :
            pkgs.map((p) => (
              <Panel key={p.id} className={p.active ? "" : "opacity-70"}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{p.title}{!p.active && <span className="ml-2 rounded-full bg-black/5 px-2 py-0.5 text-xs font-medium text-black/60">Hidden</span>}</p>
                    <p className="text-sm text-black/60">{p.priceMinor ? `${money(p.priceMinor, p.currency)} ${PERIODS[p.period as Period]}` : "Price on request"} · {p.slots} slot{p.slots > 1 ? "s" : ""}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`${base}&edit=${p.id}#package-form`} className={btnGhost}>Edit</Link>
                    <ActButton act={setPackageActive.bind(null, owner, p.id, !p.active)}>{p.active ? "Hide" : "Show again"}</ActButton>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">{p.placements.map((x) => <span key={x} className="rounded-full bg-[#eef0e7] px-2.5 py-1 text-xs font-medium">{PLACEMENTS[x as Placement] ?? x}</span>)}</div>
                <p className="mt-3 whitespace-pre-line text-sm text-black/75">{p.description}</p>
              </Panel>))}
        </div>
        <Panel id="package-form" title={editing ? `Edit "${editing.title}"` : "New package"} className="self-start">
          <PackageForm key={editing?.id ?? "new"} action={savePackage.bind(null, owner, editing?.id ?? null)} kind={me.kind} currency={me.currency} pkg={editing} />
          {editing && <Link href={base} className="mt-3 inline-block text-sm underline">Cancel editing</Link>}
        </Panel>
      </div>
    </>
  );
}
