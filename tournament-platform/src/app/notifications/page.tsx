import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { Bell, Clapperboard, MessageCircle, Newspaper } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { markAllRead, openNotification, setEmailNotifications } from "@/app/actions/notifications";
import { ago } from "@/components/video-bits";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Notifications | ${BRAND.name}` };

export default function Page() {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="mk-h text-5xl">Notifications</h1>
        <Suspense fallback={<p className="mt-8 text-black/60">Loading...</p>}><List /></Suspense>
      </main>
    </div>
  );
}

const ICON = { video: Clapperboard, post: Newspaper, comment: MessageCircle, reply: MessageCircle } as const;

async function List() {
  const user = await getUser();
  if (!user) redirect("/login");
  const db = await getDb();
  const [rows, [me]] = await Promise.all([
    db.select().from(schema.notifications).where(eq(schema.notifications.userId, user.id)).orderBy(desc(schema.notifications.createdAt)).limit(60),
    db.select({ on: schema.users.notifyEmails }).from(schema.users).where(eq(schema.users.id, user.id)),
  ]);
  const unread = rows.filter((r) => !r.readAt).length;
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
        <form action={setEmailNotifications.bind(null, !me?.on)}><button className="rounded-full bg-[#f4f5ef] px-4 py-2 font-semibold hover:bg-black/10" aria-pressed={!!me?.on}>Emails about clubs I follow: {me?.on ? "On (turn off)" : "Off (turn on)"}</button></form>
        {unread > 0 && <form action={markAllRead}><button className="underline">Mark all as read</button></form>}
        <Link href="/subscriptions" className="underline">Channels I follow</Link>
      </div>
      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-black/25 p-12 text-center"><Bell className="mx-auto size-9 text-black/35" /><p className="mk-h mt-3 text-2xl">Nothing yet</p><p className="mt-1 text-black/60">When a club you follow posts, or someone replies to you, it shows up here.</p></div>
      ) : (
        <ul className="mt-6 divide-y divide-black/10 overflow-hidden rounded-2xl border border-black/10">
          {rows.map((n) => { const I = ICON[n.kind as keyof typeof ICON] ?? Bell; return (
            <li key={n.id}><form action={openNotification.bind(null, n.id)}><button className={`flex w-full gap-4 p-4 text-left hover:bg-[#f4f5ef] ${n.readAt ? "" : "bg-[#c9f53b]/20"}`}>
              <I className="mt-1 size-5 shrink-0" /><span className="min-w-0 flex-1"><span className={`block ${n.readAt ? "" : "font-semibold"}`}>{n.title}</span>{n.body && <span className="block truncate text-sm text-black/60">{n.body}</span>}<span className="text-xs text-black/45">{ago(n.createdAt)}</span></span>
              {!n.readAt && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-black" aria-label="Unread" />}
            </button></form></li>); })}
        </ul>
      )}
    </>
  );
}
