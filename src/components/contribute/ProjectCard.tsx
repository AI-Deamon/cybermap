import type { ContributionProjectRow } from "@/types/database";
import { SafeLink } from "@/components/ui/SafeLink";
import { SafeText } from "@/components/ui/SafeText";

const BADGE = {
  beginner: "bg-emerald-400",
  intermediate: "bg-amber-300",
  advanced: "bg-rose-400",
} as const;

export function ProjectCard({ project: p }: { project: ContributionProjectRow }) {
  return (
    <article className="rounded-lg bg-[var(--panel)] p-4" aria-labelledby={`proj-${p.id}`}>
      <div className="flex items-start justify-between gap-3">
        <h2 id={`proj-${p.id}`} className="text-lg font-semibold">
          <SafeText text={p.name} />
        </h2>
        <span
          className={`rounded px-2 py-0.5 text-xs font-semibold text-black ${BADGE[p.difficulty]}`}
        >
          <span className="sr-only">Contribution difficulty: </span>
          {p.difficulty[0]!.toUpperCase() + p.difficulty.slice(1)}
        </span>
      </div>
      <p className="mt-2">
        <SafeText text={p.description} />
      </p>
      <p className="mt-3 flex flex-wrap gap-4 text-sm">
        {p.language && <span className="text-[var(--muted)]">{p.language}</span>}
        <SafeLink href={p.repo_url} className="underline">
          Repository
        </SafeLink>
        {p.contribution_guide_url && (
          <SafeLink href={p.contribution_guide_url} className="underline">
            How to contribute
          </SafeLink>
        )}
      </p>
    </article>
  );
}
