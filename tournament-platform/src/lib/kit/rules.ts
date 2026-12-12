/** Jersey designer rules: pure, shared by the editor, the server and tests. */

export const PATTERNS = {
  plain: "Plain", stripes: "Stripes", pinstripes: "Pinstripes", hoops: "Hoops", halves: "Halves", sash: "Sash", chevron: "Chevron",
} as const;
export type Pattern = keyof typeof PATTERNS;
export const COLLARS = { crew: "Round neck", vneck: "V-neck", polo: "Polo collar" } as const;
export type Collar = keyof typeof COLLARS;
export const SIZES = ["YS", "YM", "YL", "XS", "S", "M", "L", "XL", "2XL", "3XL"] as const;
export type Size = (typeof SIZES)[number];

export type Design = {
  pattern: Pattern; primary: string; secondary: string; trim: string; textColor: string; collar: Collar;
  sponsorText: string | null; showCrest: boolean;
};

const HEX = /^#[0-9a-f]{6}$/i;
/** A design's fields, checked. Returns an error message or null. */
export function designProblem(d: Partial<Record<keyof Design, unknown>>): string | null {
  if (!(typeof d.pattern === "string" && d.pattern in PATTERNS)) return "Choose a pattern.";
  if (!(typeof d.collar === "string" && d.collar in COLLARS)) return "Choose a collar.";
  for (const k of ["primary", "secondary", "trim", "textColor"] as const) if (!(typeof d[k] === "string" && HEX.test(d[k] as string))) return "Colours must be like #1a2b3c.";
  if (typeof d.sponsorText === "string" && d.sponsorText.length > 24) return "Sponsor text is up to 24 characters.";
  return null;
}

/** Relative luminance contrast between two #rrggbb colours (WCAG formula). Used to warn about unreadable names and numbers. */
export function contrast(a: string, b: string) {
  const lum = (h: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/* ---------------------------------------------------------------------------------- order lines */

/** Printed names: capitals, letters, spaces, dots, apostrophes and dashes, up to 14 characters. */
export function cleanName(raw: string) {
  const s = raw.normalize("NFKD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z .'-]/g, "").replace(/\s+/g, " ").trim();
  return s.slice(0, 14);
}
/** The usual back name: the surname, or the whole name if it is one word. */
export const backName = (full: string) => cleanName(full.trim().split(/\s+/).pop() ?? "");

export type Line = { name: string | null; number: number | null; size: string; quantity: number };
export function lineProblem(l: Line): string | null {
  if (!(SIZES as readonly string[]).includes(l.size)) return "Choose a size.";
  if (!Number.isInteger(l.quantity) || l.quantity < 1 || l.quantity > 500) return "Quantity is 1 to 500.";
  if (l.number !== null && (!Number.isInteger(l.number) || l.number < 0 || l.number > 99)) return "Numbers are 0 to 99.";
  return null;
}
/** Shirts per size, in size order, and the total. */
export function sizeSummary(lines: Pick<Line, "size" | "quantity">[]) {
  const by = new Map<string, number>();
  for (const l of lines) by.set(l.size, (by.get(l.size) ?? 0) + l.quantity);
  return { sizes: SIZES.filter((s) => by.has(s)).map((s) => [s, by.get(s)!] as const), total: [...by.values()].reduce((a, b) => a + b, 0) };
}
/** Numbers used more than once on printed shirts (single shirts only: spare blanks may share none). */
export function duplicateNumbers(lines: Line[]) {
  const seen = new Map<number, number>();
  for (const l of lines) if (l.number !== null) seen.set(l.number, (seen.get(l.number) ?? 0) + l.quantity);
  return [...seen].filter(([, n]) => n > 1).map(([k]) => k).sort((a, b) => a - b);
}

/* ---------------------------------------------------------------------------------- order status */

export const STATUS = {
  draft: "Draft", submitted: "Sent to printer", quoted: "Price quoted", accepted: "Quote accepted", printing: "Printing",
  ready: "Ready to collect", collected: "Collected", cancelled: "Cancelled", declined: "Declined by printer",
} as const;
export type Status = keyof typeof STATUS;
export type Actor = "club" | "printer";

/** Who may move an order from one status to another. Everything else is refused. */
const MOVES: Record<Actor, Partial<Record<Status, Status[]>>> = {
  club: { draft: ["submitted", "cancelled"], submitted: ["cancelled"], quoted: ["accepted", "cancelled"], ready: ["collected"] },
  printer: { submitted: ["quoted", "declined"], quoted: ["quoted", "declined"], accepted: ["printing"], printing: ["ready"] },
};
export const canMove = (actor: Actor, from: string, to: string) => Boolean(MOVES[actor][from as Status]?.includes(to as Status));
export const nextMoves = (actor: Actor, from: string): Status[] => MOVES[actor][from as Status] ?? [];
export const editable = (status: string) => status === "draft";
