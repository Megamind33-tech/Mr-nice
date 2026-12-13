import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ArrowLeft, Images, Layers } from "lucide-react";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { kitStudioUrl } from "@/lib/kit/studio-url";
import { MkLogo } from "@/components/marketing";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Sportswear Studio | ${BRAND.name}` };

/** The Sportswear Studio, full screen, with a slim GSN bar to switch between the layer editor and the photo mockup. */
export default function Page(props: PageProps<"/kit-studio">) {
  return <Suspense fallback={<div className="h-[100svh] bg-[#0d1117]" />}><KitStudio {...props} /></Suspense>;
}

async function KitStudio({ searchParams }: PageProps<"/kit-studio">) {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/kit-studio");
  const base = kitStudioUrl();
  const view = (await searchParams).view === "mockup" ? "mockup" : "editor";
  const tab = (v: string) => `inline-flex min-h-9 items-center gap-2 px-3 text-sm font-semibold ${view === v ? "bg-white text-[#0d1117]" : "text-white/75 hover:text-white"}`;
  return (
    <div className="kit-studio-shell flex h-[100svh] flex-col bg-[#0d1117] text-white">
      <header className="flex h-12 shrink-0 items-center gap-4 border-b border-white/10 px-3">
        <Link href="/dashboard/kit" className="inline-flex min-h-9 items-center gap-2 px-2 text-sm text-white/75 hover:text-white"><ArrowLeft className="size-4" aria-hidden />Jerseys</Link>
        <MkLogo className="h-6" />
        <span className="hidden truncate text-sm text-white/55 sm:inline">{ctx.club.name}</span>
        <nav className="ml-auto flex gap-1" aria-label="Studio">
          <Link href="/kit-studio" className={tab("editor")} aria-current={view === "editor" ? "page" : undefined}><Layers className="size-4" aria-hidden />Kit editor</Link>
          <Link href="/kit-studio?view=mockup" className={tab("mockup")} aria-current={view === "mockup" ? "page" : undefined}><Images className="size-4" aria-hidden />Photo mockup</Link>
        </nav>
      </header>
      {base
        ? <iframe key={view} src={`${base}${view === "mockup" ? "/mockup" : "/"}`} title="Sportswear Studio" className="min-h-0 w-full flex-1 border-0" allow="fullscreen; clipboard-read; clipboard-write" />
        : <div className="grid flex-1 place-items-center p-6 text-center"><div className="max-w-md">
            <h1 className="text-xl font-semibold">The Sportswear Studio isn&apos;t connected on this server</h1>
            <p className="mt-3 text-white/65">An administrator sets <code className="text-white">KIT_STUDIO_URL</code> to the address where the studio runs. The deploy guide shows how.</p>
          </div></div>}
    </div>
  );
}
