import { clientIp, tooMany } from "@/lib/rate";
/** A visitor can send a modest number of beacons an hour, so the counts cannot be flooded. */
export async function rateLimitedBeacon() { return tooMany(`track:${await clientIp()}`, 60, 3600_000); }
