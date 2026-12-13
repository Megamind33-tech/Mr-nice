import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { isActive, isFounder, memberLabel } from "@/lib/stand";
import { myMemberships } from "@/lib/stand-server";

export const metadata: Metadata = { title: `My memberships | ${BRAND.name}` };
const day = (d: Date) => d.toISOString().slice(0, 10);

export default async function MyMemberships() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/memberships");
  const list = await myMemberships(user.id);
  return (
    <>
      <PageHead title="My memberships" sub="Clubs whose Stand you've joined. Your member number is yours for good, even if you rejoin later." />
      {!list.length ? <Empty title="You haven't joined a club yet" body="Open a club's page and choose The Stand to become a member." /> : (
        <ul className="grid gap-4 sm:grid-cols-2">{list.map(({ m, club, founderLimit }) => (
          <li key={m.id} className="rounded-2xl bg-[#14160f] p-5 text-white">
            <p className="text-sm text-white/65">{club.name}</p>
            <p className="mk-h mt-1 text-5xl tabular-nums">{memberLabel(m.memberNo!)}</p>
            <p className="mt-1 text-sm">{isFounder(m.memberNo, founderLimit) ? "Founder member" : "Member"} since {m.joinedAt ? day(m.joinedAt) : "-"}</p>
            <p className="mt-1 text-sm text-white/65">{isActive(m) ? (m.paidUntil ? `Paid until ${day(m.paidUntil)}` : "Free membership") : "Membership ended: rejoin to vote again"}</p>
            <Link href={`/clubs/${club.slug}/members`} className="mt-3 inline-block text-sm underline">Members&apos; page and votes</Link>
          </li>))}</ul>)}
    </>
  );
}
