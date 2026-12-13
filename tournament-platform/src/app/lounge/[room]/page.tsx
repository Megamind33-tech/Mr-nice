import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { ArrowLeft, Radio } from "lucide-react";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { canEnter, roomInfo, roomMessages } from "@/lib/lounge-data";
import { TIER_ROOMS } from "@/lib/lounge-rules";
import { fanTiers } from "@/lib/billing/server";
import { parseRoom, slugToKey } from "@/lib/lounge-rules";
import { deleteLounge } from "@/app/actions/lounge";
import { AutoRefresh } from "@/components/auto-refresh";
import { ReportButton } from "@/components/report-button";
import { Composer, NameForm } from "@/components/fan/lounge-forms";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Fan Lounge | ${BRAND.name}` };
const time = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export default async function Room({ params }: PageProps<"/lounge/[room]">) {
  await connection();
  const key = slugToKey((await params).room);
  const info = await roomInfo(key);
  if (!info) return <div className="mx-auto max-w-3xl px-4 py-16"><h1 className="text-2xl font-bold">This lounge is closed</h1><p className="mt-2 text-white/60">It may have been removed. <Link href="/lounge" className="underline">See all lounges</Link></p></div>;
  const user = await getUser();
  if (info.tier && !(await canEnter(key, user?.id ?? null))) {
    const t = TIER_ROOMS[info.tier];
    return <div className="mx-auto max-w-3xl px-4 py-16 md:px-6"><Link href="/lounge" className="text-sm text-white/60 underline">All lounges</Link>
      <h1 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-bold">{t.title}</h1>
      <p className="mt-3 max-w-md text-white/70">A members-only room for fans on {t.planName}{info.tier === "vip" ? "" : " or a higher plan"}. Members back the game and get a supporter badge next to their name.</p>
      <div className="mt-6 flex flex-wrap gap-3">{user ? <Link href={`/billing/checkout?plan=${t.plan}&country=ZM`} className="inline-flex h-11 items-center rounded-full bg-[#c9f53b] px-5 font-semibold text-black">Join with {t.planName}</Link>
        : <Link href={`/login?next=/lounge/tier-${info.tier}`} className="inline-flex h-11 items-center rounded-full bg-[#c9f53b] px-5 font-semibold text-black">Sign in</Link>}
        <Link href="/pricing?for=fans" className="inline-flex h-11 items-center rounded-full bg-white/10 px-5 font-semibold">Compare fan plans</Link></div>
      <p className="mt-6 text-xs text-white/45">Fan plans are for people aged 18 and over. The free lounges stay free.</p></div>;
  }
  const [messages, me] = await Promise.all([
    roomMessages(key),
    user ? (await getDb()).select({ name: S.users.displayName }).from(S.users).where(eq(S.users.id, user.id)).then((r) => r[0]) : null,
  ]);
  const tiers = await fanTiers(messages.map((m) => m.userId));
  const r = parseRoom(key)!;
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-3xl flex-col px-4 md:px-6">
      <AutoRefresh seconds={info.live ? 5 : 15} />
      <header className="sticky top-14 z-20 -mx-4 flex items-center gap-3 border-b border-white/10 bg-[#0b0c09]/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <Link href="/lounge" aria-label="All lounges" className="rounded-full p-1.5 hover:bg-white/10"><ArrowLeft className="size-5" /></Link>
        <span className="size-9 shrink-0 rounded-full" style={{ background: info.accent ?? "#c9f53b" }} aria-hidden />
        <div className="min-w-0 flex-1"><h1 className="truncate font-semibold">{info.title}</h1><p className="flex items-center gap-1.5 text-xs text-white/55">{info.live && <Radio className="size-3 text-red-500" />}{info.sub}</p></div>
        {r.kind === "live" && <Link href={`/live/${r.id}`} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-white/20">Watch</Link>}
      </header>
      <ol className="flex-1 py-4" aria-live="polite" aria-label="Messages">
        {!messages.length && <li className="py-10 text-center text-sm text-white/55">No messages yet. Start the conversation.</li>}
        {messages.map((m, i) => {
          const mine = m.userId === user?.id; const sameAsPrev = i > 0 && messages[i - 1].userId === m.userId;
          return (
            <li key={m.id} className={`group flex gap-3 ${sameAsPrev ? "mt-0.5" : "mt-4"}`}>
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${mine ? "bg-[#c9f53b] text-black" : "bg-white/15"} ${sameAsPrev ? "invisible" : ""}`} aria-hidden>{(m.name ?? "?").slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                {!sameAsPrev && <p className="text-xs"><b className={mine ? "text-[#c9f53b]" : ""}>{m.name ?? "A fan"}</b> {tiers.get(m.userId) && <span className="mr-1 rounded-full border border-[#c9f53b]/60 px-1.5 py-px text-[11px] font-semibold text-[#c9f53b]">{tiers.get(m.userId)} supporter</span>}<span className="text-white/45">{time(m.createdAt)}</span></p>}
                <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{m.body}</p>
              </div>
              <div className="flex shrink-0 items-start gap-2 text-xs text-white/50 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 motion-reduce:transition-none">
                {mine ? <form action={deleteLounge.bind(null, m.id)}><button className="hover:text-white">Delete</button></form> : user && <ReportButton type="lounge" id={m.id} className="[&_summary]:hover:text-white" />}
              </div>
            </li>);
        })}
        <li id="lounge-end" aria-hidden />
      </ol>
      <div className="sticky bottom-16 -mx-4 border-t border-white/10 bg-[#0b0c09] px-4 py-3 md:bottom-0 md:-mx-6 md:px-6">
        {!user ? <p className="text-center text-sm"><Link href={`/login?next=/lounge/${(await params).room}`} className="font-semibold underline">Sign in</Link> to join the conversation.</p>
          : !me?.name ? <NameForm /> : <Composer room={key} />}
      </div>
    </div>
  );
}
