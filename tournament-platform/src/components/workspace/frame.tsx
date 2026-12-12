"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell, Briefcase, Building2, CalendarDays, ChevronsUpDown, Clapperboard, Compass, ExternalLink, FileSignature, Globe, HandCoins, Handshake, Heart, Home, Inbox, LayoutDashboard,
  LogOut, Mail, Menu, MessageSquare, Newspaper, Radio, Receipt, Settings, Shield, ShoppingBag, Star, Ticket, Trophy, User, Users, Wallet, X,
  ClipboardCheck, ListChecks, IdCard, Layers, Shirt, Search, TrendingUp, ArrowLeftRight, ClipboardList, Store, Binoculars, Megaphone,
} from "lucide-react";

const ICONS = { whistle: Megaphone, trophy: Trophy, calendar: CalendarDays, video: Clapperboard, news: Newspaper, shop: ShoppingBag, ticket: Ticket, heart: Heart, receipt: Receipt, wallet: Wallet, handshake: Handshake, coins: HandCoins, mail: Mail, globe: Globe, radio: Radio, message: MessageSquare, external: ExternalLink, home: Home, dashboard: LayoutDashboard, compass: Compass, star: Star, offers: FileSignature, inbox: Inbox, settings: Settings, users: Users, building: Building2, briefcase: Briefcase, shield: Shield, user: User, approvals: ClipboardCheck, results: ListChecks, idcard: IdCard, layers: Layers, shirt: Shirt, search: Search, growth: TrendingUp, transfer: ArrowLeftRight, report: ClipboardList, store: Store, scout: Binoculars };
export type IconName = keyof typeof ICONS;
export type NavItem = { href: string; label: string; icon: IconName; badge?: number; exact?: boolean; newTab?: boolean };
export type NavGroup = { label?: string; items: NavItem[] };
type Space = { kind: string; name: string; href: string; sub: string };

const KIND_ICON: Record<string, IconName> = { admin: "shield", agency: "scout", brand: "briefcase", org: "shield", club: "building", player: "user", fan: "home" };

export function Frame({ logo, current, spaces, nav, email, unread, logout, children }: {
  logo: React.ReactNode; current: Space; spaces: Space[]; nav: NavGroup[]; email: string; unread: number; logout: () => Promise<void>; children: React.ReactNode;
}) {
  const path = usePathname();
  // Menus remember the page they were opened on, so moving to another page closes them.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [switchOn, setSwitchOn] = useState<string | null>(null);
  const open = openOn === path, switching = switchOn === path;
  const setOpen = (v: boolean) => setOpenOn(v ? path : null);
  const setSwitching = (f: (s: boolean) => boolean) => setSwitchOn(f(switching) ? path : null);
  useEffect(() => {
    if (!open && !switching) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpenOn(null); setSwitchOn(null); } };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, switching]);
  const active = (i: NavItem) => (i.exact ? path === i.href : path === i.href || path.startsWith(i.href + "/"));
  const CurIcon = ICONS[KIND_ICON[current.kind] ?? "home"];

  const sidebar = (
    <div className="flex h-full flex-col bg-[#0e100c] text-white">
      <div className="flex h-14 items-center justify-between px-4">
        <Link href="/" className="text-white" aria-label="Home">{logo}</Link>
        <button type="button" className="rounded p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="size-5" /></button>
      </div>
      <div className="relative px-3">
        <button type="button" onClick={() => setSwitching((s) => !s)} aria-expanded={switching} aria-haspopup="menu"
          className="flex w-full items-center gap-3 rounded-md border border-white/10 bg-white/[0.04] p-2 text-left hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-[#c9f53b]">
          <span className="flex size-8 shrink-0 items-center justify-center rounded bg-[#c9f53b] text-black"><CurIcon className="size-4" /></span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{current.name}</span><span className="block text-xs text-white/50">{current.sub}</span></span>
          <ChevronsUpDown className="size-4 text-white/40" />
        </button>
        {switching && (
          <div role="menu" className="absolute inset-x-3 top-full z-20 mt-1 max-h-80 overflow-auto rounded-md border border-white/10 bg-[#1a1d16] p-1 shadow-xl">
            <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">Switch workspace</p>
            {spaces.map((s) => { const I = ICONS[KIND_ICON[s.kind] ?? "home"]; const on = s.href === current.href && s.name === current.name; return (
              <Link key={s.kind + s.href + s.name} role="menuitem" href={s.href} className={`flex items-center gap-2.5 rounded px-2 py-2 text-sm ${on ? "bg-white/10 text-white" : "text-white/75 hover:bg-white/5 hover:text-white"}`}>
                <I className="size-4 shrink-0 text-white/50" /><span className="min-w-0 flex-1 truncate">{s.name}</span><span className="text-[11px] text-white/40">{s.sub}</span>
              </Link>); })}
            <div className="my-1 border-t border-white/10" />
            <Link role="menuitem" href="/brands/register" className="block rounded px-2 py-2 text-sm text-white/60 hover:bg-white/5 hover:text-white">+ Create a sponsor brand</Link>
            <Link role="menuitem" href="/organisers/register" className="block rounded px-2 py-2 text-sm text-white/60 hover:bg-white/5 hover:text-white">+ Create an association</Link>
          </div>
        )}
      </div>
      <nav className="mt-4 flex-1 overflow-y-auto px-3 pb-4" aria-label={`${current.sub} menu`}>
        {nav.map((g, gi) => (
          <div key={gi} className="mb-4">
            {g.label && <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/35">{g.label}</p>}
            <ul className="grid gap-0.5">{g.items.map((i) => { const I = ICONS[i.icon]; const on = active(i); return (
              <li key={i.href}><Link href={i.href} target={i.newTab ? "_blank" : undefined} aria-current={on ? "page" : undefined}
                className={`relative flex items-center gap-2.5 rounded-md px-2 py-2 text-sm ${on ? "bg-white/10 font-semibold text-white" : "text-white/65 hover:bg-white/5 hover:text-white"}`}>
                {on && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded bg-[#c9f53b]" />}
                <I className={`size-4 shrink-0 ${on ? "text-[#c9f53b]" : ""}`} /><span className="flex-1">{i.label}</span>
                {!!i.badge && <span className="rounded-full bg-[#c9f53b] px-1.5 text-[11px] font-bold leading-5 text-black">{i.badge}</span>}
              </Link></li>); })}</ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <p className="truncate px-2 text-xs text-white/50" title={email}>{email}</p>
        <form action={logout}><button className="mt-1 flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-sm text-white/65 hover:bg-white/5 hover:text-white"><LogOut className="size-4" />Sign out</button></form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f6f1] text-[#14160f]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>
      {open && <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
        <div className="absolute inset-y-0 left-0 w-[85%] max-w-72">{sidebar}</div>
      </div>}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-black/10 bg-white/90 px-4 backdrop-blur md:px-6">
          <button type="button" className="-ml-1 rounded p-1.5 hover:bg-black/5 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="size-5" /></button>
          <span className="truncate text-sm font-semibold lg:hidden">{current.name}</span>
          <span className="ml-auto" />
          <Link href="/notifications" className="relative rounded p-2 text-black/60 hover:bg-black/5 hover:text-black" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
            <Bell className="size-5" />{unread > 0 && <span className="absolute right-1 top-1 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-4 text-white">{unread > 99 ? "99+" : unread}</span>}
          </Link>
        </header>
        <main id="main" className="ws px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
