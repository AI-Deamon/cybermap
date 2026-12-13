import Link from "next/link";
import { ProjectCard } from "@/components/contribute/ProjectCard";
import { listPublishedProjects } from "@/lib/db/contribution-projects";
import { DIFFICULTIES, type Difficulty } from "@/types/database";

export const metadata = { title: "Contribute · CyberMap" };
export const dynamic = "force-dynamic";

export default async function ContributePage({
  searchParams,
}: {
  searchParams: Promise<{ difficulty?: string }>;
}) {
  const { difficulty } = await searchParams;
  const active = (DIFFICULTIES as readonly string[]).includes(difficulty ?? "")
    ? (difficulty as Difficulty)
    : undefined;
  const projects = await listPublishedProjects(active);
  return (
    <section className="mx-auto max-w-4xl px-6 py-8">
      <h1 className="text-3xl font-bold">Contribute to open-source security</h1>
      <p className="mt-2 text-[var(--muted)]">
        Projects that welcome newcomers, checked by CyberMap maintainers. Start with a beginner
        project.
      </p>
      <nav aria-label="Filter by difficulty" className="mt-4 flex gap-2 text-sm">
        {[undefined, ...DIFFICULTIES].map((d) => (
          <Link
            key={d ?? "all"}
            href={d ? `/contribute?difficulty=${d}` : "/contribute"}
            aria-current={active === d ? "page" : undefined}
            className={`rounded px-3 py-1 ${active === d ? "bg-[var(--accent)] text-black" : "border border-white/20"}`}
          >
            {d ? d[0]!.toUpperCase() + d.slice(1) : "All"}
          </Link>
        ))}
      </nav>
      <div className="mt-6 space-y-4">
        {projects.length === 0 ? (
          <p className="text-[var(--muted)]">No projects at this level yet.</p>
        ) : (
          projects.map((p) => <ProjectCard key={p.id} project={p} />)
        )}
      </div>
    </section>
  );
}
