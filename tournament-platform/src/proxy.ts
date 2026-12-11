import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Host routing: `club.<ROOT_DOMAIN>` and verified premium custom domains show that club's website at the root path.
 * The platform's own host (and localhost) is untouched.
 */
const ROOT = (process.env.ROOT_DOMAIN ?? "rondo.com").toLowerCase();
const PASS = ["/clubs/", "/media/", "/live/", "/api/", "/tournaments", "/players", "/login", "/register"];
const cache = new Map<string, { slug: string | null; at: number }>();

async function slugFor(host: string, origin: string): Promise<string | null> {
  if (host.endsWith(`.${ROOT}`)) { const sub = host.slice(0, -(ROOT.length + 1)); return /^[a-z0-9-]+$/.test(sub) && sub !== "www" && sub !== "app" ? sub : null; }
  if (host === ROOT || host === `www.${ROOT}` || host.startsWith("localhost") || host.startsWith("127.0.0.1")) return null;
  const hit = cache.get(host);
  if (hit && Date.now() - hit.at < (hit.slug ? 60_000 : 5_000)) return hit.slug; // misses expire fast so a just-verified domain goes live within seconds
  try {
    const res = await fetch(`${origin}/api/internal/domain?host=${encodeURIComponent(host)}`, { cache: "no-store" });
    const slug = ((await res.json()) as { slug: string | null }).slug;
    cache.set(host, { slug, at: Date.now() });
    return slug;
  } catch { return null; }
}

export async function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const { pathname, search } = request.nextUrl;
  if (PASS.some((p) => pathname.startsWith(p)) && pathname !== "/") return NextResponse.next();
  const slug = await slugFor(host, request.nextUrl.origin);
  if (!slug) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/clubs/${slug}${pathname === "/" ? "" : pathname}`;
  url.search = search;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/((?!_next/|favicon.ico|img/).*)"] };
