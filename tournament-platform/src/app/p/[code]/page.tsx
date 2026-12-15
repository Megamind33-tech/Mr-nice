import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { MkHeader, MkFooter } from "@/components/marketing";
import { PortfolioView } from "@/components/portfolio-view";
import { BRAND } from "@/lib/brand";
import { publicPortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: `Player portfolio | ${BRAND.name}` };
export const instant = false;

export default async function PortfolioPage({ params }: PageProps<"/p/[code]">) {
  await connection();
  const { code } = await params;
  const d = await publicPortfolio(code.toUpperCase());
  if (!d) notFound();
  return (
    <main className="mk bg-white text-black"><MkHeader />
      <section className="mx-auto max-w-2xl px-5 py-12"><PortfolioView d={d} />
        <Link href={`/p/${d.code}/cv`} className="mt-8 inline-flex h-11 items-center border border-black/30 px-5 text-sm font-semibold">Football CV (print or save as PDF)</Link>
      </section><MkFooter /></main>
  );
}
