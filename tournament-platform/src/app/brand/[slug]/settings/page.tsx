import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { addBrandMember, removeBrandMember, updateBrand } from "@/app/actions/brand";
import { InterestsForm } from "@/components/workspace/interests-form";
import { ActButton, WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { PageHead, Panel } from "@/components/workspace/ui";
import { brandFor, brandMembers } from "@/lib/brand-data";
import { INDUSTRIES } from "@/lib/sponsor";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Profile and team | ${BRAND.name}` };

export default async function BrandSettings({ params }: PageProps<"/brand/[slug]/settings">) {
  await connection(); // per-request data
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const { brand: b, role } = ctx;
  const members = await brandMembers(b.id);
  const admin = role === "admin";
  return (
    <>
      <PageHead title="Profile and team" sub="Clubs and players see this profile when they receive your offer." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,42rem)_minmax(0,1fr)]">
        <Panel title="Brand profile">
          {admin ? (
            <WsForm action={updateBrand.bind(null, slug)} submit="Save profile">
              <WsField label="Brand name" name="name" required defaultValue={b.name} maxLength={80} />
              <div className="grid gap-4 sm:grid-cols-2">
                <WsSelect label="Industry" name="industry" required defaultValue={b.industry} options={INDUSTRIES.map((i) => [i, i])} />
                <WsField label="Country" name="country" defaultValue={b.country ?? ""} />
              </div>
              <WsField label="Contact email" name="contactEmail" type="email" required defaultValue={b.contactEmail} hint="Shown to clubs and players who receive an offer." />
              <WsField label="Website" name="website" type="url" defaultValue={b.website ?? ""} placeholder="https://" />
              <WsArea label="About" name="about" rows={4} maxLength={1000} defaultValue={b.about ?? ""} hint="What your brand stands for and the kind of partners you look for." />
            </WsForm>
          ) : <p className="text-sm text-black/60">Only a brand admin can change the profile.</p>}
        </Panel>
        <Panel title="What you look for" className="xl:col-start-1">
          {admin ? <InterestsForm slug={slug} brand={{ budgetMinMinor: b.budgetMinMinor, budgetMaxMinor: b.budgetMaxMinor, budgetCurrency: b.budgetCurrency, targetCountries: b.targetCountries, wantedPlacements: b.wantedPlacements, objectives: b.objectives, openToApplications: b.openToApplications }} />
            : <p className="text-sm text-black/60">Only a brand admin can change this.</p>}
        </Panel>
        <Panel title="Team" pad={false} className="xl:col-start-2 xl:row-start-1">
          <ul className="divide-y divide-black/5">{members.map((m) => (
            <li key={m.userId} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="min-w-0"><span className="block truncate font-medium">{m.email}</span><span className="text-xs capitalize text-black/55">{m.role}</span></span>
              {admin && m.userId !== ctx.user.id && <ActButton act={removeBrandMember.bind(null, slug, m.userId)} confirm={`Remove ${m.email} from ${b.name}?`} className="text-xs text-black/55 underline hover:text-red-700">Remove</ActButton>}
            </li>))}</ul>
          {admin && <div className="border-t border-black/10 p-4">
            <WsForm action={addBrandMember.bind(null, slug)} submit="Add to team" saved="Added.">
              <WsField label="Their email" name="email" type="email" required hint="They need an account already." />
              <WsSelect label="Role" name="role" options={[["manager", "Manager: finds talent and sends offers"], ["admin", "Admin: also edits the profile and team"]]} />
            </WsForm>
          </div>}
        </Panel>
      </div>
    </>
  );
}
