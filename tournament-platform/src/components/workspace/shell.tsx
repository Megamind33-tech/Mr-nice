import { redirect } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { MkLogo } from "@/components/marketing";
import { getUser } from "@/lib/auth";
import { myWorkspaces, type Workspace } from "@/lib/brand-data";
import { unreadCount } from "@/lib/notify";
import { requireAdmin } from "@/lib/admin";
import { Frame, type NavGroup } from "./frame";

/**
 * The app frame for every signed-in workspace (sponsor, association, club, player, fan): a sidebar with the
 * workspace's own menu and a switcher between the user's workspaces. Public pages keep the marketing header.
 */
export async function WorkspaceShell({ current, nav, children }: { current: Workspace; nav: NavGroup[]; children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const [own, unread, admin] = await Promise.all([myWorkspaces(user.id), unreadCount(user.id), requireAdmin()]);
  const spaces: Workspace[] = admin ? [...own, { kind: "admin", name: "GSN admin", href: "/admin", sub: "Platform" }] : own;
  return (
    <Frame logo={<MkLogo className="text-lg" />} current={current} spaces={spaces} nav={nav} email={user.email} unread={unread} logout={logout}>
      {children}
    </Frame>
  );
}
