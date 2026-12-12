import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Crown, Lock, MessagesSquare, Radio } from "lucide-react";
import { getUser } from "@/lib/auth";
import { myRooms } from "@/lib/lounge-data";
import { roomSlug } from "@/lib/lounge-rules";
import { scene } from "@/lib/scenes";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Fan Lounge | ${BRAND.name}` };

export default async function Lounge() {
  await connection();
  const user = await getUser();
  const rooms = await myRooms(user?.id ?? null);
  return (
    <div className="mx-auto max-w-3xl px-4 pt-4 md:px-6">
      <section className="relative isolate overflow-hidden rounded-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element -- static scene */}
        <img src={scene("fans")} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/60 to-black/10" />
        <div className="flex min-h-56 flex-col justify-end p-5 sm:p-8">
          <h1 className="font-[family-name:var(--font-display)] text-5xl font-bold leading-none">Fan Lounge</h1>
          <p className="mt-2 max-w-md text-sm text-white/75">Talk football with other fans: everyone on GSN, your clubs&apos; fans, a room for every live match, and members-only rooms.</p>
        </div>
      </section>
      <ul className="mt-5 grid grid-cols-1 gap-2">{rooms.map((r) => (
        <li key={r.key}><Link href={`/lounge/${roomSlug(r.key)}`} className="flex items-center gap-4 rounded-xl bg-[#15170f] p-4 hover:bg-[#1d2016]">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full text-black" style={{ background: r.accent ?? "#c9f53b" }}>{r.live ? <Radio className="size-5" /> : r.tier ? <Crown className="size-5" /> : <MessagesSquare className="size-5" />}</span>
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.title}</span>
            <span className="flex items-center gap-1.5 text-sm text-white/55">{r.live && <span className="size-2 rounded-full bg-red-500" />}{r.sub}</span></span>
          {r.locked ? <span className="flex items-center gap-1 text-sm text-white/55"><Lock className="size-4" aria-hidden />Members</span> : <span className="text-sm text-white/55">{r.today ? `${r.today} today` : "Quiet"}</span>}
        </Link></li>))}</ul>
      <p className="mt-6 text-sm text-white/55">Follow a club to get its fans&apos; lounge here. Match lounges open while a club is streaming. The Supporters, Premium and VIP lounges are for members of a fan plan. Be kind: messages can be reported and are reviewed by the GSN team.</p>
    </div>
  );
}
