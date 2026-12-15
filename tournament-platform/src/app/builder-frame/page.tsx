import type { Metadata } from "next";
import { connection } from "next/server";
import { BuilderFrame } from "@/components/site-builder/frame";
import { requireSeat } from "@/lib/guard";
import { loadSiteClub } from "@/lib/site-club";
import { loadSiteData, loadSiteRow } from "@/lib/site/data";
import { normalizeDoc } from "@/lib/site/spec";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

export const instant = false; // read per request, like the report page

/** The editor's live preview. It lives outside /dashboard so the page shows with no workspace chrome around it. */
export default async function BuilderFramePage() {
  await connection();
  const { club } = await requireSeat("media");
  const row = await loadSiteRow(club.id);
  const site = await loadSiteClub(club.slug);
  if (!row || !site) return <p className="p-8 text-sm">Start your site in the builder first.</p>;
  return <BuilderFrame club={site} data={await loadSiteData(club.id)} initial={normalizeDoc(row.draft)} />;
}
