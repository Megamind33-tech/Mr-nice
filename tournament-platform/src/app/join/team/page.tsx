import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { MkHeader, MkFooter } from "@/components/marketing";
import { TeamStartForm } from "./form";
import { getUser } from "@/lib/auth";
import { clubSeat } from "@/lib/club-studio";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Register your team | ${BRAND.name}`, description: "Community, amateur, university and academy teams can register free, publish trials and find players." };
export const instant = false;

export default async function JoinAsTeam() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/signup?next=/join/team");
  if (await clubSeat(user.id)) redirect("/dashboard/recruitment");
  return (
    <main className="mk bg-white text-black">
      <MkHeader />
      <section className="mx-auto max-w-2xl px-5 py-12 md:py-16">
        <p className="text-[11px] font-bold uppercase tracking-[.16em] text-black/55">I run a team</p>
        <h1 className="mk-h mt-2 text-5xl md:text-6xl">Find players for your team</h1>
        <p className="mt-4 text-black/70">Free for community, amateur, university and academy teams. Publish a trial or vacancy and players apply. You never charge players to be seen, tried out or signed.</p>
        <div className="mt-8"><TeamStartForm /></div>
      </section>
      <MkFooter />
    </main>
  );
}
