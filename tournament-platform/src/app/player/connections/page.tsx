import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { PageHead, Panel, btnGhost, btnPrimary } from "@/components/workspace/ui";
import { answerConnection, requestConnection } from "@/app/actions/connections";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { myPlayer } from "@/lib/player-studio";

export const metadata: Metadata = { title: `My connections | ${BRAND.name}` };

export default async function Connections({ searchParams }: PageProps<"/player/connections">) {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/join/player");
  const sp = await searchParams;
  const db = await getDb();
  const rows = await db.select({ c: S.playerConnections, from: S.players.name, fromCode: S.players.publicCode }).from(S.playerConnections).innerJoin(S.players, eq(S.players.id, S.playerConnections.fromPlayerId))
    .where(eq(S.playerConnections.toPlayerId, me.p.id));
  const mine = await db.select({ c: S.playerConnections, to: S.players.name }).from(S.playerConnections).innerJoin(S.players, eq(S.players.id, S.playerConnections.toPlayerId)).where(eq(S.playerConnections.fromPlayerId, me.p.id));
  const incoming = rows.filter((r) => r.c.status === "requested");
  const friends = [...rows.filter((r) => r.c.status === "accepted").map((r) => r.from), ...mine.filter((r) => r.c.status === "accepted").map((r) => r.to)];
  const sent = mine.filter((r) => r.c.status === "requested");
  return (
    <>
      <PageHead title="My connections" sub="Players you know. Under-18s only connect with other under-18s or teammates." />
      {sp.ok && <p role="status" className="mb-4 rounded-md bg-[#c9f53b]/30 px-3 py-2 text-sm">{String(sp.ok)}</p>}
      {sp.e && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{String(sp.e)}</p>}
      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        <Panel title="Connect with a player">
          <form action={requestConnection} className="flex min-w-0 gap-2"><label className="min-w-0 flex-1 text-sm"><span className="sr-only">Player ID</span><input name="code" placeholder="Player ID, like GSN-ABC123" className="h-11 w-full min-w-0 border border-black/20 px-3 text-sm" /></label><button className={`${btnPrimary} h-11`} type="submit">Send request</button></form>
          {sent.length > 0 && <p className="mt-3 text-sm text-black/60">Waiting for an answer: {sent.map((s) => s.to).join(", ")}</p>}
        </Panel>
        <Panel title={`Requests for you (${incoming.length})`}>
          {incoming.length === 0 ? <p className="text-sm text-black/60">None right now.</p> : <ul className="grid gap-3">{incoming.map((r) => (
            <li key={r.c.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm"><span className="break-words">{r.from}</span>
              <span className="flex gap-2"><form action={answerConnection.bind(null, r.c.id, true)}><button className={`${btnPrimary} h-9`}>Accept</button></form><form action={answerConnection.bind(null, r.c.id, false)}><button className={`${btnGhost} h-9`}>Decline</button></form></span></li>))}</ul>}
        </Panel>
        <Panel title={`Connected (${friends.length})`}>{friends.length ? <ul className="text-sm">{friends.map((f, i) => <li key={i}>{f}</li>)}</ul> : <p className="text-sm text-black/60">No connections yet. Share your invite link on the portfolio page.</p>}</Panel>
      </div>
    </>
  );
}
