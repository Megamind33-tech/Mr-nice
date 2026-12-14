import "server-only";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { clubSeat } from "@/lib/club-studio";
import type { ClubArea } from "@/lib/club-access";

/**
 * Resolves the signed-in user's club or redirects. Used by every server action that changes club data.
 * Without an area it is for management work only (owner or club admin). Actions that staff may do name their area,
 * so a coach can add a player but never change where the club is paid.
 */
export async function requireClub(area: ClubArea = "manage") {
  return (await requireSeat(area)).club;
}

/** The signed-in user's studio seat for one area, or a redirect: to sign in, to register, or back to their studio. */
export async function requireSeat(area: ClubArea = "manage") {
  const user = await getUser();
  if (!user) redirect("/login");
  const seat = await clubSeat(user.id);
  if (!seat) redirect("/register");
  if (!seat.areas.includes(area)) redirect("/dashboard");
  return seat;
}
