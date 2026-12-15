import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Panel, PageHead, btnLime, btnPrimary } from "@/components/workspace/ui";
import { setAvailability } from "@/app/actions/recruitment";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { AVAILABILITY, VISIBILITY, ageFrom } from "@/lib/player-onboarding-options";
import { myPlayer } from "@/lib/player-studio";
import { myApplications } from "@/lib/recruitment-data";
import { STATUS_LABEL, isOpenStatus, type AppStatus } from "@/lib/recruitment";

export const metadata: Metadata = { title: `Player movement | ${BRAND.name}` };

export default async function Movement({ searchParams }: PageProps<"/player/movement">) {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/join/player");
  const sp = await searchParams;
  const p = me.p, minor = ageFrom(p.dateOfBirth) < 18;
  const apps = await myApplications(p.id);
  const open = apps.filter((a) => isOpenStatus(a.a.status));
  return (
    <>
      <PageHead title="Player movement" sub="Say whether you are open to a new team, and who can see it. Showing interest is never a transfer: nothing happens to your registration until you agree to it yourself." actions={<Link href="/player/find-team" className={btnLime}>Find your next team</Link>} />
      {sp.ok && <p role="status" className="mb-4 rounded-md bg-[#c9f53b]/30 px-3 py-2 text-sm">{String(sp.ok)}</p>}
      {sp.e && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{String(sp.e)}</p>}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <Panel title="Am I open to opportunities?">
          <form action={setAvailability} className="grid gap-5">
            <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-semibold">What are you looking for?</legend>
              {Object.entries(AVAILABILITY).map(([v, l]) => (
                <label key={v} className="flex min-h-11 items-center gap-3 rounded-md border border-black/10 px-3 text-sm has-[:checked]:border-[#14160f] has-[:checked]:bg-black/[0.03]"><input type="radio" name="availability" value={v} defaultChecked={p.availability === v} className="size-4" />{l}</label>
              ))}
            </fieldset>
            <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-semibold">Who can see this?</legend>
              {Object.entries(VISIBILITY).map(([v, l]) => {
                const blocked = minor && v === "public";
                return <label key={v} className={`flex min-h-11 items-center gap-3 rounded-md border border-black/10 px-3 text-sm has-[:checked]:border-[#14160f] has-[:checked]:bg-black/[0.03] ${blocked ? "opacity-50" : ""}`}><input type="radio" name="visibility" value={v} defaultChecked={p.availabilityVisibility === v} disabled={blocked} className="size-4" />{l}{blocked && " (not for under 18s)"}</label>;
              })}
            </fieldset>
            {minor && <p className="text-sm text-black/70">You are under 18, so you are never listed publicly, and teams you apply to must be verified by GSN. Your parent or guardian {p.guardianConsent ? "has confirmed your profile." : "still has to confirm your profile."}</p>}
            <div><button className={btnPrimary} type="submit">Save</button></div>
          </form>
        </Panel>
        <div className="grid min-w-0 content-start gap-6">
          <Panel title="Where things stand"><p className="text-sm">{open.length ? `${open.length} open ${open.length === 1 ? "application" : "applications"}.` : "No open applications yet."}</p>
            <ul className="mt-3 grid gap-2 text-sm">{open.slice(0, 4).map((a) => <li key={a.a.id}><Link className="underline" href={`/player/applications/${a.a.id}`}>{a.o.title}</Link><span className="block text-black/60">{a.club} · {STATUS_LABEL[a.a.status as AppStatus]}</span></li>)}</ul>
            <Link href="/player/applications" className="mt-3 inline-block text-sm underline">All my applications</Link></Panel>
          <Panel title="The steps, in order"><ol className="grid gap-1 text-sm text-black/80"><li>1. Interest or application sent</li><li>2. Team shortlists you</li><li>3. Trial invitation, then you confirm</li><li>4. Discussion and agreement</li><li>5. You complete registration</li></ol><p className="mt-3 text-xs text-black/60">No team can skip a step or register you. Nobody may ask you to pay to be seen, tried out or signed. Report anyone who does.</p></Panel>
        </div>
      </div>
    </>
  );
}
