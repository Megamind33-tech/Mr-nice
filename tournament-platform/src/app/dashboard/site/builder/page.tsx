import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHead } from "@/components/workspace/ui";
import { SiteBuilder } from "@/components/site-builder/builder";
import { StartPicker } from "@/components/site-builder/start";
import { requireSeat } from "@/lib/guard";
import { loadSiteRow } from "@/lib/site/data";
import { normalizeDoc } from "@/lib/site/spec";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Website builder | ${BRAND.name}` };

export default async function BuilderPage() {
  await connection();
  const { club } = await requireSeat("media");
  const row = await loadSiteRow(club.id);
  if (!row) return <><PageHead title="Website builder" sub="Design your club's website: pages, sections, fonts and colours, with a live preview." /><StartPicker /></>;
  return <SiteBuilder initial={normalizeDoc(row.draft)} published={row.published ? normalizeDoc(row.published) : null} clubSlug={club.slug} clubName={club.name} clubAccent={club.accent ?? "#c9f53b"} />;
}
