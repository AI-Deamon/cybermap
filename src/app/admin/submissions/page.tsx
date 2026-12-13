import { ReviewActions } from "@/components/admin/ReviewActions";
import { ACCESS_LABEL } from "@/components/resources/labels";
import { SafeLink } from "@/components/ui/SafeLink";
import { SafeText } from "@/components/ui/SafeText";
import { getDb } from "@/lib/db";
import type { FreeAccessStatus } from "@/types/database";

export const metadata = { title: "Review queue · CyberMap" };

export default async function SubmissionQueue() {
  const db = await getDb();
  const [queue, topics] = await Promise.all([
    db.query<{
      id: string;
      title: string;
      url: string;
      description: string;
      resource_type: string;
      skill_level: string;
      free_access_status: FreeAccessStatus;
      citation: string;
      topic_id: string | null;
      submitter: string | null;
      submitted_at: string;
    }>(
      `select s.id, s.title, s.url, s.description, s.resource_type, s.skill_level, s.free_access_status, s.citation,
              s.topic_id, u.github_username as submitter, s.submitted_at::text
         from submissions s join users u on u.id = s.submitter where s.status = 'pending' order by s.submitted_at`,
    ),
    db.query<{ id: string; label: string }>(
      `select t.id, d.name || ' › ' || t.name as label from topics t join domains d on d.id = t.domain_id order by d.sort_order, t.name`,
    ),
  ]);
  return (
    <section>
      <h1 className="text-2xl font-bold">
        Review queue <span className="text-base text-[var(--muted)]">({queue.length})</span>
      </h1>
      {queue.length === 0 && (
        <p className="mt-4 text-[var(--muted)]">Nothing waiting for review.</p>
      )}
      <ul className="mt-4 space-y-4">
        {queue.map((s) => (
          <li
            key={s.id}
            className="rounded-lg bg-[var(--panel)] p-4"
            aria-label={`Submission: ${s.title}`}
          >
            <h2 className="font-semibold">
              <SafeLink href={s.url} className="underline">
                <SafeText text={s.title} />
              </SafeLink>
            </h2>
            <p className="text-xs text-[var(--muted)] break-all">
              <SafeText text={s.url} />
            </p>
            <p className="mt-2 text-sm">
              <SafeText text={s.description} />
            </p>
            <p className="mt-2 text-xs text-[var(--muted)]">
              {s.resource_type} · {s.skill_level} ·{" "}
              <strong
                className={
                  s.free_access_status === "paid" || s.free_access_status === "unknown"
                    ? "text-[var(--warn)]"
                    : ""
                }
              >
                {ACCESS_LABEL[s.free_access_status]}
              </strong>{" "}
              · by <SafeText text={s.citation} /> · submitted by @{s.submitter} on{" "}
              {s.submitted_at.slice(0, 10)}
            </p>
            <ReviewActions id={s.id} topicId={s.topic_id} topics={topics} />
          </li>
        ))}
      </ul>
    </section>
  );
}
