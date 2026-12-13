/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { BadgeCheck, Play } from "lucide-react";
import { videoTitle, type LibVideo } from "@/lib/library";

export const fmtDuration = (s: number | null) => {
  if (!s) return "";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};
export const fmtViews = (n: number) => `${n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : n} view${n === 1 ? "" : "s"}`;
export const fmtDay = (d: string | Date) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export function ago(d: string | Date) {
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 864e5);
  if (days < 1) return "today";
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  if (days < 365) { const m = Math.floor(days / 30); return `${m} month${m === 1 ? "" : "s"} ago`; }
  const y = Math.floor(days / 365); return `${y} year${y === 1 ? "" : "s"} ago`;
}

export function Avatar({ name, logo, accent, size = 36 }: { name: string; logo: string | null; accent: string; size?: number }) {
  if (logo) return <img src={`/media/${logo}`} alt="" width={size} height={size} style={{ width: size, height: size }} className="shrink-0 rounded-full bg-white object-contain ring-1 ring-black/10" />;
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return <span aria-hidden style={{ width: size, height: size, background: accent, fontSize: size * 0.38 }} className="flex shrink-0 items-center justify-center rounded-full font-bold text-black/80">{ini}</span>;
}

/** 16:9 picture for a video: its poster frame when it has one, otherwise the first frame of the file itself. */
export function Thumb({ v, className = "" }: { v: Pick<LibVideo, "thumbKey" | "storageKey" | "durationSec"> & { priceMinor?: number | null }; className?: string }) {
  const paid = v.priceMinor != null; // pay-per-view: the file is locked, so never use it as a preview
  return (
    <div className={`relative aspect-video overflow-hidden rounded-xl bg-black ${className}`}>
      {v.thumbKey
        ? <img src={`/media/${v.thumbKey}`} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-105" />
        : paid ? <span aria-hidden className="block size-full bg-[#14160f]" />
        : <video src={`/media/${v.storageKey}#t=1`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden className="pointer-events-none size-full object-cover" />}
      <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/25"><span className="flex size-12 items-center justify-center rounded-full bg-white/90 text-black opacity-0 transition group-hover:opacity-100"><Play className="size-5 translate-x-0.5 fill-current" /></span></span>
      {paid && <span className="absolute left-2 top-2 rounded bg-[#c9f53b] px-1.5 py-0.5 text-xs font-semibold text-black">Pay to watch</span>}
      {v.durationSec ? <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-xs font-semibold text-white">{fmtDuration(v.durationSec)}</span> : null}
    </div>
  );
}

export function Score({ v }: { v: Pick<LibVideo, "goalsFor" | "goalsAgainst" | "clubName" | "opponent"> }) {
  return <>{v.clubName} {v.goalsFor}-{v.goalsAgainst} {v.opponent}</>;
}

export function VideoCard({ v, compact = false, hideClub = false }: { v: LibVideo; compact?: boolean; hideClub?: boolean }) {
  const meta = <>{!hideClub && <span className="block truncate">{v.clubName}</span>}<span>{fmtViews(v.views)} · {ago(v.playedOn)}</span></>;
  if (compact) return (
    <Link href={`/watch/${v.id}`} className="group flex gap-3">
      <Thumb v={v} className="w-40 shrink-0 sm:w-44" />
      <span className="min-w-0 text-sm"><span className="line-clamp-2 font-semibold leading-snug">{videoTitle(v)}</span><span className="mt-1 block text-xs text-black/55">{meta}</span><span className="mt-1 inline-block rounded bg-[#f4f5ef] px-1.5 py-0.5 text-[11px] font-semibold">{v.goalsFor}-{v.goalsAgainst}</span></span>
    </Link>
  );
  return (
    <article className="group">
      <Link href={`/watch/${v.id}`} className="block"><Thumb v={v} />
      </Link>
      <div className="mt-3 flex gap-3">
        <Link href={`/channel/${v.clubSlug}`} aria-label={v.clubName}><Avatar name={v.clubName} logo={v.clubLogo} accent={v.clubAccent} /></Link>
        <div className="min-w-0 text-sm">
          <Link href={`/watch/${v.id}`} className="line-clamp-2 text-base font-semibold leading-snug hover:underline">{videoTitle(v)}</Link>
          <div className="mt-1 text-black/55">
            {!hideClub && <Link href={`/channel/${v.clubSlug}`} className="flex items-center gap-1 hover:text-black">{v.clubName}{v.status === "confirmed" && <BadgeCheck className="size-3.5 text-black" aria-label="Result confirmed" />}</Link>}
            <span>{fmtViews(v.views)} · {ago(v.playedOn)}</span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function VideoGrid({ videos }: { videos: LibVideo[] }) {
  return <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{videos.map((v) => <VideoCard key={v.id} v={v} />)}</div>;
}
