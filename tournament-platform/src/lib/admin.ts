import "server-only";
import { getUser } from "@/lib/auth";

/** Platform admins are the comma-separated emails in ADMIN_EMAILS. */
export async function requireAdmin() {
  const user = await getUser();
  const list = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return user && list.includes(user.email.toLowerCase()) ? user : null;
}
