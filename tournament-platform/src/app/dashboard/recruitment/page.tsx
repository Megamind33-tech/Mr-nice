import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead, Panel, btnPrimary } from "@/components/workspace/ui";
import { closeOpportunity, publishOpportunity } from "@/app/actions/recruitment";
import { requestVerification } from "@/app/actions/safeguarding";
import { getDb, schema as S } from "@/db";
import { and, eq } from "drizzle-orm";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { clubForArea } from "@/lib/club-studio";
import { LEVELS, POSITIONS } from "@/lib/player-onboarding-options";
import { clubOpportunities } from "@/lib/recruitment-data";
import { OPP_KINDS } from "@/lib/recruitment";

export const metadata: Metadata = { title: `Recruitment | ${BRAND.name}` };
const field = "h-11 w-full min-w-0 rounded-md border border-black/15 bg-white px-3 text-sm";

export default async function Recruitment({ searchParams }: PageProps<"/dashboard/recruitment">) {
  await connection();
  const user = await getUser();
  const club = user && await clubForArea(user.id, "squad");
  if (!club) redirect("/login?next=/dashboard/recruitment");
  const sp = await searchParams;
  const rows = await clubOpportunities(club.id);
  const db = await getDb();
  const [pending] = await db.select({ id: S.teamVerificationRequests.id }).from(S.teamVerificationRequests).where(and(eq(S.teamVerificationRequests.clubId, club.id), eq(S.teamVerificationRequests.status, "pending")));
  return (
    <>
      <PageHead title="Recruitment" sub="Publish real vacancies, trials and talent days. Players apply free of charge, and you move each one through shortlist, trial and agreement." />
      {sp.ok && <p role="status" className="mb-4 rounded-md bg-[#c9f53b]/30 px-3 py-2 text-sm">{String(sp.ok)}</p>}
      {sp.e && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{String(sp.e)}</p>}
      {!club.verifiedAt && (
        <div className="mb-4 rounded-md bg-amber-50 px-3 py-3 text-sm">
          <p>GSN has not verified your team yet. Until it does, you can only recruit players aged 18 and over, and players see a notice that you are not verified.</p>
          {pending ? <p className="mt-2 font-semibold">Your verification request is waiting for GSN.</p> : (
            <form action={requestVerification} className="mt-3 grid gap-2"><label className="grid gap-1">How can GSN check your team is real?<textarea name="note" rows={3} required minLength={20} maxLength={1500} className="w-full min-w-0 rounded-md border border-black/20 bg-white p-2" placeholder="Website or social page, league or federation, and a phone or email to confirm" /></label><button className="h-10 w-fit rounded-md bg-[#14160f] px-4 font-semibold text-white">Ask GSN to verify us</button></form>)}
        </div>)}
      <p className="mb-4 text-sm"><Link href="/dashboard/recruitment/players" className="underline">Find players who are open to a move</Link></p>
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="min-w-0">
          {rows.length === 0 ? <Empty title="Nothing published" body="Publish your first opportunity on the right." /> : (
            <ul className="grid gap-3">{rows.map(({ o, applicants }) => (
              <li key={o.id} className="min-w-0 rounded-lg border border-black/10 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><Link href={`/dashboard/recruitment/${o.id}`} className="break-words font-semibold underline">{o.title}</Link><p className="text-sm text-black/60">{OPP_KINDS[o.kind as keyof typeof OPP_KINDS]} · {o.status} · {applicants} {applicants === 1 ? "applicant" : "applicants"}</p></div>
                  {o.status === "open" && <div className="flex gap-2 text-xs"><form action={closeOpportunity.bind(null, o.id, "filled")}><button className="h-9 rounded-md border border-black/15 px-3">Mark filled</button></form><form action={closeOpportunity.bind(null, o.id, "closed")}><button className="h-9 rounded-md border border-black/15 px-3">Close</button></form></div>}
                </div></li>))}</ul>)}
        </div>
        <Panel title="Publish an opportunity">
          <form action={publishOpportunity} className="grid min-w-0 gap-3">
            <label className="grid gap-1 text-sm">Kind<select name="kind" className={field}>{Object.entries(OPP_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label className="grid gap-1 text-sm">Title<input name="title" required maxLength={120} className={field} placeholder="Open trial for forwards, Saturday" /></label>
            <label className="grid gap-1 text-sm">Description<textarea name="description" required rows={4} maxLength={3000} className="w-full min-w-0 rounded-md border border-black/15 p-3 text-sm" /></label>
            <label className="grid gap-1 text-sm">What you ask players to bring or show<textarea name="requirements" rows={2} maxLength={1500} className="w-full min-w-0 rounded-md border border-black/15 p-3 text-sm" /></label>
            <fieldset className="flex flex-wrap gap-3 text-sm"><legend className="mb-1">Positions (none means any)</legend>{POSITIONS.map((x) => <label key={x} className="flex min-h-9 items-center gap-2"><input type="checkbox" name="positions" value={x} className="size-4" />{x}</label>)}</fieldset>
            <div className="grid grid-cols-2 gap-3"><label className="grid gap-1 text-sm">Youngest<input name="ageMin" inputMode="numeric" className={field} placeholder="18" /></label><label className="grid gap-1 text-sm">Oldest<input name="ageMax" inputMode="numeric" className={field} /></label></div>
            <div className="grid grid-cols-2 gap-3"><label className="grid gap-1 text-sm">Football<select name="gender" className={field}><option value="mixed">Open to all</option><option value="men">Men&apos;s</option><option value="women">Women&apos;s</option></select></label><label className="grid gap-1 text-sm">Level<select name="level" className={field}>{Object.entries(LEVELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label></div>
            <div className="grid grid-cols-2 gap-3"><label className="grid gap-1 text-sm">City<input name="city" defaultValue={club.city ?? ""} className={field} /></label><label className="grid gap-1 text-sm">Country<input name="country" defaultValue={club.country ?? ""} className={field} /></label></div>
            <div className="grid grid-cols-2 gap-3"><label className="grid gap-1 text-sm">Event date<input type="date" name="eventDate" className={field} /></label><label className="grid gap-1 text-sm">Apply by<input type="date" name="deadline" className={field} /></label></div>
            <p className="text-xs text-black/60">Opportunities may not ask players to pay anything or promise contracts. Those are refused.</p>
            <button className={`${btnPrimary} h-11`} type="submit">Publish</button>
          </form>
        </Panel>
      </div>
    </>
  );
}
