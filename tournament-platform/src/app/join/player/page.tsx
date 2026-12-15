import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { MkHeader, MkFooter } from "@/components/marketing";
import { PlayerStartForm } from "./start-form";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Create your free player profile | ${BRAND.name}`, description: "Join as a player with no club and no invite. Build your football profile, find a team and get seen." };
export const instant = false;

/** I am a player: the way in for anyone who plays, with or without a club. No invite, no league, no approval. */
export default async function JoinAsPlayer({ searchParams }: PageProps<"/join/player">) {
  const sp = await searchParams;
  const ref = typeof sp.ref === "string" && /^GSN-[A-Z0-9]{6}$/i.test(sp.ref) ? sp.ref.toUpperCase() : undefined;
  await connection();
  const user = await getUser();
  if (!user) redirect(`/signup?next=${encodeURIComponent("/join/player" + (ref ? `?ref=${ref}` : ""))}`);
  if (await myPlayer(user.id)) redirect("/player");
  return (
    <main className="mk bg-white text-black">
      <MkHeader />
      <section className="mx-auto max-w-2xl px-5 py-12 md:py-16">
        <p className="text-[11px] font-bold uppercase tracking-[.16em] text-black/55">I am a player</p>
        <h1 className="mk-h mt-2 text-5xl md:text-6xl">Create your football profile</h1>
        <p className="mt-4 text-black/70">Free. No club, no invite and nobody&apos;s approval needed. Tell us who you are on the pitch, and you can find a team, apply for trials and build your career from your phone.</p>
        <p className="mt-2 text-sm text-black/55">Already added by a club or an agency? Use the link they sent you to claim that profile instead, so you keep one profile. <Link href="/transfers/find" className="underline">Check if you are on GSN already</Link>.</p>
        <div className="mt-8"><PlayerStartForm refCode={ref} /></div>
      </section>
      <MkFooter />
    </main>
  );
}
