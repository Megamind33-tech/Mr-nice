import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { OrgShell } from "@/components/workspace/org-shell";
import { ShellSkeleton } from "@/components/workspace/ui";
import { orgFor } from "@/lib/org-data";

/** The association console: every page under /org/[slug] shares its menu. */
export default function OrgLayout({ children, params }: LayoutProps<"/org/[slug]">) {
  return <Suspense fallback={<ShellSkeleton />}><Console params={params}>{children}</Console></Suspense>;
}

async function Console({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  if (!await getUser()) redirect(`/login?next=/org/${slug}`);
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const { org, can } = ctx;
  return <OrgShell org={org} can={{ results: can("confirm_results"), production: can("run_production"), officiate: can("officiate") }}>{children}</OrgShell>;
}
