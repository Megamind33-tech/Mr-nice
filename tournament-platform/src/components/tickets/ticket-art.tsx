import QRCode from "qrcode";
import "./fonts";
import { CARD, FONTS, textWidth, type FieldKey, type TicketDesign, type TicketEl } from "@/lib/ticket-design";

/**
 * Draws a ticket design as SVG. The one renderer for the designer, the club website, the public ticket marketplace
 * and the buyer's issued ticket, so what a club designs is exactly what fans see and stewards scan.
 *
 * qr: the text to encode (an issued ticket's code). Without it the QR block shows a sample pattern marked as such,
 * so a preview can never be mistaken for a ticket.
 */
export function TicketArt({ design, values, crestKey, crestText, qr, uid, title, className = "" }: {
  design: TicketDesign; values: Record<FieldKey, string>; crestKey?: string | null; crestText?: string;
  qr?: string | null; uid: string; title: string; className?: string;
}) {
  const id = `t${uid.replace(/[^a-z0-9]/gi, "").slice(0, 16)}`;
  const qrPath = qrModules(qr ?? "TKT-SAMPLE-PREVIEW");
  return (
    <svg viewBox={`0 0 ${CARD.w} ${CARD.h}`} role="img" aria-label={title} className={`block h-auto w-full ${className}`} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id={`${id}-card`}><rect width={CARD.w} height={CARD.h} rx="14" /></clipPath>
        {design.elements.filter((e) => e.type === "image").map((e) => <clipPath key={e.id} id={`${id}-${e.id}`}><rect x={e.x} y={e.y} width={e.w} height={e.h} rx={"radius" in e ? e.radius ?? 0 : 0} /></clipPath>)}
      </defs>
      <g clipPath={`url(#${id}-card)`}>
        <rect width={CARD.w} height={CARD.h} fill={design.background.color} />
        {design.background.image && <image href={`/media/${design.background.image}`} width={CARD.w} height={CARD.h} preserveAspectRatio="xMidYMid slice" opacity={design.background.imageOpacity ?? 1} />}
        {design.elements.map((e) => <Element key={e.id} e={e} id={id} values={values} crestKey={crestKey} crestText={crestText} qrPath={qrPath} sample={!qr} />)}
      </g>
    </svg>
  );
}

function wrap(e: TicketEl, node: React.ReactNode) {
  const t = e.rotate ? `rotate(${e.rotate} ${e.x + e.w / 2} ${e.y + e.h / 2})` : undefined;
  return <g transform={t} opacity={e.opacity ?? undefined}>{node}</g>;
}

function Element({ e, id, values, crestKey, crestText, qrPath, sample }: { e: TicketEl; id: string; values: Record<FieldKey, string>; crestKey?: string | null; crestText?: string; qrPath: { d: string; n: number }; sample: boolean }) {
  switch (e.type) {
    case "rect": return wrap(e, <rect x={e.x} y={e.y} width={e.w} height={e.h} rx={e.radius ?? 0} fill={e.fill} stroke={e.stroke} strokeWidth={e.stroke ? e.strokeWidth : undefined} />);
    case "line": {
      const vertical = e.h >= e.w;
      const [x1, y1, x2, y2] = vertical ? [e.x + e.w / 2, e.y, e.x + e.w / 2, e.y + e.h] : [e.x, e.y + e.h / 2, e.x + e.w, e.y + e.h / 2];
      return wrap(e, <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={e.color} strokeWidth={e.thickness} strokeDasharray={e.dashed ? `${e.thickness * 4} ${e.thickness * 3}` : undefined} strokeLinecap="round" />);
    }
    case "image": {
      if (e.src === "crest" && !crestKey) {
        const r = Math.min(e.w, e.h) / 2;
        return wrap(e, <g><circle cx={e.x + e.w / 2} cy={e.y + e.h / 2} r={r} fill="#111111" /><text x={e.x + e.w / 2} y={e.y + e.h / 2} textAnchor="middle" dominantBaseline="central" fill="#ffffff" fontSize={r * 0.8} fontFamily={FONTS.oswald.css} fontWeight={700}>{initials(crestText ?? "")}</text></g>);
      }
      const src = e.src === "crest" ? crestKey : e.src;
      return wrap(e, <image href={`/media/${src}`} x={e.x} y={e.y} width={e.w} height={e.h} preserveAspectRatio={e.fit === "cover" ? "xMidYMid slice" : "xMidYMid meet"} clipPath={`url(#${id}-${e.id})`} />);
    }
    case "qr": {
      const pad = e.w * 0.06, inner = e.w - pad * 2, scale = inner / qrPath.n;
      return wrap(e, <g>
        <rect x={e.x} y={e.y} width={e.w} height={e.h} fill={e.background} rx={4} />
        <path d={qrPath.d} fill={e.color} transform={`translate(${e.x + pad} ${e.y + pad}) scale(${scale})`} shapeRendering="crispEdges" opacity={sample ? 0.18 : 1} />
        {sample && <text x={e.x + e.w / 2} y={e.y + e.h / 2} textAnchor="middle" dominantBaseline="central" fontSize={Math.max(10, e.w / 9)} fontFamily={FONTS.sans.css} fontWeight={700} fill={e.color}>Your QR code</text>}
      </g>);
    }
    default: {
      const raw = e.type === "text" ? e.text : `${e.prefix ?? ""}${values[e.field] ?? ""}`;
      const text = e.upper ? raw.toUpperCase() : raw;
      const x = e.align === "middle" ? e.x + e.w / 2 : e.align === "end" ? e.x + e.w : e.x;
      const tooWide = textWidth(text, e.font, e.size, e.spacing ?? 0) > e.w;
      return wrap(e, <text x={x} y={e.y + e.h / 2} textAnchor={e.align} dominantBaseline="central" fill={e.color} fontSize={e.size} fontFamily={FONTS[e.font].css}
        fontWeight={e.bold ? 700 : undefined} letterSpacing={e.spacing || undefined} textLength={tooWide ? e.w : undefined} lengthAdjust={tooWide ? "spacingAndGlyphs" : undefined}>{text}</text>);
    }
  }
}

const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "FC";

/** The dark modules of a QR code as one path in module units, with its size. */
function qrModules(text: string) {
  const m = QRCode.create(text, { errorCorrectionLevel: "M" }).modules;
  let d = "";
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.get(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return { d, n: m.size };
}
