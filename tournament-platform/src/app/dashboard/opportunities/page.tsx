import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead } from "@/components/workspace/ui";
import { OPPORTUNITY_KINDS, type OpportunityKind } from "@/lib/activation";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { BRAND } from "@/lib/brand";
import { clubForUser } from "@/lib/club-studio";
import { opportunityInbox } from "@/lib/opportunities-data";

export const metadata: Metadata = { title: `Opportunities | ${BRAND.name}` };
const pill = (on: boolean) => `rounded-full px-3 py-1.5 text-sm ring-1 ring-black/15 ${on ? "bg-[#14160f] text-white ring-[#14160f]" : "hover:ring-black/40"}`;

export default async function Opportunities({ searchParams }: PageProps<"/dashboard/opportunities">) {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/opportunities");
  const sp = await searchParams;
  const kind = (String(sp.kind ?? "") in OPPORTUNITY_KINDS ? String(sp.kind) : "") as OpportunityKind | "";
  const waitingOnly = sp.show !== "all";
  const all = await opportunityInbox(ctx.club.id);
  const list = all.filter((o) => (!kind || o.kind === kind) && (!waitingOnly || o.waiting));
  const waiting = all.filter((o) => o.waiting).length;
  const q = (k: string, show: string) => `/dashboard/opportunities?${new URLSearchParams({ ...(k ? { kind: k } : {}), ...(show === "all" ? { show } : {}) })}`;
  return (
    <>
      <PageHead title="Opportunities" sub="Every business, club or agency that wants to deal with you, in one list: sponsors, ad campaigns, supplier prices, transfers and agents. Answer the ones waiting for you first." />
      <nav aria-label="Filter" className="mb-3 flex flex-wrap gap-2">
        <Link href={q("", waitingOnly ? "" : "all")} className={pill(!kind)} aria-current={!kind ? "page" : undefined}>Everything</Link>
        {(Object.entries(OPPORTUNITY_KINDS) as [OpportunityKind, string][]).map(([k, label]) => {
          const n = all.filter((o) => o.kind === k && o.waiting).length;
          return <Link key={k} href={q(k, waitingOnly ? "" : "all")} className={pill(kind === k)} aria-current={kind === k ? "page" : undefined}>{label}{n ? ` (${n})` : ""}</Link>;
        })}
      </nav>
      <p className="mb-4 text-sm text-black/65">{waitingOnly ? <>Showing the {waiting} waiting for your answer. <Link href={q(kind, "all")} className="underline">Show everything</Link></> : <>Showing everything. <Link href={q(kind, "")} className="underline">Only what is waiting for you</Link></>}</p>
      {!list.length ? <Empty title={waitingOnly ? "Nothing waiting for you" : "Nothing here yet"} body="Publish a sponsorship package and post your needs so sponsors and suppliers can reach you." action={<Link href="/dashboard" className="underline">Back to the overview</Link>} /> : (
        <ul className="divide-y divide-black/5 rounded-lg bg-white ring-1 ring-black/10">{list.map((o) => (
          <li key={`${o.kind}${o.id}`}><Link href={o.href} className="grid gap-1 px-4 py-3 hover:bg-black/[0.02] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <span className="min-w-0"><span className="block truncate font-medium">{o.title}</span><span className="block text-xs text-black/55">{OPPORTUNITY_KINDS[o.kind]} · {o.from} · {o.at.toISOString().slice(0, 10)}</span></span>
            <span className="flex items-center gap-2 text-sm">{o.amountMinor != null && o.currency && <span className="tabular-nums">{formatMoney(o.amountMinor, o.currency)}</span>}
              {o.waiting ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">Waiting for you</span> : <span className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] text-black/60">Answered</span>}</span>
          </Link></li>))}</ul>)}
    </>
  );
}
