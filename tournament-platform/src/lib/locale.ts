/**
 * GSN is global: what changes per nation (currency, number and date format, national day). Pure data and rules,
 * no database. Tested in tests/locale.test.ts. A visitor's country comes from their choice, else the CDN's guess,
 * else their browser language; when none is known GSN uses neutral international defaults, never one country's.
 */
export type Country = { code: string; name: string; currency: string; locale: string; region: Region; day?: { md: string; name: string } };
export type Region = "Africa" | "Europe" | "Americas" | "Asia" | "Middle East" | "Oceania";

const C = (code: string, name: string, currency: string, locale: string, region: Region, md?: string, dayName?: string): Country =>
  ({ code, name, currency, locale, region, ...(md ? { day: { md, name: dayName ?? "Independence Day" } } : {}) });

/** Countries GSN formats for. A country not listed still works with international defaults. */
export const COUNTRIES: Country[] = [
  // Africa
  C("ZM", "Zambia", "ZMW", "en-ZM", "Africa", "10-24"), C("ZA", "South Africa", "ZAR", "en-ZA", "Africa", "04-27", "Freedom Day"),
  C("NG", "Nigeria", "NGN", "en-NG", "Africa", "10-01"), C("GH", "Ghana", "GHS", "en-GH", "Africa", "03-06"),
  C("KE", "Kenya", "KES", "en-KE", "Africa", "12-12", "Jamhuri Day"), C("UG", "Uganda", "UGX", "en-UG", "Africa", "10-09"),
  C("TZ", "Tanzania", "TZS", "en-TZ", "Africa", "12-09"), C("MW", "Malawi", "MWK", "en-MW", "Africa", "07-06"),
  C("BW", "Botswana", "BWP", "en-BW", "Africa", "09-30", "Botswana Day"), C("ZW", "Zimbabwe", "USD", "en-ZW", "Africa", "04-18"),
  C("NA", "Namibia", "NAD", "en-NA", "Africa", "03-21"), C("MZ", "Mozambique", "MZN", "pt-MZ", "Africa", "06-25"),
  C("AO", "Angola", "AOA", "pt-AO", "Africa", "11-11"), C("CD", "DR Congo", "CDF", "fr-CD", "Africa", "06-30"),
  C("RW", "Rwanda", "RWF", "en-RW", "Africa", "07-01"), C("CM", "Cameroon", "XAF", "fr-CM", "Africa", "05-20", "National Day"),
  C("SN", "Senegal", "XOF", "fr-SN", "Africa", "04-04"), C("CI", "Côte d'Ivoire", "XOF", "fr-CI", "Africa", "08-07"),
  C("EG", "Egypt", "EGP", "ar-EG", "Africa", "07-23", "Revolution Day"), C("MA", "Morocco", "MAD", "fr-MA", "Africa", "07-30", "Throne Day"),
  C("DZ", "Algeria", "DZD", "fr-DZ", "Africa", "07-05"), C("TN", "Tunisia", "TND", "fr-TN", "Africa", "03-20"),
  // Europe
  C("GB", "United Kingdom", "GBP", "en-GB", "Europe"), C("IE", "Ireland", "EUR", "en-IE", "Europe", "03-17", "St Patrick's Day"),
  C("FR", "France", "EUR", "fr-FR", "Europe", "07-14", "Bastille Day"), C("DE", "Germany", "EUR", "de-DE", "Europe", "10-03", "German Unity Day"),
  C("ES", "Spain", "EUR", "es-ES", "Europe", "10-12", "National Day"), C("IT", "Italy", "EUR", "it-IT", "Europe", "06-02", "Republic Day"),
  C("PT", "Portugal", "EUR", "pt-PT", "Europe", "06-10", "Portugal Day"), C("NL", "Netherlands", "EUR", "nl-NL", "Europe", "04-27", "King's Day"),
  C("BE", "Belgium", "EUR", "fr-BE", "Europe", "07-21", "National Day"), C("CH", "Switzerland", "CHF", "de-CH", "Europe", "08-01", "National Day"),
  C("PL", "Poland", "PLN", "pl-PL", "Europe", "11-11"), C("SE", "Sweden", "SEK", "sv-SE", "Europe", "06-06", "National Day"),
  C("NO", "Norway", "NOK", "nb-NO", "Europe", "05-17", "Constitution Day"), C("DK", "Denmark", "DKK", "da-DK", "Europe", "06-05", "Constitution Day"),
  C("GR", "Greece", "EUR", "el-GR", "Europe", "03-25"), C("TR", "Türkiye", "TRY", "tr-TR", "Europe", "10-29", "Republic Day"),
  C("UA", "Ukraine", "UAH", "uk-UA", "Europe", "08-24"),
  // Americas
  C("US", "United States", "USD", "en-US", "Americas", "07-04"), C("CA", "Canada", "CAD", "en-CA", "Americas", "07-01", "Canada Day"),
  C("MX", "Mexico", "MXN", "es-MX", "Americas", "09-16"), C("BR", "Brazil", "BRL", "pt-BR", "Americas", "09-07"),
  C("AR", "Argentina", "ARS", "es-AR", "Americas", "07-09"), C("CO", "Colombia", "COP", "es-CO", "Americas", "07-20"),
  C("CL", "Chile", "CLP", "es-CL", "Americas", "09-18"), C("PE", "Peru", "PEN", "es-PE", "Americas", "07-28"),
  C("JM", "Jamaica", "JMD", "en-JM", "Americas", "08-06"), C("TT", "Trinidad and Tobago", "TTD", "en-TT", "Americas", "08-31"),
  // Asia, Middle East, Oceania
  C("IN", "India", "INR", "en-IN", "Asia", "08-15"), C("PK", "Pakistan", "PKR", "en-PK", "Asia", "08-14"),
  C("BD", "Bangladesh", "BDT", "bn-BD", "Asia", "03-26"), C("LK", "Sri Lanka", "LKR", "en-LK", "Asia", "02-04"),
  C("CN", "China", "CNY", "zh-CN", "Asia", "10-01", "National Day"), C("JP", "Japan", "JPY", "ja-JP", "Asia", "02-11", "National Foundation Day"),
  C("KR", "South Korea", "KRW", "ko-KR", "Asia", "08-15", "Liberation Day"), C("PH", "Philippines", "PHP", "en-PH", "Asia", "06-12"),
  C("ID", "Indonesia", "IDR", "id-ID", "Asia", "08-17"), C("MY", "Malaysia", "MYR", "en-MY", "Asia", "08-31", "National Day"),
  C("SG", "Singapore", "SGD", "en-SG", "Asia", "08-09", "National Day"), C("VN", "Vietnam", "VND", "vi-VN", "Asia", "09-02", "National Day"),
  C("SA", "Saudi Arabia", "SAR", "ar-SA", "Middle East", "09-23", "National Day"), C("AE", "United Arab Emirates", "AED", "en-AE", "Middle East", "12-02", "National Day"),
  C("QA", "Qatar", "QAR", "en-QA", "Middle East", "12-18", "National Day"),
  C("AU", "Australia", "AUD", "en-AU", "Oceania", "01-26", "Australia Day"), C("NZ", "New Zealand", "NZD", "en-NZ", "Oceania", "02-06", "Waitangi Day"),
];
const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));
export const countryInfo = (code: string | null | undefined) => (code ? BY_CODE.get(code.toUpperCase()) ?? null : null);
export const isCountryCode = (s: string) => /^[A-Z]{2}$/.test(s);

