"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";

/** How long a visitor without an account can watch each live match. */
export const PREVIEW_MINUTES = 20;
const LIMIT = PREVIEW_MINUTES * 60;

/**
 * Visitors get a free preview of each live match, counted while the page is open and visible.
 * When it runs out, the stream is removed and they are asked to create a free account to keep watching.
 * Signed-in members are never limited.
 */
export function LivePreviewGate({ matchId, signedIn, next, children }: { matchId: string; signedIn: boolean; next: string; children: React.ReactNode }) {
  const key = `gsn-live-preview:${matchId}`;
  const [used, setUsed] = useState<number | null>(null);

  useEffect(() => {
    if (signedIn) return;
    const start = Number(localStorage.getItem(key) ?? "0") || 0;
    queueMicrotask(() => setUsed(start));
    let n = start;
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      n += 5; localStorage.setItem(key, String(n)); setUsed(n);
    }, 5000);
    return () => clearInterval(t);
  }, [key, signedIn]);

  if (signedIn) return <>{children}</>;
  const left = used == null ? LIMIT : Math.max(0, LIMIT - used);
  if (left <= 0) return (
    <div data-testid="preview-over" className="flex aspect-video flex-col items-center justify-center gap-4 bg-[#06101f] p-8 text-center text-white">
      <Lock className="size-8 text-[#c9f53b]" aria-hidden />
      <p className="mk-h text-3xl md:text-4xl">Your free {PREVIEW_MINUTES} minutes are up</p>
      <p className="max-w-md text-white/70">Create a free account to keep watching this match, follow the club and join the match lounge. It takes a minute and needs no card.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="inline-flex min-h-12 items-center rounded-xl bg-[#c9f53b] px-6 font-semibold text-black hover:bg-white">Join free and keep watching</Link>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="inline-flex min-h-12 items-center rounded-xl border border-white/30 px-6 font-semibold hover:bg-white/10">Sign in</Link>
      </div>
    </div>
  );
  const mins = Math.ceil(left / 60);
  return (
    <div>
      <p data-testid="preview-left" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black px-4 py-2.5 text-sm text-white">
        <span>Free preview: <b>{mins} {mins === 1 ? "minute" : "minutes"}</b> left</span>
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-[#c9f53b] underline">Join free to watch the whole match</Link>
      </p>
      {children}
    </div>
  );
}
