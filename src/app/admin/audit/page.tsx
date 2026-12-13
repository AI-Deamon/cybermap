import { requirePageRole } from "@/lib/auth/page-guard";
import { getDb } from "@/lib/db";

export const metadata = { title: "Audit log · CyberMap" };

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePageRole("maintainer", "/admin/audit");
  const page = Math.max(0, Number((await searchParams).page) || 0);
  const db = await getDb();
  const rows = await db.query<{
    id: string;
    created_at: string;
    actor: string | null;
    action: string;
    target_type: string;
    target_id: string | null;
    before: unknown;
    after: unknown;
    reason: string | null;
  }>(
    `select a.id, a.created_at::text, u.github_username as actor, a.action, a.target_type, a.target_id, a.before, a.after, a.reason
       from audit_logs a left join users u on u.id = a.actor order by a.created_at desc limit 50 offset $1`,
    [page * 50],
  );
  return (
    <section>
      <h1 className="text-2xl font-bold">Audit log</h1>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Most recent changes first</caption>
          <thead>
            <tr className="border-b border-white/10">
              <th className="p-2">When</th>
              <th className="p-2">Who</th>
              <th className="p-2">Action</th>
              <th className="p-2">Target</th>
              <th className="p-2">Change</th>
              <th className="p-2">Reason</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-white/5 align-top">
                <td className="p-2 whitespace-nowrap">{r.created_at.slice(0, 19)}</td>
                <td className="p-2">{r.actor ? `@${r.actor}` : "system"}</td>
                <td className="p-2 font-mono">{r.action}</td>
                <td className="p-2 font-mono text-xs">
                  {r.target_type}
                  {r.target_id ? ` ${r.target_id.slice(0, 8)}` : ""}
                </td>
                <td className="p-2 font-mono text-xs">
                  {r.before ? JSON.stringify(r.before) : ""} →{" "}
                  {r.after ? JSON.stringify(r.after) : ""}
                </td>
                <td className="p-2">{r.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav aria-label="Pages" className="mt-4 flex gap-4 text-sm">
        {page > 0 && (
          <a href={`?page=${page - 1}`} className="underline">
            Newer
          </a>
        )}
        {rows.length === 50 && (
          <a href={`?page=${page + 1}`} className="underline">
            Older
          </a>
        )}
      </nav>
    </section>
  );
}
