import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SiteSections } from "@/components/club-site/sections";
import { loadSiteClub } from "@/lib/site-club";
import { loadSiteData } from "@/lib/site/data";

/** A page the club made in the website builder, at /clubs/<club>/p/<page>. */
export default async function SitePage({ params }: PageProps<"/clubs/[slug]/p/[page]">) {
  await connection();
  const { slug, page: pageSlug } = await params;
  const club = await loadSiteClub(slug);
  if (!club?.doc) notFound();
  const page = club.doc.pages.find((p) => p.slug === pageSlug && p.slug !== "home");
  if (!page) notFound();
  return <><title>{`${page.seoTitle || page.title} | ${club.name}`}</title>{page.seoDescription && <meta name="description" content={page.seoDescription} />}<SiteSections page={page} club={club} theme={club.doc.theme} data={await loadSiteData(club.id)} /></>;
}
