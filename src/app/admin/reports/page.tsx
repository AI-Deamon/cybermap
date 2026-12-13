import { ReportActions } from "@/components/admin/ReportActions";
import { SafeLink } from "@/components/ui/SafeLink";
import { SafeText } from "@/components/ui/SafeText";
import { getDb } from "@/lib/db";

export const metadata = { title: "Reports · CyberMap" };

export default async function ReportsQueue() {
  const db = await getDb();
  const reports = await db.query<{
    id: string;
    resource_title: string;
    resource_url: string;
    resource_status: string;
    reason: string;
    details: string | null;
    created_at: string;
    is_anonymous: boolean;
  }>(
    `select rr.id, r.title as resource_title, r.url as resource_url, r.status as resource_status, rr.reason, rr.details,
            rr.created_at::text, (rr.reporter is null) as is_anonymous
       from resource_reports rr join resources r on r.id = rr.resource_id where rr.status = 'open' order by rr.created_at`,
  );
  return (
    <section>
      <h1 className="text-2xl font-bold">
        Open reports <span className="text-base text-[var(--muted)]">({reports.length})</span>
      </h1>
      {reports.length === 0 && <p className="mt-4 text-[var(--muted)]">No open reports.</p>}
      <ul className="mt-4 space-y-4">
        {reports.map((r) => (
          <li key={r.id} className="rounded-lg bg-[var(--panel)] p-4">
            <p className="font-semibold">
              <SafeLink href={r.resource_url} className="underline">
                <SafeText text={r.resource_title} />
              </SafeLink>
              <span className="ml-2 text-xs text-[var(--muted)]">({r.resource_status})</span>
            </p>
            <p className="mt-1 text-sm">
              <strong>{r.reason}</strong>
              {r.details && (
                <>
                  {" "}
                  — <SafeText text={r.details} />
                </>
              )}
            </p>
            <p className="text-xs text-[var(--muted)]">
              {r.is_anonymous ? "Anonymous" : "Signed-in user"} · {r.created_at.slice(0, 16)}
            </p>
            <ReportActions id={r.id} />
          </li>
        ))}
      </ul>
    </section>
  );
}
