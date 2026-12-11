/** "1:23", "12:05", "1:02:03" or plain seconds. */
export function parseTime(s: string): number | null {
  const parts = s.trim().split(":");
  if (parts.length > 3 || parts.some((p) => !/^\d{1,5}$/.test(p))) return null;
  const n = parts.map(Number).reduce((acc, v) => acc * 60 + v, 0);
  return n >= 0 && n < 6 * 3600 ? n : null;
}


export const fmtClock = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60; return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`; };
