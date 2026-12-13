import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { SubmitForm } from "./SubmitForm";

export const metadata = { title: "Submit a resource · CyberMap" };
export const dynamic = "force-dynamic";

export default async function SubmitPage({
  searchParams,
}: {
  searchParams: Promise<{ topic_id?: string }>;
}) {
  const { topic_id } = await searchParams;
  const user = await getSessionUser().catch(() => null);
  if (!user)
    redirect(
      `/sign-in?next=${encodeURIComponent(`/submit${topic_id ? `?topic_id=${topic_id}` : ""}`)}`,
    );
  const db = await getDb();
  const topics = await db.query<{ id: string; name: string; domain: string }>(
    `select t.id, t.name, d.name as domain from topics t join domains d on d.id = t.domain_id order by d.sort_order, t.name`,
  );
  return (
    <section className="mx-auto max-w-2xl px-6 py-8">
      <h1 className="text-3xl font-bold">Submit a resource</h1>
      <p className="mt-2 mb-6 text-[var(--muted)]">
        A reviewer checks every submission before it appears on the map.
      </p>
      <SubmitForm
        topics={topics}
        defaultTopic={topics.some((t) => t.id === topic_id) ? topic_id : undefined}
      />
    </section>
  );
}
