import Link from "next/link";
import { notFound } from "next/navigation";
import { ResourceCard } from "@/components/resources/ResourceCard";
import { getDb } from "@/lib/db";
import { getResource } from "@/lib/db/resources";
import { uuid } from "@/lib/validation/common";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function ResourcePage({ params }: Props) {
  const id = uuid.safeParse((await params).id);
  if (!id.success) notFound();
  const resource = await getResource(id.data);
  if (!resource) notFound();
  const db = await getDb();
  const topics = await db.query<{ id: string; name: string }>(
    `select t.id, t.name from resource_topics rt join topics t on t.id = rt.topic_id
      where rt.resource_id = $1 order by rt.is_primary desc, t.name`,
    [resource.id],
  );
  return (
    <section className="mx-auto max-w-3xl px-6 py-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-[var(--muted)]">
        <Link href="/map" className="underline">
          Map
        </Link>
      </nav>
      <h1 className="sr-only">{resource.title}</h1>
      <ResourceCard resource={resource} />
      {topics.length > 0 && (
        <p className="mt-4 text-sm">
          <span className="font-semibold">Topics: </span>
          {topics.map((t, i) => (
            <span key={t.id}>
              {i > 0 && ", "}
              <Link href={`/topics/${t.id}`} className="underline">
                {t.name}
              </Link>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
