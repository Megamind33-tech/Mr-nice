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

export const metadata: Metadata = { title: `Jersey Studio | ${BRAND.name}` };

/**
 * The Jersey Studio, full screen: the built-in 3D jersey design system (public/jersey-studio, same origin so it can read the
 * order's squad). The older Sportswear Studio (KIT_STUDIO_URL) stays reachable as the photo mockup when it is connected.
 */
export default function Page(props: PageProps<"/kit-studio">) {
  return <Suspense fallback={<div className="h-[100svh] bg-[#0d1117]" />}><KitStudio {...props} /></Suspense>;
}

async function KitStudio({ searchParams }: PageProps<"/kit-studio">) {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/kit-studio");
  const base = kitStudioUrl();
  const sp = await searchParams;
  const view = sp.view === "mockup" && base ? "mockup" : "editor";
  const order = typeof sp.order === "string" && /^[0-9a-f-]{36}$/i.test(sp.order) ? sp.order : null;
  const design = typeof sp.design === "string" && /^[0-9a-f-]{36}$/i.test(sp.design) ? sp.design : null;
  const q = new URLSearchParams({ gsn: "1" }); if (order) q.set("order", order); if (design) q.set("design", design);
  const tab = (v: string) => `inline-flex min-h-9 items-center gap-2 px-3 text-sm font-semibold ${view === v ? "bg-white text-[#0d1117]" : "text-white/75 hover:text-white"}`;
  return (
    <div className="kit-studio-shell flex h-[100svh] flex-col bg-[#0d1117] text-white">
      <header className="flex h-12 shrink-0 items-center gap-4 border-b border-white/10 px-3">
        <Link href="/dashboard/kit" className="inline-flex min-h-9 items-center gap-2 px-2 text-sm text-white/75 hover:text-white"><ArrowLeft className="size-4" aria-hidden />Jerseys</Link>
        <MkLogo className="h-6" />
        <span className="hidden truncate text-sm text-white/55 sm:inline">{ctx.club.name}</span>
        {base && (
          <nav className="ml-auto flex gap-1" aria-label="Studio">
            <Link href="/kit-studio" className={tab("editor")} aria-current={view === "editor" ? "page" : undefined}><Layers className="size-4" aria-hidden />Jersey studio</Link>
            <Link href="/kit-studio?view=mockup" className={tab("mockup")} aria-current={view === "mockup" ? "page" : undefined}><Images className="size-4" aria-hidden />Photo mockup</Link>
          </nav>
        )}
      </header>
      <iframe
        key={view}
        src={view === "mockup" && base ? `${base}/mockup` : `/jersey-studio/index.html?${q}`}
        title={view === "mockup" ? "Photo mockup" : "Jersey Studio"}
        className="min-h-0 w-full flex-1 border-0"
        allow="fullscreen; clipboard-read; clipboard-write"
      />
    </div>
  );
}
