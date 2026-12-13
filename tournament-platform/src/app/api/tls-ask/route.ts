import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";

/**
 * Asked by the HTTPS proxy (Caddy on-demand TLS) before it requests a certificate for a host.
 * Yes only for <club>.ROOT_DOMAIN of a real club, or a club's own domain once verified, so nobody
 * can make the server request certificates for arbitrary names.
 */
export async function GET(req: Request) {
  const host = (new URL(req.url).searchParams.get("domain") ?? "").toLowerCase().replace(/\.$/, "");
  const root = (process.env.ROOT_DOMAIN ?? "").toLowerCase();
  if (!host || !/^[a-z0-9.-]{1,253}$/.test(host)) return new Response("no", { status: 404 });
  const db = await getDb();
  if (root && host.endsWith(`.${root}`)) {
    const sub = host.slice(0, -(root.length + 1));
    if (sub === "cname") return new Response("ok");
    if (!sub.includes(".")) {
      const [c] = await db.select({ id: S.clubs.id }).from(S.clubs).where(eq(S.clubs.slug, sub));
      if (c) return new Response("ok");
    }
    return new Response("no", { status: 404 });
  }
  const [c] = await db.select({ id: S.clubs.id }).from(S.clubs).where(and(eq(S.clubs.customDomain, host), eq(S.clubs.domainVerified, true)));
  return c ? new Response("ok") : new Response("no", { status: 404 });
}
