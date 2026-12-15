"use client";
import { useEffect, useState } from "react";

/** Days, hours, minutes and seconds to a date. Renders zeros until it is on the client, so server and browser agree. */
export function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); const f = setTimeout(() => setNow(Date.now()), 0); return () => { clearInterval(t); clearTimeout(f); }; }, []);
  const left = now === null ? 0 : Math.max(0, new Date(to).getTime() - now);
  const parts: [number, string][] = [[Math.floor(left / 864e5), "Days"], [Math.floor(left / 36e5) % 24, "Hours"], [Math.floor(left / 6e4) % 60, "Minutes"], [Math.floor(left / 1e3) % 60, "Seconds"]];
  return (
    <div className="flex gap-3 md:gap-5" role="timer" aria-label="Time to kick-off">
      {parts.map(([v, l]) => <div key={l} className="min-w-[4.5rem] px-3 py-4 text-center md:min-w-[6.5rem]" style={{ background: "var(--card)", color: "var(--card-ink)", borderRadius: "var(--r)" }}><div className="text-4xl font-extrabold tabular-nums md:text-6xl" style={{ fontFamily: "var(--h-font)" }}>{String(v).padStart(2, "0")}</div><div className="text-[11px] font-bold uppercase tracking-widest opacity-60">{l}</div></div>)}
    </div>
  );
}
