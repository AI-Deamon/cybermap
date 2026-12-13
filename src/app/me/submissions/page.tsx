import { redirect } from "next/navigation";
import { SafeText } from "@/components/ui/SafeText";
import { getSessionUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

export const metadata = { title: "My submissions · CyberMap" };
export const dynamic = "force-dynamic";

export default async function MySubmissions() {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/sign-in?next=/me/submissions");
  const db = await getDb();
  const rows = await db.query<{
    id: string;
    title: string;
    url: string;
    status: string;
    review_notes: string | null;
    submitted_at: string;
  }>(
    `select id, title, url, status, review_notes, submitted_at::text from submissions where submitter = $1 order by submitted_at desc`,
    [user.id],
  );
  return (
    <section className="mx-auto max-w-3xl px-6 py-8">
      <h1 className="text-3xl font-bold">My submissions</h1>
      {rows.length === 0 ? (
        <p className="mt-4 text-[var(--muted)]">You haven&apos;t submitted anything yet.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((s) => (
            <li key={s.id} className="rounded-lg bg-[var(--panel)] p-4">
              <p className="font-semibold">
                <SafeText text={s.title} />
              </p>
              <p className="text-xs text-[var(--muted)] break-all">
                <SafeText text={s.url} />
              </p>
              <p className="mt-2 text-sm">
                Status: <strong>{s.status}</strong>
              </p>
              {s.review_notes && (
                <p className="mt-1 text-sm">
                  Reviewer notes: <SafeText text={s.review_notes} />
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
