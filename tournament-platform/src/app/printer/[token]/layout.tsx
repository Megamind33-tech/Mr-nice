import type { Metadata } from "next";
import { Suspense } from "react";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Print orders | ${BRAND.name}`, robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function PrinterLayout({ children }: LayoutProps<"/printer/[token]">) {
  return (
    <div className="ws min-h-screen bg-[#f5f6f1] text-black">
      <header className="border-b border-black/10 bg-[#14160f] px-5 py-3 text-white print:hidden"><p className="text-sm font-semibold">{BRAND.name} · Print shop orders</p></header>
      <main className="mx-auto max-w-6xl px-5 py-8"><Suspense fallback={<p className="text-sm text-black/55">Loading orders...</p>}>{children}</Suspense></main>
    </div>
  );
}
