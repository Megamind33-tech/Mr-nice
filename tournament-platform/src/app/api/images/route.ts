import { randomUUID } from "node:crypto";
import { getUser } from "@/lib/auth";
import { clubForArea } from "@/lib/club-studio";
import { storage } from "@/lib/storage";

const MAX = 6 * 1024 * 1024;

function sniff(b: Uint8Array): "jpg" | "png" | "webp" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "webp";
  return null;
}

/** Club image upload (logo, photos, product pictures). Raw bytes in, storage key out. */
export async function POST(request: Request) {
  const user = await getUser();
  // Staff upload for the parts they publish: player photos, news covers, ticket artwork.
  const club = user ? await clubForArea(user.id, "manage", "squad", "media", "tickets") : null;
  if (!club) return Response.json({ error: "Sign in with your club account." }, { status: 401 });
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX) return Response.json({ error: "Image is larger than 6 MB." }, { status: 413 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX) return Response.json({ error: "Image must be under 6 MB." }, { status: 413 });
  const ext = sniff(bytes);
  if (!ext) return Response.json({ error: "Use a JPG, PNG or WebP image." }, { status: 415 });
  const key = `${randomUUID()}.${ext}`;
  const w = await storage.create(key);
  await w.write(bytes);
  await w.end();
  return Response.json({ key });
}
