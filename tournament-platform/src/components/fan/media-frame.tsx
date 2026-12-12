"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, Clapperboard, Compass, Heart, Home, LogOut, MessagesSquare, Radio, Receipt, Star, Store, Ticket, User, X } from "lucide-react";

type Space = { kind: string; name: string; href: string; sub: string };
const MAIN = [
  { href: "/me", label: "Home", icon: Home, exact: true },
  { href: "/feed", label: "Clips", icon: Clapperboard },
  { href: "/live", label: "Live", icon: Radio },
  { href: "/lounge", label: "Lounge", icon: MessagesSquare },
];
const LIBRARY = [
  { href: "/subscriptions", label: "From my clubs", icon: Compass },
  { href: "/me/following", label: "Following", icon: Star },
  { href: "/me/liked", label: "Liked clips", icon: Heart },
  { href: "/me/orders", label: "Tickets and orders", icon: Ticket },
  { href: "/me/listings", label: "My listings", icon: Store },
  { href: "/billing", label: "Plans and billing", icon: Receipt },
];

/**
 * The fan side as a media app (video first, like YouTube and TikTok) rather than a dashboard: dark chrome, pill
 * navigation on desktop, tabs along the bottom on phones, library and account in a "You" drawer.
 * Club, player, sponsor and association workspaces keep the desk frame.
 */
export function MediaFrame({ logo, email, unread, spaces, logout, children }: {
  logo: React.ReactNode; email: string; unread: number; spaces: Space[]; logout: () => Promise<void>; children: React.ReactNode;
}) {
  const path = usePathname();
  const [youOn, setYouOn] = useState<string | null>(null);
  const you = youOn === path;
  useEffect(() => {
    if (!you) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setYouOn(null); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [you]);
  const on = (href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(href + "/"));
  const others = spaces.filter((s) => s.kind !== "fan");
  // Media pages (home, lounge) are dark edge to edge; library pages (orders, billing...) keep the light reading surface.
  const media = path === "/me" || path === "/lounge" || path.startsWith("/lounge/");
  return (
    <div className={`min-h-screen ${media ? "bg-[#0b0c09] text-white" : "bg-[#f5f6f1] text-[#14160f]"}`}>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/10 bg-[#0b0c09]/95 px-4 text-white backdrop-blur">
        <Link href="/me" aria-label="Home">{logo}</Link>
        <nav aria-label="Main" className="ml-6 hidden gap-1 md:flex">{MAIN.map((m) => (
          <Link key={m.href} href={m.href} aria-current={on(m.href, m.exact) ? "page" : undefined}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${on(m.href, m.exact) ? "bg-white text-black" : "text-white/70 hover:bg-white/10 hover:text-white"}`}>{m.label}</Link>))}</nav>
        <span className="ml-auto" />
        <Link href="/notifications" className="relative rounded-full p-2 text-white/75 hover:bg-white/10 hover:text-white" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
          <Bell className="size-5" />{unread > 0 && <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-4">{unread > 99 ? "99+" : unread}</span>}
        </Link>
        <button type="button" onClick={() => setYouOn(you ? null : path)} aria-expanded={you} aria-haspopup="dialog" aria-label="You: library and account"
          className="flex size-9 items-center justify-center rounded-full bg-[#c9f53b] text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          <User className="size-5" />
        </button>
      </header>

      {you && <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="You">
        <div className="absolute inset-0 bg-black/60" onClick={() => setYouOn(null)} />
        <div className="absolute inset-y-0 right-0 flex w-[85%] max-w-80 flex-col overflow-y-auto bg-[#15170f] p-4 text-white">
          <div className="flex items-center justify-between gap-2"><p className="truncate text-sm text-white/60" title={email}>{email}</p>
            <button type="button" onClick={() => setYouOn(null)} className="rounded p-1.5 text-white/60 hover:bg-white/10" aria-label="Close"><X className="size-5" /></button></div>
          <p className="mt-5 text-xs font-semibold text-white/45">Library</p>
          <ul className="mt-1 grid">{LIBRARY.map((l) => <li key={l.href}><Link href={l.href} className="flex items-center gap-3 rounded-md px-2 py-2.5 text-sm text-white/80 hover:bg-white/10 hover:text-white"><l.icon className="size-4" />{l.label}</Link></li>)}</ul>
          {others.length > 0 && <><p className="mt-5 text-xs font-semibold text-white/45">Your workspaces</p>
            <ul className="mt-1 grid">{others.map((s) => <li key={s.kind + s.href + s.name}><Link href={s.href} className="flex items-center justify-between gap-3 rounded-md px-2 py-2.5 text-sm text-white/80 hover:bg-white/10 hover:text-white"><span className="truncate">{s.name}</span><span className="shrink-0 text-xs text-white/45">{s.sub}</span></Link></li>)}</ul></>}
          <form action={logout} className="mt-auto pt-4"><button className="flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-sm text-white/70 hover:bg-white/10 hover:text-white"><LogOut className="size-4" />Sign out</button></form>
        </div>
      </div>}

      <main id="main" className={media ? "pb-20 md:pb-10" : "ws px-4 pb-24 pt-6 md:px-8 md:pb-10 md:pt-8"}>{children}</main>

      <nav aria-label="Main tabs" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-white/10 bg-[#0b0c09]/95 text-white pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">{MAIN.map((m) => (
        <Link key={m.href} href={m.href} aria-current={on(m.href, m.exact) ? "page" : undefined}
          className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${on(m.href, m.exact) ? "text-[#c9f53b]" : "text-white/60"}`}><m.icon className="size-5" />{m.label}</Link>))}</nav>
    </div>
  );
}
