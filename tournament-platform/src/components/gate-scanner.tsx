"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Camera, CameraOff, CircleCheck, CircleX } from "lucide-react";
import { checkTicket, type GateAnswer } from "@/app/actions/tickets";

const WHY: Record<string, string> = {
  unknown: "Not a ticket. Check the code and try again.", other_club: "This ticket is for someone else's event.", void: "Cancelled ticket. Do not let it in.",
  used: "Already used.", ended: "This ticket's event is over.", bad_code: "That is not a ticket code. Codes look like TKT-ABCD-EFGH-JKMN.",
  signed_out: "You were signed out. Sign in again.", not_staff: "Your account cannot check tickets here.", slow_down: "Too many checks at once. Wait a moment.",
};
const time = (d?: Date | string | null) => d ? new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";

type Detector = { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** Scan with the phone camera where the browser can read QR codes, or type the code. Every check is decided on the server. */
export function GateScanner({ scope }: { scope?: string }) {
  const [answer, setAnswer] = useState<GateAnswer | null>(null);
  const [pending, start] = useTransition();
  const [camera, setCamera] = useState<"off" | "on" | "unsupported" | "denied">("off");
  const video = useRef<HTMLVideoElement>(null);
  const last = useRef({ code: "", at: 0 });

  const check = (raw: string) => {
    const now = Date.now();
    if (raw === last.current.code && now - last.current.at < 4000) return; // the camera sees the same QR many times a second
    last.current = { code: raw, at: now };
    start(async () => { const a = await checkTicket(raw, scope); setAnswer(a); navigator.vibrate?.(a.ok ? 80 : [80, 60, 80]); });
  };

  useEffect(() => {
    if (camera !== "on") return;
    let stream: MediaStream | null = null, timer = 0, stop = false;
    const Ctor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (!Ctor) { setCamera("unsupported"); return; }
    const detector = new Ctor({ formats: ["qr_code"] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(async (s) => {
      if (stop) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s; if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
      const tick = async () => {
        if (stop || !video.current) return;
        try { const found = await detector.detect(video.current); if (found[0]?.rawValue) check(found[0].rawValue); } catch {}
        timer = window.setTimeout(tick, 250);
      };
      tick();
    }).catch(() => setCamera("denied"));
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera]);

  return (
    <div className="grid gap-4">
      <div role="status" aria-live="assertive" className={`flex min-h-28 items-center gap-4 rounded-xl p-5 ${!answer ? "border border-dashed border-black/20 bg-white" : answer.ok ? "bg-emerald-600 text-white" : "bg-red-600 text-white"}`}>
        {!answer ? <p className="text-black/60">{pending ? "Checking..." : "Scan or type a ticket code."}</p> : <>
          {answer.ok ? <CircleCheck className="size-10 shrink-0" /> : <CircleX className="size-10 shrink-0" />}
          <div className="min-w-0">
            <p className="text-2xl font-bold">{answer.ok ? "Let in" : "Stop"}</p>
            <p className="font-medium">{answer.ok ? [answer.holder, answer.seat].filter(Boolean).join(", ") : `${WHY[answer.reason] ?? "Not valid."}${answer.reason === "used" && "usedAt" in answer && answer.usedAt ? ` Let in at ${time(answer.usedAt)}.` : ""}`}</p>
            {"event" in answer && answer.event && <p className="truncate text-sm opacity-85">{answer.event}</p>}
          </div></>}
      </div>

      <div className="overflow-hidden rounded-xl bg-black">
        {camera === "on" ? <video ref={video} muted playsInline className="aspect-square w-full object-cover" aria-label="Camera view" />
          : <p className="p-5 text-sm text-white/70">{camera === "unsupported" ? "This browser cannot read QR codes with the camera. Type the code below; Chrome on Android can scan." : camera === "denied" ? "The camera is blocked. Allow it in the browser settings, or type the code below." : "Point the camera at the QR code on the fan's ticket."}</p>}
        <button type="button" onClick={() => setCamera(camera === "on" ? "off" : "on")} className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#c9f53b] font-semibold text-black">
          {camera === "on" ? <><CameraOff className="size-5" />Stop camera</> : <><Camera className="size-5" />Scan with camera</>}</button>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); last.current = { code: "", at: 0 }; check(String(f.get("code") ?? "")); e.currentTarget.reset(); }} className="grid gap-2">
        <label htmlFor="gate-code" className="text-sm font-semibold">Ticket code</label>
        <div className="flex gap-2">
          <input id="gate-code" name="code" required autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="TKT-ABCD-EFGH-JKMN" className="h-12 min-w-0 flex-1 rounded-lg border border-black/15 bg-white px-3 font-mono uppercase" />
          <button type="submit" disabled={pending} className="h-12 rounded-lg bg-black px-5 font-semibold text-white disabled:opacity-60">Check</button>
        </div>
      </form>
    </div>
  );
}
