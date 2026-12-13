import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EmptyTopic } from "@/components/resources/EmptyTopic";
import { ResourceCard } from "@/components/resources/ResourceCard";
import { ResourceFilters as FiltersUI } from "@/components/resources/ResourceFilters";
import { getTopicDetail } from "@/lib/db/resources";
import { uuid } from "@/lib/validation/common";
import { ResourceFilters } from "@/lib/validation/resources";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

export async function generateMetadata({ params }: Props) {
  const id = uuid.safeParse((await params).id);
  const detail = id.success ? await getTopicDetail(id.data) : null;
  return { title: detail ? `${detail.topic.name} · CyberMap` : "Topic · CyberMap" };
}

export default async function TopicPage({ params, searchParams }: Props) {
  const id = uuid.safeParse((await params).id);
  if (!id.success) notFound();
  const parsed = ResourceFilters.omit({ topic_id: true }).safeParse(await searchParams);
  const filters = parsed.success ? parsed.data : {};
  const detail = await getTopicDetail(id.data, filters);
  if (!detail) notFound();
  const { topic, prerequisites, subtopics, resources } = detail;
  const filtered = Object.values(filters).some(Boolean);

  return (
    <section className="mx-auto max-w-4xl px-6 py-8">
      <nav aria-label="Breadcrumb" className="text-sm text-[var(--muted)]">
        <Link href="/map" className="underline">
          Map
        </Link>{" "}
        / {topic.domain.name}
      </nav>
      <h1 className="mt-2 text-3xl font-bold">{topic.name}</h1>
      <p className="mt-2 text-[var(--muted)]">{topic.description}</p>

      {prerequisites.length > 0 && (
        <p className="mt-4 text-sm">
          <span className="font-semibold">Learn first: </span>
          {prerequisites.map((p, i) => (
            <span key={p.id}>
              {i > 0 && ", "}
              <Link href={`/topics/${p.id}`} className="underline">
                {p.name}
              </Link>
            </span>
          ))}
        </p>
      )}

      {subtopics.length > 0 && (
        <section aria-labelledby="subtopics" className="mt-6">
          <h2 id="subtopics" className="text-lg font-semibold">
            Subtopics
          </h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {subtopics.map((s) => (
              <li
                key={s.id}
                className="rounded-full border border-white/20 px-3 py-1 text-sm"
                title={s.description}
              >
                {s.name}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="resources" className="mt-8">
        <h2 id="resources" className="text-lg font-semibold">
          Free resources <span className="text-sm text-[var(--muted)]">({resources.length})</span>
        </h2>
        <div className="mt-3">
          <Suspense>
            <FiltersUI />
          </Suspense>
        </div>
        <div className="mt-4 space-y-4">
          {resources.length === 0 ? (
            <EmptyTopic topicId={topic.id} filtered={filtered} />
          ) : (
            resources.map((r) => <ResourceCard key={r.id} resource={r} />)
          )}
        </div>
      </section>
    </section>
  );
}
