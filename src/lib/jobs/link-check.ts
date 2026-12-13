import { writeAudit } from "@/lib/audit/write";
import type { Db } from "@/lib/db/types";
import { log } from "@/lib/log";
import { safeFetch, type SafeFetchResult } from "@/lib/security/safe-fetch";

export const FLAG_AFTER_FAILURES = 3;

export interface CheckState {
  status: string;
  consecutive_check_failures: number;
}

/** Pure state transition for one check (FR-006): pass resets; the 3rd consecutive fail flags. */
export function nextCheckState(prev: CheckState, ok: boolean) {
  if (ok)
    return {
      status: prev.status,
      consecutive_check_failures: 0,
      last_check_result: "pass" as const,
      flag: false,
    };
  const failures = prev.consecutive_check_failures + 1;
  const flag = failures >= FLAG_AFTER_FAILURES && prev.status === "published";
  return {
    status: flag ? "flagged" : prev.status,
    consecutive_check_failures: failures,
    last_check_result: "fail" as const,
    flag,
  };
}

type Kind = "resource" | "contribution_project";
interface Item {
  kind: Kind;
  id: string;
  url: string;
  status: string;
  consecutive_check_failures: number;
}

export interface LinkCheckSummary {
  checked: number;
  failed: number;
  flagged: number;
  remaining: boolean;
}

export interface LinkCheckOptions {
  budgetMs: number;
  concurrency?: number;
  batchSize?: number;
  fetcher?: (url: string) => Promise<Pick<SafeFetchResult, "ok" | "status" | "error">>;
  now?: () => number;
}

async function applyResult(db: Db, item: Item, ok: boolean, detail: string): Promise<boolean> {
  const table = item.kind === "resource" ? "resources" : "contribution_projects";
  const fk = item.kind === "resource" ? "resource_id" : "contribution_project_id";
  return db.transaction(async (tx) => {
    const [cur] = await tx.query<CheckState>(
      `select status, consecutive_check_failures from ${table} where id = $1 for update`,
      [item.id],
    );
    if (!cur) return false;
    const next = nextCheckState(cur, ok);
    await tx.query(
      `update ${table} set status = $2, consecutive_check_failures = $3, last_check_result = $4, last_checked = now() where id = $1`,
      [item.id, next.status, next.consecutive_check_failures, next.last_check_result],
    );
    await tx.query(
      `insert into verification_history (${fk}, source, result, notes) values ($1, 'automated', $2, $3)`,
      [item.id, ok ? "pass" : "fail", detail],
    );
    if (next.flag) {
      await writeAudit(tx, {
        actor: null,
        action: `${item.kind}.flag`,
        targetType: item.kind,
        targetId: item.id,
        before: { status: cur.status },
        after: { status: "flagged" },
        reason: `Link check failed ${next.consecutive_check_failures} times in a row (${detail})`,
      });
    }
    return next.flag;
  });
}

/**
 * Checks published resources and projects, oldest last_checked first, 10 at a time, until the
 * time budget runs out. Items not reached keep their old last_checked and go first next run.
 */
export async function runLinkCheck(db: Db, opts: LinkCheckOptions): Promise<LinkCheckSummary> {
  const now = opts.now ?? Date.now;
  const deadline = now() + opts.budgetMs;
  const concurrency = opts.concurrency ?? 10;
  const fetcher = opts.fetcher ?? ((url: string) => safeFetch(url));
  const summary: LinkCheckSummary = { checked: 0, failed: 0, flagged: 0, remaining: false };
  const seen = new Set<string>();

  while (now() < deadline) {
    const batch = await db.query<Item>(
      `select * from (
         select 'resource' as kind, id, url, status, consecutive_check_failures, last_checked from resources where status = 'published'
         union all
         select 'contribution_project', id, repo_url, status, consecutive_check_failures, last_checked from contribution_projects where status = 'published'
       ) items order by last_checked asc nulls first, id limit $1`,
      [opts.batchSize ?? 50],
    );
    const todo = batch.filter((i) => !seen.has(i.id));
    if (todo.length === 0) break;
    for (let i = 0; i < todo.length && now() < deadline; i += concurrency) {
      const chunk = todo.slice(i, i + concurrency);
      await Promise.all(
        chunk.map(async (item) => {
          seen.add(item.id);
          const res = await fetcher(item.url).catch(() => ({
            ok: false,
            status: null,
            error: "network" as const,
          }));
          const detail = res.ok ? `HTTP ${res.status}` : (res.error ?? `HTTP ${res.status}`);
          try {
            const flagged = await applyResult(db, item, res.ok, detail);
            summary.checked++;
            if (!res.ok) summary.failed++;
            if (flagged) summary.flagged++;
          } catch (err) {
            log("error", "link_check.apply_failed", { id: item.id, message: String(err) });
          }
        }),
      );
    }
  }
  const [left] = await db.query<{ n: number }>(
    `select count(*)::int as n from (select id from resources where status = 'published'
      union all select id from contribution_projects where status = 'published') x`,
  );
  summary.remaining = left!.n > seen.size;
  return summary;
}
