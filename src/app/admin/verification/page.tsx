import { ApiButton } from "@/components/ui/ApiButton";
import { SafeLink } from "@/components/ui/SafeLink";
import { SafeText } from "@/components/ui/SafeText";
import { requirePageRole } from "@/lib/auth/page-guard";
import { getDb } from "@/lib/db";
import { listReverificationDue } from "@/lib/jobs/reverification-due";

export const metadata = { title: "Verification · CyberMap" };

interface Item {
  kind: "resource" | "contribution_project";
  id: string;
  title: string;
  url: string;
  status: string;
  last_verified: string | null;
}

function Actions({ item }: { item: Item }) {
  const base =
    item.kind === "resource"
      ? `/api/resources/${item.id}`
      : `/api/contribution-projects/${item.id}`;
  return (
    <span className="flex flex-wrap gap-2">
      <ApiButton url={`${base}/verify`} label="Verified OK" body={{ result: "pass" }} />
      <ApiButton url={`${base}/verify`} label="Needs update" body={{ result: "needs_update" }} />
      {item.kind === "resource" && (
        <ApiButton
          url={base}
          method="DELETE"
          label="Archive"
          confirm="Archive this resource? It leaves the map but keeps its history."
        />
      )}
    </span>
  );
}

function List({ items, empty }: { items: Item[]; empty: string }) {
  if (items.length === 0) return <p className="text-[var(--muted)]">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={`${i.kind}-${i.id}`} className="rounded-lg bg-[var(--panel)] p-3">
          <p className="font-semibold">
            <SafeLink href={i.url} className="underline">
              <SafeText text={i.title} />
            </SafeLink>
          </p>
          <p className="text-xs text-[var(--muted)]">
            {i.kind.replace("_", " ")} · {i.status} · last verified {i.last_verified ?? "never"}
          </p>
          <div className="mt-2">
            <Actions item={i} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function VerificationPage() {
  await requirePageRole("maintainer", "/admin/verification");
  const db = await getDb();
  const [due, flagged, drafts, [lastRun]] = await Promise.all([
    listReverificationDue(db),
    db.query<Item>(`select 'resource' as kind, id, title, url, status, last_verified::text from resources where status = 'flagged'
                    union all select 'contribution_project', id, name, repo_url, status, last_verified::text from contribution_projects where status = 'flagged'
                    order by title`),
    db.query<Item>(`select 'resource' as kind, id, title, url, status, last_verified::text from resources where status = 'draft'
                    union all select 'contribution_project', id, name, repo_url, status, last_verified::text from contribution_projects where status = 'draft'
                    order by title`),
    db.query<{ created_at: string; after: Record<string, unknown> }>(
      `select created_at::text, after from audit_logs where action = 'job.daily_run' order by created_at desc limit 1`,
    ),
  ]);
  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Verification</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {lastRun ? (
            <>
              Last daily job {lastRun.created_at.slice(0, 16)}:{" "}
              {Object.entries(lastRun.after)
                .filter(([k]) => k !== "errors")
                .map(([k, v]) => `${k} ${v}`)
                .join(", ")}
            </>
          ) : (
            "The daily job hasn't run yet."
          )}
        </p>
      </div>
      <section aria-labelledby="flagged">
        <h2 id="flagged" className="mb-2 text-lg font-semibold">
          Flagged ({flagged.length})
        </h2>
        <List items={flagged} empty="Nothing flagged." />
      </section>
      <section aria-labelledby="due">
        <h2 id="due" className="mb-2 text-lg font-semibold">
          Due for reverification, over 92 days ({due.length})
        </h2>
        <List items={due} empty="Everything was verified recently." />
      </section>
      <section aria-labelledby="drafts">
        <h2 id="drafts" className="mb-2 text-lg font-semibold">
          Drafts awaiting first verification ({drafts.length})
        </h2>
        <List items={drafts} empty="No drafts." />
      </section>
    </section>
  );
}
