import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { saveIndustry } from "@/app/actions/demand";
import { WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { PageHead, Panel } from "@/components/workspace/ui";
import { requireAdmin } from "@/lib/admin";
import { TRANSACTION_MODELS } from "@/lib/demand";
import { industries } from "@/lib/demand-data";
import { FEE_KINDS } from "@/lib/sponsor";
import { NEED_KINDS } from "@/lib/supply";

export const metadata: Metadata = { title: "Industries | Admin", robots: { index: false } };

export default function AdminIndustries() {
  return <Suspense fallback={<p className="py-16 text-black/60">Loading...</p>}><Body /></Suspense>;
}

async function Body() {
  await connection();
  if (!await requireAdmin()) notFound();
  const list = await industries(true);
  return (
    <>
      <PageHead title="Industries" sub="What each industry's business page says, which club needs count as its demand, and which fee rule its calculator uses. Changes show on /business at once." />
      <div className="grid gap-6">{list.map((t) => (
        <Panel key={t.key} title={`${t.name}${t.active ? "" : " (hidden)"}`}>
          <WsForm action={saveIndustry.bind(null, t.key)} submit="Save" saved="Saved.">
            <WsField label="Name" name="name" defaultValue={t.name} required />
            <WsArea label="The offer" name="offer" rows={2} defaultValue={t.offer} required />
            <div className="grid gap-3 md:grid-cols-2"><WsArea label="What the business gets" name="businessBenefit" rows={2} defaultValue={t.businessBenefit} required /><WsArea label="What clubs and players get" name="beneficiaryBenefit" rows={2} defaultValue={t.beneficiaryBenefit} required /></div>
            <WsArea label="What can be measured" name="metrics" rows={2} defaultValue={t.metrics} required />
            <div className="grid gap-3 md:grid-cols-2"><WsSelect label="How it works" name="model" defaultValue={t.model} options={Object.entries(TRANSACTION_MODELS)} /><WsSelect label="Fee rule for the calculator" name="feeKind" defaultValue={t.feeKind} options={Object.entries(FEE_KINDS)} /></div>
            <fieldset className="flex flex-wrap gap-x-4 gap-y-1"><legend className="mb-1 text-[13px] font-semibold text-black/75">Club needs that count as demand</legend>
              {Object.entries(NEED_KINDS).map(([k, v]) => <label key={k} className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="needKinds" value={k} defaultChecked={t.needKinds.includes(k)} className="accent-black" />{v.label}</label>)}</fieldset>
            <div className="flex flex-wrap gap-4 text-sm"><label className="flex items-center gap-1.5"><input type="checkbox" name="licensed" defaultChecked={t.licensed} className="accent-black" />Regulated (licence number required)</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" name="active" defaultChecked={t.active} className="accent-black" />Shown on /business</label></div>
          </WsForm>
        </Panel>))}</div>
    </>
  );
}
