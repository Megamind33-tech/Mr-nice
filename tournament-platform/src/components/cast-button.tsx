"use client";
import { useEffect, useState } from "react";
import { Cast } from "lucide-react";

type Remote = { state: "connecting" | "connected" | "disconnected"; prompt(): Promise<void>; watchAvailability(cb: (a: boolean) => void): Promise<number>; cancelWatchAvailability(id?: number): Promise<void>; addEventListener(t: string, f: () => void): void; removeEventListener(t: string, f: () => void): void };
const remoteOf = (v: HTMLVideoElement | null) => (v as (HTMLVideoElement & { remote?: Remote }) | null)?.remote;

/**
 * Send the video to a TV: Chromecast in Chrome and Android, AirPlay in Safari. Uses the browser's Remote Playback
 * API, so nothing is installed. Hidden where the browser cannot cast. Live streams embedded from YouTube or
 * Facebook cast from their own player button instead.
 */
export function CastButton({ target, className = "" }: { target: () => HTMLVideoElement | null; className?: string }) {
  const [can, setCan] = useState(false);
  const [state, setState] = useState<Remote["state"]>("disconnected");
  const [note, setNote] = useState("");
  useEffect(() => {
    const r = remoteOf(target());
    if (!r) return;
    let id: number | undefined;
    const sync = () => setState(r.state);
    r.watchAvailability((a) => setCan(a)).then((x) => { id = x; }).catch(() => setCan(true)); // some browsers only find screens on prompt
    r.addEventListener("connect", sync); r.addEventListener("connecting", sync); r.addEventListener("disconnect", sync);
    return () => { r.removeEventListener("connect", sync); r.removeEventListener("connecting", sync); r.removeEventListener("disconnect", sync); r.cancelWatchAvailability(id).catch(() => {}); };
  }, [target]);
  if (!can) return null;
  const label = state === "connected" ? "Casting to a TV. Change or stop" : state === "connecting" ? "Connecting to TV" : "Cast to TV";
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" aria-label={label} title={label}
        onClick={async () => { setNote(""); try { await remoteOf(target())?.prompt(); } catch (e) { const n = (e as Error).name; if (n !== "AbortError") setNote(n === "NotFoundError" ? "No TV found on this network." : "Casting is not available for this video."); } }}
        className={`inline-flex items-center gap-1.5 ${state === "connected" ? "text-[#c9f53b]" : ""} ${className}`}>
        <Cast className="size-5" /><span className="sr-only sm:not-sr-only sm:text-sm">{state === "connected" ? "On TV" : "Cast"}</span>
      </button>
      {note && <span role="status" className="text-xs opacity-75">{note}</span>}
    </span>
  );
}
