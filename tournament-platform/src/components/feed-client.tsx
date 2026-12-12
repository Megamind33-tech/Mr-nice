/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Heart, Play, Plus, Share2, Tv, Volume2, VolumeX } from "lucide-react";
import { toggleClipLike, toggleClubFollow } from "@/app/actions/clips";
import type { FeedClip } from "@/lib/feed";
import { formatTime } from "@/lib/clip-rules";
import { CastButton } from "@/components/cast-button";

const LIME = "#c9f53b";

export function Feed({ initial, signedIn }: { initial: FeedClip[]; signedIn: boolean }) {
  const [clips, setClips] = useState(initial);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [done, setDone] = useState(initial.length === 0);
  const loading = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (loading.current || done) return;
    loading.current = true;
    try {
      const r = await fetch("/api/feed", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seen: clips.map((c) => c.id) }) });
      const j = (await r.json()) as { clips: FeedClip[] };
      if (!j.clips.length) setDone(true);
      else setClips((cur) => [...cur, ...j.clips.filter((c) => !cur.some((x) => x.id === c.id))]);
    } finally { loading.current = false; }
  }, [clips, done]);

  useEffect(() => { if (active >= clips.length - 3) void loadMore(); }, [active, clips.length, loadMore]);

  const go = useCallback((d: number) => {
    const el = scroller.current; if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: (active + d) * el.clientHeight, behavior: reduce ? "auto" : "smooth" });
  }, [active]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); go(1); }
      else if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); go(-1); }
      else if (e.key === "m") setMuted((m) => !m);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  return (
    <div className="fixed inset-0 bg-black text-white">
      <div ref={scroller} className="h-[100dvh] snap-y snap-mandatory overflow-y-scroll overscroll-contain [scrollbar-width:none]">
        {clips.map((c, i) => <Slide key={c.id} clip={c} index={i} active={i === active} near={Math.abs(i - active) <= 1} muted={muted} signedIn={signedIn}
          onVisible={() => setActive(i)} onToggleMute={() => setMuted((m) => !m)} />)}
        <section className="flex h-[100dvh] snap-start flex-col items-center justify-center gap-4 px-8 text-center">
          {done ? <>
            <p className="mk-h text-4xl">You&apos;re all caught up</p>
            <p className="text-white/70">New clips arrive as clubs post match highlights.</p>
            <Link href="/videos" className="mk-h rounded-xl px-6 py-3 text-xl text-black" style={{ background: LIME }}>Watch full matches</Link>
          </> : <p className="text-white/60">Loading more clips...</p>}
        </section>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent p-4">
        <Link href="/" aria-label="Back to home" className="pointer-events-auto flex size-10 items-center justify-center rounded-full bg-black/40 backdrop-blur hover:bg-black/60"><ArrowLeft className="size-5" /></Link>
        <span className="mk-h text-xl">Clips</span>
        <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Turn sound on" : "Turn sound off"} aria-pressed={!muted} className="pointer-events-auto flex size-10 items-center justify-center rounded-full bg-black/40 backdrop-blur hover:bg-black/60">
          {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
        </button>
      </div>
    </div>
  );
}

