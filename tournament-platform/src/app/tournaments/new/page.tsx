import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Field } from "@/components/form-bits";
import { ActionForm, Area } from "@/components/manager-bits";
import { getUser } from "@/lib/auth";
import { getClubByOwner } from "@/lib/data";
import { createTournament } from "@/app/actions/tournament";

export const metadata: Metadata = { title: "Organise a tournament" };

export default function New() {
  return <div className="min-h-screen bg-white text-black"><SiteHeader /><Suspense fallback={null}><Form /></Suspense></div>;
}
async function Form() {
  await connection(); // per-request: uses the current time
  const user = await getUser();
  if (!user) redirect("/login");
  const club = await getClubByOwner(user.id);
  if (!club) redirect("/register");
  return (
    <main className="mx-auto max-w-2xl px-5 py-12"><h1 className="mk-h text-5xl">Organise a tournament</h1>
      <p className="mt-2 text-black/60">Other clubs enter online. When registration closes you start it and the fixtures are drawn automatically, seeded by club rating.</p>
      <div className="mt-8 border border-black/10 bg-[#f4f5ef] p-6">
        <ActionForm action={createTournament} submit="Create tournament">
          <Field label="Name" name="name" placeholder="Riverside Cup 2027" required />
          <label className="grid gap-1.5 text-sm font-semibold text-black/80">Format<select name="format" defaultValue="knockout" className="h-12 border border-black/20 bg-[#f4f5ef] px-3"><option value="knockout">Knockout cup (single elimination)</option><option value="league">League (everyone plays everyone once)</option></select></label>
          <div className="grid gap-4 md:grid-cols-2"><Field label="Start date" name="startsOn" type="date" /><Field label="Location" name="location" /><Field label="Maximum clubs" name="maxTeams" type="number" defaultValue="16" required /><Field label={`Entry fee (${club.currency}, 0 for free)`} name="fee" placeholder="0" /></div>
          <Area name="description" label="About the tournament" rows={4} />
          <Area name="payInstructions" label="How clubs pay the entry fee" rows={2} defaultValue={club.payInstructions ?? ""} />
        </ActionForm></div></main>
  );
}
