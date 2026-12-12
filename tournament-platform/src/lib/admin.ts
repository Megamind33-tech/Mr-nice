import "server-only";
import { getUser } from "@/lib/auth";

/** Platform admins are the comma-separated emails in ADMIN_EMAILS. */
export async function requireAdmin() {
  const user = await getUser();
  const list = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return user && list.includes(user.email.toLowerCase()) ? user : null;
}

/** Whether an email belongs to a platform admin (for showing sandbox payment providers to admins only). */
export function isAdminEmail(email: string) {
  return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}
