import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { PageHead, Panel, btnGhost, btnLime } from "@/components/workspace/ui";
import { CopyLink } from "./copy-link";
import { getDb, schema as S } from "@/db";
import { analysisPublicNote } from "./note";
import { publicOk } from "@/lib/analysis-publish";
import { getUser } from "@/lib/auth";
import { appUrl } from "@/lib/email";
import { BRAND } from "@/lib/brand";
import { myPlayer } from "@/lib/player-studio";

export const metadata: Metadata = { title: `Portfolio and invites | ${BRAND.name}` };

export default async function Portfolio() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/join/player");
  const p = me.p;
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.players).where(eq(S.players.referredBy, p.id));
  const live = publicOk(p);
  const base = appUrl();
  return (
    <>
      <PageHead title="Portfolio and invites" sub="A page you can share with any team, and a link to bring other players to GSN." />
      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        <Panel title="My portfolio">
          {live && p.publicCode ? <>
            <p className="text-sm">Anyone with this link can see it.</p><CopyLink value={`${base}/p/${p.publicCode}`} />
            <div className="mt-3 flex flex-wrap gap-2"><Link className={btnLime} href={`/p/${p.publicCode}`}>View portfolio</Link><Link className={btnGhost} href={`/p/${p.publicCode}/cv`}>Football CV</Link></div>
          </> : <p className="text-sm">{analysisPublicNote(p)}</p>}
        </Panel>
        <Panel title="Invite a player">
          {p.publicCode ? <><p className="text-sm">Players who join through this link are free to use GSN, like you. {n > 0 ? `${n} ${n === 1 ? "player has" : "players have"} joined through yours.` : ""}</p><CopyLink value={`${base}/join/player?ref=${p.publicCode}`} /></> : null}
        </Panel>
      </div>
    </>
  );
}
