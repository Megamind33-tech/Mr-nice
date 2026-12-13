"use client";
import { ImagePicker } from "@/components/manager-bits";
import { saveChannel } from "@/app/actions/player";
import Link from "next/link";
import { WsArea, WsField, WsForm, WsSelect } from "./forms";

export function ChannelForm({ v, clips, sites, plus, forPlayer }: {
  v: { headline: string; bio: string; photoKey: string | null; pinnedClipId: string; social: Record<string, string> };
  clips: [string, string][]; sites: [string, string, string][]; plus: boolean; forPlayer?: string;
}) {
  return (
    <WsForm action={saveChannel} submit="Save channel" saved="Your channel is updated.">
      {forPlayer && <input type="hidden" name="forPlayer" value={forPlayer} />}
      <ImagePicker name="photoKey" label="Profile photo" current={v.photoKey} />
      <WsField label="Headline" name="headline" maxLength={80} defaultValue={v.headline} placeholder="Box-to-box midfielder · U23 captain" hint="One line under your name. Up to 80 characters." />
      <WsArea label="About me" name="bio" rows={4} maxLength={300} defaultValue={v.bio} hint="Up to 300 characters. Your position, ambitions, highlights." />
      {plus ? <>
      <WsSelect label="Pinned clip" name="pinnedClipId" defaultValue={v.pinnedClipId} options={[["", "No pinned clip"], ...clips]} />
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-[13px] font-semibold text-black/75">Social links</legend>
        {sites.map(([k, label, eg]) => <WsField key={k} label={label} name={k} type="url" inputMode="url" defaultValue={v.social[k] ?? ""} placeholder={eg} />)}
      </fieldset></> : <p className="rounded-md border border-dashed border-black/15 p-3 text-sm text-black/65">A pinned clip and social links come with Player Standard and Player Pro. <Link href="/pricing" className="font-semibold underline">See prices</Link></p>}
    </WsForm>
  );
}
