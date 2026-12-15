import { Suspense } from "react";
import { connection } from "next/server";
import { eq, isNull, sql } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { ShellSkeleton } from "@/components/workspace/ui";
import { WorkspaceShell } from "@/components/workspace/shell";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema as S } from "@/db";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<ShellSkeleton />}><Gate>{children}</Gate></Suspense>;
}

async function Gate({ children }: { children: React.ReactNode }) {
  await connection();
  if (!(await requireAdmin())) return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-16"><h1 className="mk-h text-4xl">Not available</h1><p className="mt-3 text-black/60">This page is for platform admins. Admins are set with the ADMIN_EMAILS setting.</p></main></div>
  );
  const db = await getDb();
  const c = sql<number>`count(*)::int`;
  const [[reports], [agencies], [biz], [apps]] = await Promise.all([
    db.select({ n: c }).from(S.reports).where(eq(S.reports.status, "open")),
    db.select({ n: c }).from(S.agencies).where(isNull(S.agencies.verifiedAt)),
    db.select({ n: c }).from(S.brands).where(eq(S.brands.verifyStatus, "pending")),
    db.select({ n: c }).from(S.partnershipApplications).where(eq(S.partnershipApplications.status, "pending")),
  ]);
  return (
    <WorkspaceShell current={{ kind: "admin", name: "GSN admin", href: "/admin", sub: "Platform" }} nav={[
      { items: [{ href: "/admin", label: "Overview", icon: "dashboard", exact: true }] },
      { label: "Safety", items: [{ href: "/admin/reports", label: "Reports", icon: "shield", badge: reports.n }, { href: "/admin/disputes", label: "Disputes", icon: "approvals" }, { href: "/admin/teams", label: "Team verification", icon: "shield" }, { href: "/admin/audit", label: "Audit log", icon: "report" }, { href: "/admin/acquisition", label: "Player acquisition", icon: "growth" }] },
      { label: "Partners", items: [
        { href: "/admin/commerce", label: "Businesses", icon: "building", badge: biz.n + apps.n },
        { href: "/admin/agencies", label: "Agencies", icon: "scout", badge: agencies.n },
        { href: "/admin/professionals", label: "Professionals", icon: "briefcase" },
        { href: "/admin/wallet", label: "GSN Wallet", icon: "coins" },
        { href: "/admin/awards", label: "GSN Awards", icon: "trophy" },
        { href: "/admin/printers", label: "Print shops", icon: "shirt" },
      ] },
      { label: "Money", items: [{ href: "/admin/billing", label: "Billing", icon: "wallet" }, { href: "/admin/payments", label: "Payments", icon: "coins" }, { href: "/admin/finance", label: "Financial report", icon: "report" }, { href: "/admin/payouts", label: "Payouts", icon: "wallet" }, { href: "/admin/access-fund", label: "Access Fund", icon: "heart" }] },
      { label: "Site", items: [{ href: "/admin/promotions", label: "Promotions", icon: "growth" }, { href: "/admin/industries", label: "Industries", icon: "report" }] },
    ]}>{children}</WorkspaceShell>
  );
}
