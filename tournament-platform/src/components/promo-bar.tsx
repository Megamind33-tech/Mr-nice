import Link from "next/link";
import { connection } from "next/server";
import { Flag, Gift, Megaphone, Moon, Sparkles } from "lucide-react";
import { currentPromo } from "@/lib/region";
import { THEMES, isTheme } from "@/lib/locale";

const ICON = { gift: Gift, sparkles: Sparkles, moon: Moon, flag: Flag, megaphone: Megaphone } as const;

/** The seasonal or national banner across the top of every page, in that theme's colours. Nothing when no promotion is live. */
export async function PromoBar() {
  await connection();
  const p = await currentPromo().catch(() => null);
  if (!p || !isTheme(p.theme)) return null;
  const t = THEMES[p.theme];
  const Icon = ICON[t.icon];
  return (
    <aside aria-label="Promotion" data-promo={p.theme} style={{ background: t.bg, color: t.fg, borderBottom: `3px solid ${t.accent}` }}>
      <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2 text-sm">
        <Icon className="size-4 shrink-0" style={{ color: t.accent }} aria-hidden />
        <b className="font-semibold">{p.headline}</b>
        {p.body && <span className="hidden opacity-80 sm:inline">{p.body}</span>}
        {p.ctaLabel && p.ctaHref && <Link href={p.ctaHref} className="ml-auto inline-flex min-h-8 items-center rounded-full px-3 text-xs font-semibold text-black" style={{ background: t.accent }}>{p.ctaLabel}</Link>}
      </div>
    </aside>
  );
}
