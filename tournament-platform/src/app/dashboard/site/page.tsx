import { redirect } from "next/navigation";

/** Old links used ?tab=; each section now has its own page. */
export default async function SiteIndex({ searchParams }: PageProps<"/dashboard/site">) {
  const tab = (await searchParams).tab;
  redirect(`/dashboard/site/${typeof tab === "string" && /^[a-z]+$/.test(tab) ? tab : "branding"}`);
}
