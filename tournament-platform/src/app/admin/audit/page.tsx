import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { desc } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "Audit log | Admin", robots: { index: false } };
export default function AdminAudit() { return <Suspense fallback={<p className="py-16 text-black/60">Loading...</p>}><Log /></Suspense>; }

async function Log() {
  await connection();
  if (!(await requireAdmin())) return <div className="py-16"><h1 className="mk-h text-4xl">Not available</h1></div>;
  const rows = await (await getDb()).select().from(S.auditLog).orderBy(desc(S.auditLog.createdAt)).limit(200);
  return (
    <div><h1 className="mk-h text-5xl">Audit log</h1><p className="mt-2 text-black/60">The latest 200 recorded actions: who did what, to what, when.</p>
      <div className="mt-6 overflow-x-auto"><table className="w-full min-w-[40rem] border border-black/10 text-left text-sm"><thead className="bg-[#f4f5ef]"><tr><th className="p-2">When</th><th className="p-2">Action</th><th className="p-2">Target</th><th className="p-2">Actor</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id} className="border-t border-black/10"><td className="p-2 whitespace-nowrap">{r.createdAt.toISOString().replace("T", " ").slice(0, 16)}</td><td className="p-2 font-semibold">{r.action}</td><td className="p-2 break-all">{r.target ?? ""}</td><td className="p-2 break-all text-black/60">{r.actorId?.slice(0, 8) ?? "system"}</td></tr>)}</tbody></table></div></div>
  );
}
