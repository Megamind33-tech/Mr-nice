import { connection } from "next/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { addFreeAgent } from "@/app/actions/agent-players";
import { AgentAddPlayer } from "@/components/identity/agent-add-player";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { BRAND } from "@/lib/brand";
import { canRepresent } from "@/lib/talent";
import { agencyFor } from "@/lib/talent-data";

export const metadata: Metadata = { title: `Add a player | ${BRAND.name}` };

export default async function AddFreeAgent({ params }: PageProps<"/agency/[slug]/clients/new">) {
  await connection();
  const { slug } = await params;
  const ctx = await agencyFor(slug);
  if (!ctx) notFound();
  return (
    <>
      <PageHead title="Add a player to GSN" sub="For an adult player with no club on GSN. They get an invite by email, set up their own account, and accepting it confirms you as their agent." crumbs={[["Represented players", `/agency/${slug}/clients`], ["Add a player"]]} />
      {!canRepresent(ctx.agency.kind) ? <Empty title="For player agents" body="Turn on representing players in Profile and team to add players." />
        : !ctx.agency.verifiedAt ? <Empty title="Waiting for verification" body="Once GSN has checked your licence you can add players." />
        : <Panel><AgentAddPlayer action={addFreeAgent.bind(null, slug)} /></Panel>}
    </>
  );
}
