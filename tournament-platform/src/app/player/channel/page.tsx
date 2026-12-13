import { hasFeature } from "@/lib/billing/server";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ChannelForm } from "@/components/workspace/channel-form";
import { btnGhost, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myClips, myPlayer } from "@/lib/player-studio";
import { parsePlayerSocial, SOCIAL_SITES, type SocialSite } from "@/lib/player-rules";
import { BRAND } from "@/lib/brand";
import { setMyDocument } from "@/app/actions/player";
import { WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { ID_TYPES, type IdType } from "@/lib/player-id";

export const metadata: Metadata = { title: `My channel | ${BRAND.name}` };
const EG: Record<SocialSite, string> = { instagram: "https://instagram.com/yourname", tiktok: "https://tiktok.com/@yourname", x: "https://x.com/yourname", youtube: "https://youtube.com/@yourname", facebook: "https://facebook.com/yourname" };

export default async function ChannelPage() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const { p } = me;
  const [all, plus] = await Promise.all([myClips(p.id), hasFeature("user", user.id, "player.profile_plus")]);
  const clips = all.filter((c) => !c.hidden);
  return (
    <>
      <PageHead title="My channel" sub="What fans and sponsors see on your page." actions={<Link href={`/players/${p.id}`} target="_blank" className={btnGhost}>View my channel</Link>} />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel className="min-w-0">
          <ChannelForm
            v={{ headline: p.headline ?? "", bio: p.bio ?? "", photoKey: p.photoKey, pinnedClipId: p.pinnedClipId ?? "", social: parsePlayerSocial(p.social) as Record<string, string> }}
            clips={clips.map((c) => [c.id, `${c.caption} (${c.views} views)`])}
            plus={plus}
            sites={(Object.keys(SOCIAL_SITES) as SocialSite[]).map((k) => [k, SOCIAL_SITES[k][0], EG[k]])} />
        </Panel>
        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          <Panel title={p.clubId ? "Managed by your club" : "Your status"}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-black/55">Club</dt><dd>{me.club}</dd>
              <dt className="text-black/55">Position</dt><dd>{p.position}</dd>
              <dt className="text-black/55">Shirt</dt><dd>{p.shirtNumber ?? "-"}</dd>
            </dl>
            <p className="mt-3 text-xs text-black/55">{!p.clubId ? "You are a free agent on GSN. When you join a club, it manages these details. " : ""}Your club keeps your squad details, tags you in clips and sells your shirt. Ask them to change these.</p>
          </Panel>
          <Panel title="Identity document">
            {p.idHash ? <p className="text-sm text-black/70">{ID_TYPES[p.idType as IdType] ?? "Document"} from {p.idCountry}, ending {p.idLast4}. Clubs and agents can find you by it, so nobody can register a second you.</p> : (
              <WsForm action={setMyDocument} submit="Save document" saved="Saved.">
                <p className="text-sm text-black/65">Add your national ID or passport so clubs and agents can confirm you are already on GSN. GSN keeps only a coded fingerprint and the last 4 characters.</p>
                <WsSelect label="Document" name="idType" options={Object.entries(ID_TYPES)} />
                <WsField label="Issued by (country)" name="idCountry" required maxLength={2} placeholder="ZM" />
                <WsField label="Number" name="idNumber" required autoComplete="off" />
              </WsForm>)}
          </Panel>
          <Panel title="Tips">
            <ul className="grid list-disc gap-1.5 pl-4 text-sm text-black/70">
              <li>Pin the clip you most want a scout or sponsor to see first.</li>
              <li>A clear, face-on photo gets more follows.</li>
              <li>Brands check your social links before they send an offer.</li>
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
