import { RoleSelect } from "@/components/admin/RoleSelect";
import { requirePageRole } from "@/lib/auth/page-guard";
import { getDb } from "@/lib/db";
import type { RoleName } from "@/types/database";

export const metadata = { title: "Users · CyberMap" };

export default async function UsersPage() {
  await requirePageRole("administrator", "/admin/users");
  const db = await getDb();
  const users = await db.query<{
    id: string;
    github_username: string | null;
    role: RoleName;
    created_at: string;
  }>(
    `select u.id, u.github_username, r.name as role, u.created_at::text from users u join roles r on r.id = u.role_id
      order by r.rank desc, u.github_username`,
  );
  return (
    <section>
      <h1 className="text-2xl font-bold">Users and roles</h1>
      <p className="mt-1 text-sm text-[var(--muted)]">
        Every change is audited. The last administrator can&apos;t be removed.
      </p>
      <table className="mt-4 w-full text-left text-sm">
        <thead>
          <tr className="border-b border-white/10">
            <th className="p-2">User</th>
            <th className="p-2">Role</th>
            <th className="p-2">Joined</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-b border-white/5">
              <td className="p-2">@{u.github_username ?? "unknown"}</td>
              <td className="p-2">
                <RoleSelect userId={u.id} role={u.role} username={u.github_username ?? "unknown"} />
              </td>
              <td className="p-2">{u.created_at.slice(0, 10)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
