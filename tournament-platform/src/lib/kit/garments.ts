/**
 * Garments for the kit studio. One design sheet (atlas) of 2048 x 2048 holds every print panel:
 * front and back on top, the two sleeves below. The 3D preview maps the same sheet onto the garment,
 * and the print files are cut from it, so what the club sees is what the printer prints.
 * Panel coordinates: U runs left to right as you look at the panel, V runs from the hem (0) to the neck (1).
 */
export const SHEET = 2048;
export type Rect = { x: number; y: number; w: number; h: number };
export const PANELS = {
  front: { x: 0, y: 0, w: 1024, h: 1400 }, back: { x: 1024, y: 0, w: 1024, h: 1400 },
  sleeveL: { x: 0, y: 1400, w: 1024, h: 648 }, sleeveR: { x: 1024, y: 1400, w: 1024, h: 648 },
} as const satisfies Record<string, Rect>;
export type PanelId = keyof typeof PANELS;
export const PANEL_LABEL: Record<PanelId, string> = { front: "Front", back: "Back", sleeveL: "Left sleeve", sleeveR: "Right sleeve" };

export type Neck = "crew" | "vneck" | "scoop";
export type Garment = {
  id: string; name: string; sports: string[];
  sleeves: "none" | "short" | "long";
  /** Torso height and fit, in metres. */
  height: number; chest: number; depth: number; flare: number;
  neck: Neck; necks: Neck[];
  /** Vests and dresses: how deep and wide the armholes are cut. */
  armhole?: { depth: number; width: number };
};

export const GARMENTS: Garment[] = [
  { id: "shirt_ss", name: "Short-sleeve shirt", sports: ["Football", "Handball", "Volleyball", "Hockey"], sleeves: "short", height: 0.72, chest: 0.29, depth: 0.155, flare: 0, neck: "crew", necks: ["crew", "vneck"] },
  { id: "shirt_ls", name: "Long-sleeve shirt", sports: ["Football", "Goalkeeper", "Cricket"], sleeves: "long", height: 0.72, chest: 0.29, depth: 0.155, flare: 0, neck: "crew", necks: ["crew", "vneck"] },
  { id: "rugby", name: "Rugby jersey", sports: ["Rugby"], sleeves: "short", height: 0.74, chest: 0.31, depth: 0.17, flare: 0, neck: "crew", necks: ["crew", "vneck"] },
  { id: "volley", name: "Fitted shirt", sports: ["Volleyball", "Netball training", "Athletics"], sleeves: "short", height: 0.68, chest: 0.265, depth: 0.145, flare: 0, neck: "crew", necks: ["crew", "vneck"] },
  { id: "vest", name: "Basketball vest", sports: ["Basketball"], sleeves: "none", height: 0.76, chest: 0.295, depth: 0.155, flare: 0.01, neck: "scoop", necks: ["scoop", "vneck"], armhole: { depth: 0.36, width: 0.3 } },
  { id: "singlet", name: "Athletics singlet", sports: ["Athletics", "Running"], sleeves: "none", height: 0.7, chest: 0.26, depth: 0.14, flare: 0, neck: "scoop", necks: ["scoop", "vneck"], armhole: { depth: 0.38, width: 0.34 } },
  { id: "netball", name: "Netball dress", sports: ["Netball"], sleeves: "none", height: 0.98, chest: 0.26, depth: 0.145, flare: 0.09, neck: "scoop", necks: ["scoop", "vneck"], armhole: { depth: 0.27, width: 0.28 } },
];
export const garmentById = (id: string) => GARMENTS.find((g) => g.id === id) ?? GARMENTS[0];
export const SPORTS = [...new Set(GARMENTS.flatMap((g) => g.sports))];

/** Panel point (U, V) to sheet pixels. */
const at = (r: Rect, u: number, v: number) => `${(r.x + u * r.w).toFixed(1)} ${(r.y + (1 - v) * r.h).toFixed(1)}`;
/** Where the body panels stop being the torso and start curving over the shoulders. */
export const SHOULDER_V = 0.8;

function neckEdge(r: Rect, g: Garment, neck: Neck, side: "front" | "back") {
  // The panel's top edge is the neck opening itself; the curve below it is the neckline.
  const dip = side === "back" ? (neck === "scoop" ? 0.05 : 0.02) : neck === "vneck" ? (g.armhole ? 0.2 : 0.14) : neck === "scoop" ? 0.1 : 0.015;
  return neck === "vneck" && side === "front" ? `L ${at(r, 0.5, 1 - dip)} L ${at(r, 0, 1)}` : `Q ${at(r, 0.5, 1 - dip * 2)} ${at(r, 0, 1)}`;
}

/** The outline of each panel (for the guides, for cutting the 3D texture and the print files) and its trimmed edges. */
export function panelShapes(g: Garment, neck: Neck = g.neck) {
  const out: { id: PanelId; outline: string; trim: string }[] = [];
  for (const side of ["front", "back"] as const) {
    const r = PANELS[side];
    if (!g.armhole) {
      out.push({ id: side, outline: `M ${at(r, 0, 0)} L ${at(r, 1, 0)} L ${at(r, 1, 1)} ${neckEdge(r, g, neck, side)} Z`, trim: `M ${at(r, 1, 1)} ${neckEdge(r, g, neck, side)}` });
    } else {
      const a = g.armhole, top = SHOULDER_V + 0.12, lo = SHOULDER_V - a.depth;
      const right = `L ${at(r, 1, lo)} Q ${at(r, 1 - a.width, lo + 0.04)} ${at(r, 1 - a.width, SHOULDER_V - 0.02)} Q ${at(r, 1 - a.width * 0.8, top - 0.02)} ${at(r, 1, top)}`;
      const left = `L ${at(r, 0, top)} Q ${at(r, a.width * 0.8, top - 0.02)} ${at(r, a.width, SHOULDER_V - 0.02)} Q ${at(r, a.width, lo + 0.04)} ${at(r, 0, lo)}`;
      out.push({
        id: side, outline: `M ${at(r, 0, 0)} L ${at(r, 1, 0)} ${right} L ${at(r, 1, 1)} ${neckEdge(r, g, neck, side)} ${left} Z`,
        trim: `M ${at(r, 1, lo)} ${right.replace(/^L [^QL]+/, "")} M ${at(r, 1, 1)} ${neckEdge(r, g, neck, side)} M ${at(r, 0, top)} ${left.replace(/^L [^QL]+/, "")}`,
      });
    }
  }
  if (g.sleeves !== "none") for (const id of ["sleeveL", "sleeveR"] as const) {
    const r = PANELS[id], taper = g.sleeves === "long" ? 0.2 : 0.06;
    out.push({ id, outline: `M ${at(r, taper, 0)} L ${at(r, 1 - taper, 0)} L ${at(r, 1, 1)} L ${at(r, 0, 1)} Z`, trim: `M ${at(r, taper, 0)} L ${at(r, 1 - taper, 0)}` });
  }
  return out;
}

/** Text the studio fills in per player at print time. */
export type Role = "player-name" | "player-number";