/** International defaults when the country is unknown: English, US dollars. Never a single launch market. */
export const GLOBAL = { locale: "en", currency: "USD" } as const;

export type Region$ = { country: string; locale: string; currency: string; name: string; source: "chosen" | "network" | "browser" | "none" };

/**
 * Resolve the visitor's country: their saved choice first, then the CDN's IP country, then the region part of their
 * browser language (en-KE → KE). Unknown countries keep the code but use international defaults.
 */
export function resolveRegion(i: { chosen?: string | null; geo?: string | null; acceptLanguage?: string | null }): Region$ {
  const pick = (code: string, source: Region$["source"]): Region$ => {
    const c = countryInfo(code);
    return { country: code, locale: c?.locale ?? GLOBAL.locale, currency: c?.currency ?? GLOBAL.currency, name: c?.name ?? code, source };
  };
  const chosen = (i.chosen ?? "").toUpperCase();
  if (isCountryCode(chosen)) return pick(chosen, "chosen");
  const geo = (i.geo ?? "").toUpperCase();
  if (isCountryCode(geo) && geo !== "XX" && geo !== "T1") return pick(geo, "network");
  for (const part of (i.acceptLanguage ?? "").split(",")) {
    const m = /^[a-z]{2,3}-([A-Z]{2})\b/i.exec(part.trim());
    if (m) return pick(m[1].toUpperCase(), "browser");
  }
  return { country: "", locale: GLOBAL.locale, currency: GLOBAL.currency, name: "International", source: "none" };
}

/** Dates and numbers in the visitor's own format. */
export function fmtDate(d: Date | string, locale: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  const date = typeof d === "string" ? new Date(`${d.length === 10 ? `${d}T00:00:00Z` : d}`) : d;
  try { return new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...opts }).format(date); } catch { return new Intl.DateTimeFormat("en", { timeZone: "UTC", ...opts }).format(date); }
}
export function fmtNumber(n: number, locale: string) {
  try { return new Intl.NumberFormat(locale).format(n); } catch { return new Intl.NumberFormat("en").format(n); }
}

