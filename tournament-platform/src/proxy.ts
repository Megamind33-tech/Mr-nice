import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Host routing: `club.<ROOT_DOMAIN>` and verified premium custom domains show that club's website at the root path.
 * The platform's own host (and localhost) is untouched.
 */
const ROOT = (process.env.ROOT_DOMAIN ?? "rondo.com").toLowerCase();
const PASS = ["/clubs/", "/media/", "/live/", "/clip/", "/report/", "/api/", "/tournaments", "/players", "/login", "/register"];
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

/** Pages whose id or slug must exist. A missing one is answered with a real 404 before any streaming starts. */
const CHECKED: [RegExp, string][] = [
  [/^\/watch\/([^/]+)\/?$/, "watch"], [/^\/channel\/([^/]+)\/?$/, "channel"], [/^\/clubs\/([^/]+)/, "club"], [/^\/matches\/([^/]+)\/?$/, "match"],
  [/^\/players\/([^/]+)\/?$/, "player"], [/^\/tournaments\/(?!new\/?$)([^/]+)\/?$/, "tournament"], [/^\/live\/([^/]+)\/?$/, "live"],
];
const exists = new Map<string, { found: boolean; at: number }>();
async function pageExists(kind: string, key: string, origin: string) {
  const id = `${kind}:${key}`; const hit = exists.get(id);
  if (hit && Date.now() - hit.at < (hit.found ? 5_000 : 3_000)) return hit.found;
  try {
    const res = await fetch(`${origin}/api/internal/exists?kind=${kind}&key=${encodeURIComponent(key)}`, { cache: "no-store" });
    const found = ((await res.json()) as { found: boolean }).found;
    if (exists.size > 2000) exists.clear();
    exists.set(id, { found, at: Date.now() });
    return found;
  } catch { return true; }
}

/** Members-only areas of the network: the player marketplace and the transfer market. */
const MEMBERS_ONLY = /^\/(market|transfers)(\/|$)/;

export async function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const { pathname, search } = request.nextUrl;
  const origin = request.nextUrl.origin;
  const slug = PASS.some((p) => pathname.startsWith(p)) && pathname !== "/" ? null : await slugFor(host, origin);
  if (!slug && MEMBERS_ONLY.test(pathname) && !request.cookies.has("rondo_session")) {
    const login = request.nextUrl.clone(); login.pathname = "/login"; login.search = `?next=${encodeURIComponent(pathname + search)}&members=1`;
    return NextResponse.redirect(login);
  }
  // Check the page that will actually be served (a club domain serves /clubs/<slug>/...).
  const target = slug ? `/clubs/${slug}${pathname === "/" ? "" : pathname}` : pathname;
  for (const [re, kind] of CHECKED) {
    const m = re.exec(target);
    if (m && !(await pageExists(kind, decodeURIComponent(m[1]), origin))) {
      const miss = request.nextUrl.clone(); miss.pathname = "/_missing"; miss.search = "";
      return NextResponse.rewrite(miss, { status: 404 });
    }
  }
  if (!slug) {
    // The club studio layout reads the path to keep each staff member inside the areas their role covers.
    if (pathname.startsWith("/dashboard")) {
      const headers = new Headers(request.headers);
      headers.set("x-gsn-path", pathname);
      return NextResponse.next({ request: { headers } });
    }
    return NextResponse.next();
  }
  const url = request.nextUrl.clone();
  url.pathname = `/clubs/${slug}${pathname === "/" ? "" : pathname}`;
  url.search = search;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/((?!_next/|favicon.ico|img/).*)"] };
