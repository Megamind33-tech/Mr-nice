import type { Metadata } from "next";
import { Inter, Geist, Barlow_Condensed, Playfair_Display, Archivo, Unbounded } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import { BRAND } from "@/lib/brand";
import { PromoBar } from "@/components/promo-bar";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const serif = Playfair_Display({ variable: "--font-serif", subsets: ["latin"], display: "swap" });
const wide = Archivo({ variable: "--font-wide", subsets: ["latin"], axes: ["wdth"], display: "swap" });
const tech = Unbounded({ variable: "--font-tech", subsets: ["latin"], display: "swap" });
const display = Barlow_Condensed({ variable: "--font-display", subsets: ["latin"], weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  title: `${BRAND.name} | ${BRAND.fullName}: ${BRAND.tagline.toLowerCase()}`,
  description:
    "The Global Sports Network for live matches, highlights and player connections. Every club gets a free website: post results with video, get players seen and signed, run your squad and enter competitions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${geistSans.variable} ${display.variable} ${serif.variable} ${wide.variable} ${tech.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col"><Suspense fallback={null}><PromoBar /></Suspense>{children}</body>
    </html>
  );
}
