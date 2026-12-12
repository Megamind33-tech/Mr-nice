import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Activity, Building2, Radio, ShieldAlert, Trophy, UserPlus, Users } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { adminQueue, moneyByCurrency, newestAccounts, platformFigures, signupWeeks } from "@/lib/admin-desk";
import { money } from "@/lib/site-data";
import { scene } from "@/lib/scenes";
import { ORG_KINDS } from "@/lib/org-data";
import { setPlan } from "@/app/actions/domain";
import { SceneHero } from "@/components/gsn/scene-hero";
import { FigureTiles } from "@/components/gsn/figure-tiles";
import { HeroLink } from "@/components/gsn/identity-hero";
import { Crest } from "@/components/scoreboard";
import { Bars, btnLime, Panel } from "@/components/workspace/ui";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
const wk = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function AdminOverview() {
  await connection();
  if (!(await requireAdmin())) return null; // the layout shows "Not available"
  const [f, q, weeks, cash, fresh] = await Promise.all([platformFigures(), adminQueue(), signupWeeks(), moneyByCurrency(), newestAccounts()]);
  const queue: [string, number, string, string][] = [
    ["Open reports", q.reports, "/admin/reports", "Content and clubs flagged by users"],
    ["Agencies to verify", q.agencies, "/admin/agencies", "Check the licence before they can represent players"],
    ["Paused print shops", q.printers, "/admin/printers", "Not taking kit orders"],
  ];
  const waiting = queue.filter(([, n]) => n > 0);
  return (
    <>
      <SceneHero src={scene("match")} aside={<><HeroLink href="/admin/reports">Reports</HeroLink><HeroLink href="/admin/billing" solid>Billing</HeroLink></>}>
        <p className="text-sm text-white/70">Platform overview</p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold leading-none sm:text-6xl">GSN admin</h1>
        <p className="mt-2 text-sm text-white/75">{waiting.length ? `${waiting.reduce((a, [, n]) => a + n, 0)} item${waiting.reduce((a, [, n]) => a + n, 0) === 1 ? "" : "s"} waiting on you.` : "Nothing is waiting on you."}</p>
      </SceneHero>
      <FigureTiles items={[
        { label: "Accounts", value: f.users, icon: Users, note: `+${f.users7} in the last 7 days` },
        { label: "Clubs", value: f.clubs, icon: Building2, note: f.suspended ? `${f.suspended} suspended` : "None suspended" },
        { label: "Players", value: f.players, icon: UserPlus, note: `${f.orgs} associations, ${f.brands} sponsors, ${f.agencies} agencies` },
        { label: "Live now", value: f.live, icon: Radio, note: `${f.officialGames} official games played` },
      ]} />

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 grid-cols-1 gap-6">
          <Panel title="New accounts per week">
            <Bars label="New accounts per week" data={weeks.map((w) => ({ label: wk(w.week), value: w.n, title: `Week of ${wk(w.week)}` }))} />
          </Panel>
          <Panel title="Newest clubs" pad={false}>
            {fresh.clubs.length ? <ul className="divide-y divide-black/5">{fresh.clubs.map((c) => (
              <li key={c.id}><Link href={`/clubs/${c.slug}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-black/[0.02]">
                <Crest side={{ name: c.name, accent: c.accent, logoKey: c.logoKey }} size={32} />
                <span className="min-w-0 flex-1 truncate font-semibold">{c.name}</span>
                {c.suspended && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">Suspended</span>}
                <span className="text-xs text-black/50">{day(c.createdAt)}</span></Link></li>))}</ul>
              : <p className="px-4 py-6 text-center text-sm text-black/55">No clubs yet.</p>}
          </Panel>
          <Panel title="Newest associations" pad={false}>
            {fresh.orgs.length ? <ul className="divide-y divide-black/5">{fresh.orgs.map((o) => (
              <li key={o.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><Trophy className="size-4 shrink-0 text-black/40" />
                <span className="min-w-0 flex-1 truncate font-semibold">{o.name}</span><span className="text-xs text-black/55">{ORG_KINDS[o.kind as keyof typeof ORG_KINDS] ?? o.kind}</span>
                <span className="text-xs text-black/50">{day(o.createdAt)}</span></li>))}</ul>
              : <p className="px-4 py-6 text-center text-sm text-black/55">No associations yet.</p>}
          </Panel>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-6">
          <Panel title="Needs you" pad={false}>
            <ul className="divide-y divide-black/5">{queue.map(([label, n, href, note]) => (
              <li key={label}><Link href={href} className="flex items-center gap-3 px-4 py-3 hover:bg-black/[0.02]">
                <ShieldAlert className={`size-5 shrink-0 ${n ? "text-red-600" : "text-black/25"}`} />
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-black/55">{note}</span></span>
                <span className={`font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums ${n ? "" : "text-black/30"}`}>{n}</span></Link></li>))}</ul>
            {q.latest.length > 0 && <div className="border-t border-black/10 px-4 py-3"><p className="text-xs font-semibold text-black/55">Latest reports</p>
              <ul className="mt-1.5 grid gap-1 text-sm">{q.latest.map((r) => <li key={r.id} className="flex justify-between gap-2"><span className="truncate">{r.targetType}: {r.reason}</span><span className="shrink-0 text-xs text-black/50">{day(r.createdAt)}</span></li>)}</ul></div>}
          </Panel>
          <Panel title="Money that moved">
            <p className="text-xs text-black/55">Per currency, never added across currencies. Payments are not connected yet, so these come from paid orders and recorded plan payments.</p>
            <dl className="mt-3 grid gap-3 text-sm">
              <div><dt className="text-black/60">Paid club orders</dt><dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums">{cash.orders.length ? cash.orders.map((o) => <span key={o.currency} className="block">{money(o.cents, o.currency)} <span className="font-sans text-xs font-normal text-black/50">from {o.n}</span></span>) : "None yet"}</dd></div>
              <div><dt className="text-black/60">Plan payments</dt><dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums">{cash.plans.length ? cash.plans.map((o) => <span key={o.currency} className="block">{money(o.cents, o.currency)} <span className="font-sans text-xs font-normal text-black/50">from {o.n}</span></span>) : "None yet"}</dd></div>
            </dl>
          </Panel>
          <Panel title="Club plans">
            <p className="text-sm text-black/60">Payments are not connected, so Premium is granted by hand. Enter the club&apos;s web address slug.</p>
            <form className="mt-3 flex flex-wrap gap-2" action={async (fd: FormData) => { "use server"; await setPlan(String(fd.get("slug") ?? ""), fd.get("plan") === "free" ? "free" : "premium"); }}>
              <label className="sr-only" htmlFor="plan-slug">Club slug</label>
              <input id="plan-slug" name="slug" required placeholder="club-slug" className="h-10 min-w-0 flex-1 rounded-md border border-black/20 bg-white px-3 text-sm" />
              <label className="sr-only" htmlFor="plan-plan">Plan</label>
              <select id="plan-plan" name="plan" className="h-10 rounded-md border border-black/20 bg-white px-2 text-sm"><option value="premium">Premium</option><option value="free">Free</option></select>
              <button className={btnLime}>Set plan</button>
            </form>
          </Panel>
          <p className="flex items-center gap-2 text-xs text-black/50"><Activity className="size-4" />Every figure here is a count of real records. Nothing is estimated.</p>
        </div>
      </div>
    </>
  );
}
