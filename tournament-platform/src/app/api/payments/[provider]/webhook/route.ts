import { handleWebhook } from "@/lib/billing/server";

/** Payment provider webhooks. The body is read raw so the provider's signature can be checked. */
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const body = await req.text();
  if (body.length > 100_000) return Response.json({ error: "too large" }, { status: 413 });
  const r = await handleWebhook(provider, req.headers, body);
  return Response.json({ result: r.result }, { status: r.status });
}
