import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { PortfolioView } from "@/components/portfolio-view";
import { PrintButton } from "./print-button";
import { BRAND } from "@/lib/brand";
import { publicPortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: `Football CV | ${BRAND.name}` };
export const instant = false;

/** A plain printable CV. Use the browser's Print, then Save as PDF. */
export default async function CvPage({ params }: PageProps<"/p/[code]/cv">) {
  await connection();
  const { code } = await params;
  const d = await publicPortfolio(code.toUpperCase());
  if (!d) notFound();
  return (
    <main className="mx-auto max-w-2xl bg-white p-6 text-black print:p-0">
      <div className="mb-6 print:hidden"><PrintButton /></div>
      <PortfolioView d={d} />
      <p className="mt-10 border-t border-black/20 pt-3 text-xs text-black/60">{BRAND.name} football CV for {d.code}. Facts marked &ldquo;written by the player&rdquo; are not verified.</p>
    </main>
  );
}
