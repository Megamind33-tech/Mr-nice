import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { addStaff, removeStaff } from "@/app/actions/staff";
import { ActButton, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { clubForUser, clubStaffList, STAFF_ROLES, type StaffRole } from "@/lib/club-studio";
import { getDb, schema as S } from "@/db";
import { eq } from "drizzle-orm";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Staff | ${BRAND.name}` };

export default async function Staff() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const { club } = ctx;
  const [staff, [owner]] = await Promise.all([clubStaffList(club.id), (await getDb()).select({ email: S.users.email }).from(S.users).where(eq(S.users.id, club.ownerId))]);
  return (
    <>
      <PageHead title="Staff" sub="People who help run the club. Each role opens only its own part of the studio: a coach sees the squad and results, never the club's money. Admins can do everything the owner can." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel pad={false} title={`Team (${staff.length + 1})`}>
          <ul className="divide-y divide-black/5">
            <li className="flex items-center justify-between gap-3 px-4 py-3 text-sm"><span><span className="block font-medium">{owner?.email}</span><span className="text-xs text-black/55">Owner</span></span></li>
            {staff.map((s) => (
              <li key={s.userId + s.role} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0"><span className="block truncate font-medium">{s.email}</span><span className="text-xs text-black/55">{STAFF_ROLES[s.role as StaffRole]?.split(":")[0] ?? s.role} · since {s.since.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span></span>
                <ActButton act={removeStaff.bind(null, s.userId, s.role)} confirm={`Remove ${s.email} as ${s.role.replace("_", " ")}?`} className="text-xs text-black/55 underline hover:text-red-700">Remove</ActButton>
              </li>))}
          </ul>
        </Panel>
        <Panel title="Add someone" className="self-start">
          <WsForm action={addStaff} submit="Add to staff" saved="Added. They see the club in their workspace switcher, with only the areas their role covers.">
            <WsField label="Their email" name="email" type="email" required hint="They need an account already." />
            <WsSelect label="Role" name="role" options={Object.entries(STAFF_ROLES)} defaultValue="media" />
          </WsForm>
        </Panel>
      </div>
    </>
  );
}
