"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isCountryCode } from "@/lib/locale";
import { REGION_COOKIE } from "@/lib/region";

/** The visitor chooses their country (or "auto" to follow their network again). Stored in a cookie for a year. */
export async function setRegion(fd: FormData) {
  const code = String(fd.get("country") ?? "").toUpperCase();
  const back = String(fd.get("back") ?? "/");
  const jar = await cookies();
  if (code === "AUTO") jar.delete(REGION_COOKIE);
  else if (isCountryCode(code)) jar.set(REGION_COOKIE, code, { path: "/", maxAge: 365 * 864e2, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  redirect(/^\/(?!\/)/.test(back) ? back : "/");
}
