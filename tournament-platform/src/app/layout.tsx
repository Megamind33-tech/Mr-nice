import type { Metadata } from "next";
import { Inter, Geist, Barlow_Condensed, Playfair_Display, Archivo, Unbounded, Oswald, Montserrat, Poppins, Space_Grotesk, Bebas_Neue, Lora, Anton } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import { BRAND } from "@/lib/brand";
import { PromoBar } from "@/components/promo-bar";
import { ConsentBanner } from "@/components/consent-banner";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const serif = Playfair_Display({ variable: "--font-serif", subsets: ["latin"], display: "swap" });
const wide = Archivo({ variable: "--font-wide", subsets: ["latin"], axes: ["wdth"], display: "swap" });
const tech = Unbounded({ variable: "--font-tech", subsets: ["latin"], display: "swap" });
// Extra faces for the club website builder. Not preloaded: a page only downloads one when a club's theme uses it.
const oswald = Oswald({ variable: "--font-oswald", subsets: ["latin"], display: "swap", preload: false });
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], display: "swap", preload: false });
const poppins = Poppins({ variable: "--font-poppins", weight: ["400", "600", "700"], subsets: ["latin"], display: "swap", preload: false });
const grotesk = Space_Grotesk({ variable: "--font-grotesk", subsets: ["latin"], display: "swap", preload: false });
const bebas = Bebas_Neue({ variable: "--font-bebas", weight: "400", subsets: ["latin"], display: "swap", preload: false });
const lora = Lora({ variable: "--font-lora", subsets: ["latin"], display: "swap", preload: false });
const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"], display: "swap", preload: false });
const display = Barlow_Condensed({ variable: "--font-display", subsets: ["latin"], weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  title: `${BRAND.name} | ${BRAND.fullName}: ${BRAND.tagline.toLowerCase()}`,
  description:
    "The Global Sports Network for live matches, highlights and player connections. Every club gets a free website: post results with video, get players seen and signed, run your squad and enter competitions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${geistSans.variable} ${display.variable} ${serif.variable} ${wide.variable} ${tech.variable} ${oswald.variable} ${montserrat.variable} ${poppins.variable} ${grotesk.variable} ${bebas.variable} ${lora.variable} ${anton.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col"><Suspense fallback={null}><PromoBar /></Suspense>{children}<ConsentBanner pixelId={process.env.META_PIXEL_ID} /></body>
    </html>
  );
}
