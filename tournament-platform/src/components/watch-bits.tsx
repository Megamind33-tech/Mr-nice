"use client";
import { useEffect, useState } from "react";
import { Check, Link2 } from "lucide-react";

/** Counts the view once the player has started, not just on page load. */
export function ViewPing({ id }: { id: string }) {
  useEffect(() => {
    const v = document.getElementById("main-player") as HTMLVideoElement | null;
    if (!v) return;
    let sent = false;
    const go = () => { if (sent) return; sent = true; fetch(`/api/videos/${id}/view`, { method: "POST" }).catch(() => {}); };
    v.addEventListener("play", go, { once: true });
    return () => v.removeEventListener("play", go);
  }, [id]);
  return null;
}

export function ShareButton() {
  const [done, setDone] = useState(false);
  return (
    <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(location.href); setDone(true); setTimeout(() => setDone(false), 2000); } catch { prompt("Copy this link", location.href); } }}
      className="inline-flex items-center gap-2 rounded-full bg-[#f4f5ef] px-4 py-2 text-sm font-semibold hover:bg-black/10">
      {done ? <><Check className="size-4" /> Link copied</> : <><Link2 className="size-4" /> Share</>}
    </button>
  );
}

