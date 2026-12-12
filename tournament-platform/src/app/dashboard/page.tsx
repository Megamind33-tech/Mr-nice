import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { AlertTriangle, ChevronRight, Eye, Film, Heart, Users } from "lucide-react";
import { getUser } from "@/lib/auth";
import { clubForUser, studioCounts } from "@/lib/club-studio";
import { getClubMatches, getClubNames } from "@/lib/data";
import { getOrders, money } from "@/lib/site-data";
import { compact } from "@/lib/sponsor";
import { btnGhost, btnLime, Empty, PageHead, Panel, Stat } from "@/components/workspace/ui";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Club studio | ${BRAND.name}` };

export default async function StudioOverview() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const { club } = ctx;
  const [c, matches, orders] = await Promise.all([studioCounts(club.id), getClubMatches(club.id, 6), getOrders(club.id, 6)]);
  const names = await getClubNames([...new Set(matches.flatMap((m) => [m.clubId, m.opponentClubId]).filter(Boolean) as string[])]);
  const todo = [
    c.awaiting && { n: c.awaiting, text: `result${c.awaiting > 1 ? "s" : ""} posted by opponents to confirm`, href: "/dashboard/results" },
    c.disputed && { n: c.disputed, text: `disputed result${c.disputed > 1 ? "s" : ""} to settle`, href: "/dashboard/results" },
    c.orders && { n: c.orders, text: `order${c.orders > 1 ? "s" : ""} waiting for payment or delivery`, href: "/dashboard/site/orders" },
    c.offers && { n: c.offers, text: `sponsorship offer${c.offers > 1 ? "s" : ""} to answer`, href: "/offers" },
    c.enquiries && { n: c.enquiries, text: `transfer enquir${c.enquiries > 1 ? "ies" : "y"} this month`, href: "/dashboard/enquiries" },
    c.needConsent && { n: c.needConsent, text: `under-18 player${c.needConsent > 1 ? "s" : ""} hidden until a guardian consents`, href: "/dashboard/squad" },
  ].filter(Boolean) as { n: number; text: string; href: string }[];
  return (
    <>
      <PageHead title={club.name} sub={<>Club studio · your website is at <Link href={`/clubs/${club.slug}`} className="underline">/clubs/{club.slug}</Link></>}
        actions={<><Link href="/dashboard/squad" className={btnGhost}>Add a player</Link><Link href="/dashboard/results#post" className={btnLime}>Post a result</Link></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Followers" value={compact(c.followers)} icon={Heart} hint="Fans following the club" />
        <Stat label="Match video views" value={compact(c.videoViews)} icon={Eye} />
        <Stat label="Clip views" value={compact(c.clipViews)} icon={Film} hint="In the feed" />
        <Stat label="Squad" value={c.squad} icon={Users} hint={c.upcomingTickets ? `${c.upcomingTickets} ticketed event${c.upcomingTickets > 1 ? "s" : ""} coming up` : "players registered"} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="grid min-w-0 content-start gap-6">
          <Panel title="Needs your attention" pad={false}>
            {todo.length ? <ul className="divide-y divide-black/5">{todo.map((t) => (
              <li key={t.text}><Link href={t.href} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-black/[0.02]">
                <span className="flex size-7 items-center justify-center rounded-full bg-amber-100 text-xs font-bold tabular-nums text-amber-900">{t.n}</span>
                <span className="flex-1">{t.text}</span><ChevronRight className="size-4 text-black/30" /></Link></li>))}</ul>
              : <p className="px-4 py-6 text-center text-sm text-black/55">All caught up.</p>}
          </Panel>
          <Panel title="Latest results" pad={false} action={<Link href="/dashboard/results" className="text-sm text-black/60 hover:text-black hover:underline">All results</Link>}>
            {matches.length ? <ul className="divide-y divide-black/5">{matches.map((m) => {
              const mine = m.clubId === club.id;
              const opp = mine ? (m.opponentClubId ? names.get(m.opponentClubId)?.name : null) ?? m.opponentName : names.get(m.clubId)?.name;
              const [a, b] = mine ? [m.goalsFor, m.goalsAgainst] : [m.goalsAgainst, m.goalsFor];
              const res = a > b ? ["W", "bg-emerald-600"] : a < b ? ["L", "bg-red-600"] : ["D", "bg-black/40"];
              return (
                <li key={m.id}><Link href={`/matches/${m.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-black/[0.02]">
                  <span className={`flex size-6 items-center justify-center rounded text-[11px] font-bold text-white ${res[1]}`}>{res[0]}</span>
                  <span className="w-12 font-semibold tabular-nums">{a}-{b}</span><span className="min-w-0 flex-1 truncate">vs {opp}</span>
                  <span className="text-xs text-black/50">{m.playedOn}</span>
                  {m.status !== "confirmed" && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${m.status === "disputed" ? "bg-red-100 text-red-800" : "bg-black/5 text-black/60"}`}>{m.status === "disputed" ? "Disputed" : "Unverified"}</span>}
                </Link></li>);
            })}</ul> : <div className="p-4"><Empty title="No results yet" body="Post your first match. Results with video earn a verified badge and build player rankings." action={<Link href="/dashboard/results#post" className={btnLime}>Post a result</Link>} /></div>}
          </Panel>
        </div>
        <div className="grid min-w-0 content-start gap-6">
          <Panel title="Recent orders" pad={false} action={<Link href="/dashboard/site/orders" className="text-sm text-black/60 hover:text-black hover:underline">All orders</Link>}>
            {orders.length ? <ul className="divide-y divide-black/5">{orders.map((o) => (
              <li key={o.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{o.itemName}{o.quantity > 1 ? ` × ${o.quantity}` : ""}</span><span className="block truncate text-xs text-black/55">{o.buyerName} · {o.kind}</span></span>
                <span className="tabular-nums">{money(o.amountCents, o.currency)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${o.status === "requested" ? "bg-amber-100 text-amber-900" : o.status === "cancelled" ? "bg-black/5 text-black/55" : "bg-emerald-100 text-emerald-900"}`}>{o.status === "requested" ? "New" : o.status[0].toUpperCase() + o.status.slice(1)}</span>
              </li>))}</ul> : <p className="px-4 py-6 text-center text-sm text-black/55">No orders yet. Add products or tickets to start selling.</p>}
          </Panel>
          <Panel title="Grow the club">
            <ul className="grid gap-2 text-sm">
              {[["/dashboard/videos", "Upload match video and cut clips for the feed"], ["/dashboard/site/shop", "Sell shirts and merchandise"], ["/dashboard/site/tickets", "Sell tickets for your next match"], ["/dashboard/squad", "Invite players to run their own channels"], ["/dashboard/staff", "Add staff to help run the club"]].map(([h, t]) => (
                <li key={h}><Link href={h} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-black/[0.03]">{t}<ChevronRight className="size-4 text-black/30" /></Link></li>))}
            </ul>
            {c.needConsent > 0 && <p className="mt-3 flex gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900"><AlertTriangle className="size-4 shrink-0" />Under-18 players stay hidden from the public until a guardian consents.</p>}
          </Panel>
        </div>
      </div>
    </>
  );
}
