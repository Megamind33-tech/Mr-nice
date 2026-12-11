import "server-only";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getClubByOwner } from "@/lib/data";

/** Resolves the signed-in user's club or redirects. Used by every server action that changes club data. */
export async function requireClub() {
  const user = await getUser();
  if (!user) redirect("/login");
  const club = await getClubByOwner(user.id);
  if (!club) redirect("/register");
  return club;
}
