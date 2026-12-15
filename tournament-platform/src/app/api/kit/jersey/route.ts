import { saveJersey } from "@/lib/kit/jersey-save";

/** Save a new Jersey Studio design to the signed-in club (and attach it to a draft order if `order` is sent). */
export async function POST(req: Request) { return saveJersey(req, null); }
