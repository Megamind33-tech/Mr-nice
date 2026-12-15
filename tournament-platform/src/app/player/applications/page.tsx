import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { myPlayer } from "@/lib/player-studio";
import { myApplications } from "@/lib/recruitment-data";
import { STATUS_LABEL, type AppStatus } from "@/lib/recruitment";

export const metadata: Metadata = { title: `My applications | ${BRAND.name}` };

export default async function Applications({ searchParams }: PageProps<"/player/applications">) {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/join/player");
  const sp = await searchParams;
  const rows = await myApplications(me.p.id);
  return (
    <>
      <PageHead title="My applications" sub="Every team you have shown interest in or applied to, and where each one stands." />
      {sp.ok && <p role="status" className="mb-4 rounded-md bg-[#c9f53b]/30 px-3 py-2 text-sm">{String(sp.ok)}</p>}
      {rows.length === 0 ? <Empty title="No applications yet" body="Find an open trial or vacancy and apply. It is free." action={<Link href="/player/find-team" className="text-sm underline">Find a team</Link>} /> : (
        <ul className="grid min-w-0 gap-3">{rows.map((r) => (
          <li key={r.a.id}><Link href={`/player/applications/${r.a.id}`} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-black/10 bg-white p-4 hover:border-black/40">
            <span className="min-w-0"><span className="block break-words font-semibold">{r.o.title}</span><span className="block break-words text-sm text-black/70">{r.club}</span></span>
            <span className="rounded-full bg-black/5 px-3 py-1 text-xs font-semibold">{STATUS_LABEL[r.a.status as AppStatus]}</span>
          </Link></li>))}</ul>)}
    </>
  );
}
