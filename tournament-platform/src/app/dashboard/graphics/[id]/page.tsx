import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { GraphicsStudio } from "@/components/graphics-studio";
import { requireSeat } from "@/lib/guard";
import { clubGraphic, studioData } from "@/lib/graphics/data";
import { normalizeSpec } from "@/lib/graphics/spec";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Graphics studio | ${BRAND.name}` };

export default async function GraphicStudioPage({ params }: PageProps<"/dashboard/graphics/[id]">) {
  await connection();
  const { club } = await requireSeat("media");
  const { id } = await params;
  const g = /^[0-9a-f-]{36}$/i.test(id) ? await clubGraphic(club.id, id) : null;
  if (!g) notFound();
  const { players, last } = await studioData(club.id);
  const crest = club.logoKey && /\.(png|jpg|webp)$/.test(club.logoKey) ? club.logoKey : "";
  return (
    <GraphicsStudio
      id={g.id} name={g.name} spec={{ ...normalizeSpec(g.spec), crest: normalizeSpec(g.spec).crest }} posted={g.postId}
      club={{ name: club.name, slug: club.slug, accent: club.accent ?? "#c9f53b", crestKey: crest }}
      players={players} last={last}
    />
  );
}
