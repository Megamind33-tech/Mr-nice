/** Template metadata only (safe to import from client components). The React components live in ./index.ts. */
export const TEMPLATES = {
  noir: { label: "Noir", blurb: "Black, bold condensed type, news-style cards.", bg: "#08080a", fg: "#ffffff" },
  heritage: { label: "Heritage", blurb: "Ivory paper and serif type. Classic and established.", bg: "#f6f1e6", fg: "#1d1a14" },
  matchday: { label: "Matchday", blurb: "White, oversized type and a bold accent block.", bg: "#ffffff", fg: "#0b0b0f" },
  electric: { label: "Electric", blurb: "Deep navy, glowing accent, glass panels.", bg: "#060a18", fg: "#ffffff" },
} as const;
export type TemplateId = keyof typeof TEMPLATES;
export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];
export const isTemplate = (v: string): v is TemplateId => v in TEMPLATES;