const md = (d: Date) => `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

/** Inside a yearly window given as MM-DD, inclusive. A window may wrap the year end (12-27 to 01-02). */
export function inYearlyWindow(now: Date, from: string, to: string) {
  const t = md(now);
  return from <= to ? t >= from && t <= to : t >= from || t <= to;
}

/** The visitor's national day today, or within `daysBefore` days before it. */
export function nationalDayNear(now: Date, country: string, daysBefore = 0) {
  const c = countryInfo(country);
  if (!c?.day) return null;
  for (let i = 0; i <= daysBefore; i++) {
    const d = new Date(now.getTime() + i * 864e5);
    if (md(d) === c.day.md) return { country: c, name: c.day.name, inDays: i };
  }
  return null;
}

/** Seasonal looks. Each is restrained: one accent, one icon and a banner, never a change to how the app works. */
export const THEMES = {
  christmas: { label: "Christmas", bg: "#0f3d2e", fg: "#ffffff", accent: "#e63946", icon: "gift" },
  new_year: { label: "New Year", bg: "#111827", fg: "#ffffff", accent: "#f5c542", icon: "sparkles" },
  halloween: { label: "Halloween", bg: "#1b1024", fg: "#ffffff", accent: "#ff7a1a", icon: "moon" },
  national_day: { label: "National day (each country on its own day)", bg: "#14160f", fg: "#ffffff", accent: "#c9f53b", icon: "flag" },
  eid: { label: "Eid", bg: "#0c3b3a", fg: "#ffffff", accent: "#d4af37", icon: "moon" },
  diwali: { label: "Diwali", bg: "#3a1408", fg: "#ffffff", accent: "#ffb300", icon: "sparkles" },
  lunar_new_year: { label: "Lunar New Year", bg: "#7a0c0c", fg: "#ffffff", accent: "#ffd166", icon: "sparkles" },
  custom: { label: "Custom", bg: "#14160f", fg: "#ffffff", accent: "#c9f53b", icon: "megaphone" },
} as const;
export type ThemeKey = keyof typeof THEMES;
export const isTheme = (t: string): t is ThemeKey => t in THEMES;

export type Promo = {
  id: string; theme: string; headline: string; body: string | null; ctaLabel: string | null; ctaHref: string | null;
  countries: string[]; excludeCountries: string[]; yearly: boolean; startsOn: string; endsOn: string; priority: number; active: boolean;
};

/** Placeholders a promotion's text may use: {{country}} and {{national_day}}. */
export const fillPromo = (s: string, v: { country: string; national_day: string }) => s.replace(/\{\{\s*country\s*\}\}/g, v.country).replace(/\{\{\s*national_day\s*\}\}/g, v.national_day);

/**
 * The one promotion a visitor sees now, or null. Highest priority wins. Country lists target or exclude nations;
 * an empty target list means worldwide. A national-day promotion shows only on (or just before) each visitor's own day.
 */
export function pickPromo(promos: Promo[], now: Date, country: string) {
  const today = now.toISOString().slice(0, 10);
  const live = promos.filter((p) => {
    if (!p.active) return false;
    if (p.countries.length && !p.countries.includes(country)) return false;
    if (p.excludeCountries.includes(country)) return false;
    if (p.theme === "national_day") return true; // its own calendar, below
    return p.yearly ? inYearlyWindow(now, p.startsOn.slice(5), p.endsOn.slice(5)) : today >= p.startsOn && today <= p.endsOn;
  }).flatMap((p) => {
    if (p.theme !== "national_day") return [{ p, vars: { country: countryInfo(country)?.name ?? "everyone", national_day: "" } }];
    const near = nationalDayNear(now, country, 0);
    return near ? [{ p, vars: { country: near.country.name, national_day: near.name } }] : [];
  }).sort((a, b) => b.p.priority - a.p.priority);
  const top = live[0];
  if (!top) return null;
  return { ...top.p, headline: fillPromo(top.p.headline, top.vars), body: top.p.body ? fillPromo(top.p.body, top.vars) : null };
}

/** What admins must fill in for a promotion to make sense. */
export function promoProblem(p: { theme: string; headline: string; startsOn: string; endsOn: string; ctaHref: string | null; countries: string[]; excludeCountries: string[] }) {
  if (!isTheme(p.theme)) return "Choose a theme.";
  if (p.headline.trim().length < 3) return "Write a headline.";
  if (p.theme !== "national_day" && (!/^\d{4}-\d{2}-\d{2}$/.test(p.startsOn) || !/^\d{4}-\d{2}-\d{2}$/.test(p.endsOn))) return "Set the start and end dates.";
  if (p.ctaHref && !/^\/(?!\/)/.test(p.ctaHref)) return "The button link must be a page on GSN, starting with /.";
  if ([...p.countries, ...p.excludeCountries].some((c) => !isCountryCode(c))) return "Use two-letter country codes, like KE or BR.";
  return null;
}

/** A country from a code or a free-text name ("Kenya", "ke", "Côte d'Ivoire"). */
export function countryFrom(s: string | null | undefined) {
  const t = (s ?? "").trim();
  if (!t) return null;
  return countryInfo(t) ?? COUNTRIES.find((c) => c.name.toLowerCase() === t.toLowerCase()) ?? null;
}
/** Every currency GSN formats, for currency pickers. */
export const CURRENCIES = [...new Set(["USD", "EUR", "GBP", ...COUNTRIES.map((c) => c.currency)])].sort();
