import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PageHead } from "@/components/workspace/ui";
import { Studio } from "@/components/kit/studio";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { garmentById, GARMENTS, SPORTS } from "@/lib/kit/garments";
import { BRAND } from "@/lib/brand";
import { kitStudioUrl } from "@/lib/kit/studio-url";

export const metadata: Metadata = { title: `Kit studio | ${BRAND.name}` };

export default async function NewStudio({ searchParams }: PageProps<"/dashboard/kit/studio/new">) {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/kit/studio/new");
  // New designs are made in the Sportswear Studio; this older designer stays for designs already made in it.
  if (kitStudioUrl()) redirect("/kit-studio");
  const sp = await searchParams;
  const gid = typeof sp.garment === "string" ? sp.garment : null;
  if (!gid || !GARMENTS.some((g) => g.id === gid)) return (
    <>
      <PageHead title="What are you designing?" sub="Pick the garment. You can change it later in the studio." crumbs={[["Jerseys", "/dashboard/kit"], ["New design"]]} />
      {SPORTS.map((sport) => (
        <section key={sport} className="mb-5">
          <h2 className="mb-2 text-sm font-semibold text-black/60">{sport}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{GARMENTS.filter((g) => g.sports.includes(sport)).map((g) => (
            <li key={g.id}><Link href={`/dashboard/kit/studio/new?garment=${g.id}`} className="block rounded-lg border border-black/10 bg-white p-4 hover:border-black/40">
              <span className="block font-semibold">{g.name}</span><span className="text-xs text-black/55">{g.sleeves === "none" ? "Sleeveless" : g.sleeves === "long" ? "Long sleeves" : "Short sleeves"}</span></Link></li>))}</ul>
        </section>))}
    </>
  );
  const g = garmentById(gid);
  return (
    <>
      <PageHead title="Kit studio" crumbs={[["Jerseys", "/dashboard/kit"], ["New design"]]} />
      <Studio id={null} crestKey={ctx.club.logoKey} init={{ name: `${g.name} ${new Date().getFullYear() + 1}`, garment: g.id, neck: g.neck, trim: "#111111", sheet: null }} />
    </>
  );
}
