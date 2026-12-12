import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Avatar, Empty, PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { getSquad } from "@/lib/data";
import { getDb } from "@/db";
import { sql } from "drizzle-orm";
import { ageOn } from "@/lib/slug";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Player development | ${BRAND.name}` };

export default async function Development() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const squad = await getSquad(ctx.club.id);
  const db = await getDb();
  const res = await db.execute(sql`select p.id,
    (select max(tested_on)::text from player_tests t where t.player_id = p.id) as "lastTest",
    (select max(assessed_on)::text from player_assessments a where a.player_id = p.id) as "lastReport"
    from players p where p.club_id = ${ctx.club.id}`);
  const last = new Map(((Array.isArray(res) ? res : (res as unknown as { rows: unknown[] }).rows) as { id: string; lastTest: string | null; lastReport: string | null }[]).map((r) => [r.id, r]));
  return (
    <>
      <PageHead title="Player development" sub="Record physical tests, coach reports, minutes and ratings. Players see their own; their agent sees them once they represent the player. Never public." />
      {!squad.length ? <Empty title="No players yet" body="Add players on the Squad page first." action={<Link href="/dashboard/squad" className="text-sm underline">Go to squad</Link>} /> : (
        <div className="overflow-x-auto rounded-lg border border-black/10 bg-white"><table className="w-full text-sm">
          <caption className="sr-only">Squad development</caption>
          <thead className="border-b border-black/10 text-left text-xs text-black/55"><tr><th className="px-3 py-2.5 font-medium">Player</th><th className="px-3 font-medium">Age</th><th className="px-3 font-medium">Last test</th><th className="px-3 font-medium">Last coach report</th></tr></thead>
          <tbody className="divide-y divide-black/5">{squad.map((p) => (
            <tr key={p.id} className="hover:bg-black/[0.02]"><td className="px-3 py-2"><Link href={`/dashboard/development/${p.id}`} className="flex items-center gap-2.5 font-semibold hover:underline"><Avatar name={p.name} src={p.photoKey ? `/media/${p.photoKey}` : null} round />{p.name}</Link></td>
              <td className="px-3 tabular-nums">{ageOn(p.dateOfBirth)}</td><td className="px-3 tabular-nums">{last.get(p.id)?.lastTest ?? "–"}</td><td className="px-3 tabular-nums">{last.get(p.id)?.lastReport ?? "–"}</td></tr>))}</tbody>
        </table></div>)}
    </>
  );
}