function Slide({ clip, index, active, near, muted, signedIn, onVisible, onToggleMute }: {
  clip: FeedClip; index: number; active: boolean; near: boolean; muted: boolean; signedIn: boolean; onVisible: () => void; onToggleMute: () => void;
}) {
  const box = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const castTarget = useCallback(() => video.current, []);
  const [paused, setPaused] = useState(false);
  const [liked, setLiked] = useState(clip.liked);
  const [likes, setLikes] = useState(clip.likes);
  const [following, setFollowing] = useState(clip.followsClub);
  const [burst, setBurst] = useState(0);
  const [copied, setCopied] = useState(false);
  const watched = useRef({ ms: 0, since: 0, completed: false, sent: false });
  const lastTap = useRef(0);
  const router = useRouter();
  const toSignup = () => router.push(`/signup?next=${encodeURIComponent(`/feed?c=${clip.id}`)}`);

  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) onVisible(); }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [onVisible]);

  const report = useCallback(() => {
    const w = watched.current;
    if (w.since) { w.ms += performance.now() - w.since; w.since = 0; }
    if (w.sent || w.ms < 1000) return;
    w.sent = true;
    navigator.sendBeacon?.(`/api/clips/${clip.id}/view`, new Blob([JSON.stringify({ ms: Math.round(w.ms), completed: w.completed })], { type: "application/json" }));
  }, [clip.id]);

  useEffect(() => {
    const v = video.current; if (!v) return;
    if (active) {
      if (v.currentTime < clip.startSec || v.currentTime >= clip.endSec) v.currentTime = clip.startSec;
      v.play().then(() => { setPaused(false); watched.current.since = performance.now(); }).catch(() => setPaused(true));
    } else { v.pause(); report(); }
  }, [active, clip.startSec, clip.endSec, report]);

  useEffect(() => () => report(), [report]);
  useEffect(() => { const h = () => report(); window.addEventListener("pagehide", h); return () => window.removeEventListener("pagehide", h); }, [report]);
  useEffect(() => { if (video.current) video.current.muted = muted; }, [muted]);

  const onTime = () => {
    const v = video.current; if (!v) return;
    if (v.currentTime >= clip.endSec) { watched.current.completed = true; v.currentTime = clip.startSec; }
  };

  async function like(force?: boolean) {
    if (!signedIn) { toSignup(); return; }
    if (force && liked) { setBurst((b) => b + 1); return; }
    setLiked(!liked); setLikes((n) => n + (liked ? -1 : 1)); if (!liked) setBurst((b) => b + 1);
    const r = await toggleClipLike(clip.id);
    if (r) { setLiked(r.liked); setLikes(r.likes); }
  }
  async function follow() {
    if (!signedIn) { toSignup(); return; }
    setFollowing(!following);
    const r = await toggleClubFollow(clip.clubId);
    if (r !== null) setFollowing(r);
  }
  async function share() {
    const url = `${window.location.origin}/feed?c=${clip.id}`;
    try {
      if (navigator.share) await navigator.share({ title: clip.caption, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    } catch { /* cancelled */ }
  }
  function tap() {
    const now = Date.now();
    if (now - lastTap.current < 300) { void like(true); lastTap.current = 0; return; }
    lastTap.current = now;
    setTimeout(() => {
      if (lastTap.current !== now) return;
      const v = video.current; if (!v) return;
      if (v.paused) { void v.play(); setPaused(false); watched.current.since = performance.now(); }
      else { v.pause(); setPaused(true); if (watched.current.since) { watched.current.ms += performance.now() - watched.current.since; watched.current.since = 0; } }
    }, 300);
  }

  return (
    <section ref={box} className="relative h-[100dvh] snap-start snap-always overflow-hidden" aria-roledescription="clip" aria-label={`Clip ${index + 1}: ${clip.caption}`}>
      <video ref={video} playsInline loop={false} muted={muted} preload={near ? "auto" : "none"} onTimeUpdate={onTime}
        poster={clip.poster ? `/media/${clip.poster}` : undefined} src={near ? `/media/${clip.storageKey}#t=${clip.startSec},${clip.endSec}` : undefined}
        className="absolute inset-0 size-full object-contain" onClick={tap} />
      {paused && active && <button type="button" onClick={tap} aria-label="Play" className="absolute inset-0 m-auto flex size-20 items-center justify-center rounded-full bg-black/50"><Play className="size-9 translate-x-0.5 fill-current" /></button>}
      {burst > 0 && <Heart key={burst} aria-hidden className="pointer-events-none absolute inset-0 m-auto size-28 animate-[ping_0.6s_ease-out_1] fill-current motion-reduce:hidden" style={{ color: LIME }} />}

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-4 pb-6 pt-24 pr-20">
        <Link href={`/channel/${clip.clubSlug}`} className="flex items-center gap-2 font-semibold hover:underline">
          {clip.clubLogo ? <img src={`/media/${clip.clubLogo}`} alt="" className="size-8 rounded-full object-cover" /> : <span className="size-8 rounded-full" style={{ background: clip.clubAccent }} />}
          {clip.clubName}
        </Link>
        <p className="mt-2 text-[15px] leading-snug">{clip.caption}</p>
        {clip.players.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{clip.players.map((p) => (
          <Link key={p.id} href={`/players/${p.id}`} className="rounded-full bg-white/15 px-3 py-1 text-sm backdrop-blur hover:bg-white/25">@{p.name}</Link>))}</div>}
        <Link href={`/watch/${clip.videoId}?t=${clip.startSec}`} className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-sm text-white/80 hover:text-white"><Tv className="size-4" />Full match from {formatTime(clip.startSec)}</Link>
      </div>

      <div className="absolute bottom-24 right-3 flex flex-col items-center gap-5">
        <RailButton label={liked ? "Unlike" : "Like"} pressed={liked} onClick={() => like()} count={likes}><Heart className="size-7" style={liked ? { fill: LIME, color: LIME } : undefined} /></RailButton>
        <RailButton label={following ? `Following ${clip.clubName}` : `Follow ${clip.clubName}`} pressed={following} onClick={follow}>{following ? <Check className="size-7" /> : <Plus className="size-7" />}</RailButton>
        <RailButton label="Share" onClick={share} count={copied ? "Copied" : undefined}><Share2 className="size-7" /></RailButton>
        <RailButton label={muted ? "Turn sound on" : "Turn sound off"} onClick={onToggleMute}>{muted ? <VolumeX className="size-7" /> : <Volume2 className="size-7" />}</RailButton>
        <CastButton target={castTarget} className="size-12 justify-center rounded-full bg-black/40 text-xs font-semibold drop-shadow backdrop-blur hover:bg-black/60 [&>span]:sr-only" />
      </div>
    </section>
  );
}

function RailButton({ label, pressed, onClick, count, children }: { label: string; pressed?: boolean; onClick: () => void; count?: number | string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={pressed} className="flex flex-col items-center gap-1 text-xs font-semibold drop-shadow">
      <span className="flex size-12 items-center justify-center rounded-full bg-black/40 backdrop-blur transition hover:bg-black/60 focus-visible:ring-2 focus-visible:ring-[#c9f53b]">{children}</span>
      {count !== undefined && <span>{typeof count === "number" ? Intl.NumberFormat("en", { notation: "compact" }).format(count) : count}</span>}
    </button>
  );
}
