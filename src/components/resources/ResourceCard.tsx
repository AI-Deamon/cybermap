import Link from "next/link";
import type { ReactNode } from "react";
import type { ResourceRow } from "@/types/database";
import { SafeLink } from "@/components/ui/SafeLink";
import { SafeText } from "@/components/ui/SafeText";
import { ACCESS_LABEL, titleCase } from "./labels";
import { ReportDialog } from "./ReportDialog";

export function ResourceCard({
  resource: r,
  actions,
}: {
  resource: ResourceRow;
  actions?: ReactNode;
}) {
  const linkFailed = r.last_check_result === "fail";
  return (
    <article className="rounded-lg bg-[var(--panel)] p-4" aria-labelledby={`res-${r.id}`}>
      <h3 id={`res-${r.id}`} className="text-lg font-semibold">
        <SafeLink href={r.url} className="underline decoration-[var(--accent)] underline-offset-4">
          <SafeText text={r.title} />
        </SafeLink>
      </h3>
      <p className="mt-1 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
        <span>{titleCase(r.resource_type)}</span>·<span>{titleCase(r.skill_level)}</span>·
        <span>{ACCESS_LABEL[r.free_access_status]}</span>
        {r.access_requirements !== "none" && (
          <>
            ·<span>{titleCase(r.access_requirements)}</span>
          </>
        )}
      </p>
      {linkFailed && (
        <p
          role="status"
          className="mt-2 rounded border border-[var(--warn)] px-2 py-1 text-sm text-[var(--warn)]"
        >
          ⚠ Our latest automatic check couldn&apos;t reach this link. It may be temporarily down or
          moved.
        </p>
      )}
      <p className="mt-2">
        <SafeText text={r.description} />
      </p>
      {r.learning_outcome && (
        <p className="mt-2 text-sm">
          <span className="font-semibold">You&apos;ll learn: </span>
          <SafeText text={r.learning_outcome} />
        </p>
      )}
      {r.free_access_status !== "free" && (
        <p className="mt-2 text-xs text-[var(--muted)]">
          Access note: {ACCESS_LABEL[r.free_access_status]}. The learning content itself is free.
        </p>
      )}
      <footer className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
        <span>
          {r.last_verified ? (
            <>
              Verified by a maintainer on <time dateTime={r.last_verified}>{r.last_verified}</time>
            </>
          ) : (
            "Not yet verified"
          )}
        </span>
        {r.citation && (
          <span>
            · Source: <SafeText text={r.citation} />
          </span>
        )}
        <Link href={`/resources/${r.id}`} className="underline">
          Details
        </Link>
        {r.status === "published" && <ReportDialog resourceId={r.id} title={r.title} />}
        {actions}
      </footer>
    </article>
  );
}
