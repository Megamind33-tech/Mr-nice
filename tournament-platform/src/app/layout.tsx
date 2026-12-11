import type { Metadata } from "next";
import { Geist, Archivo } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const archivo = Archivo({ variable: "--font-display", subsets: ["latin"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: "SouthernLeague | Free football platform for Malawi, Zambia and Zimbabwe",
  description:
    "Register your club free. Manage your squad, nutrition and training, enter tournaments and build a ranking that scouts and sponsors can see. For independent football in Malawi, Zambia and Zimbabwe.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${archivo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
