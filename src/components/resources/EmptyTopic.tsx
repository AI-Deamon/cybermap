import Link from "next/link";

/** FR-020: topics stay visible with no resources and invite a submission. */
export function EmptyTopic({ topicId, filtered }: { topicId: string; filtered?: boolean }) {
  return (
    <div className="rounded-lg border border-dashed border-white/20 p-6 text-center">
      <p className="font-semibold">
        {filtered ? "No resources match these filters." : "No verified resources yet."}
      </p>
      <p className="mt-2 text-sm text-[var(--muted)]">
        Know a good free resource for this topic?{" "}
        <Link href={`/submit?topic_id=${topicId}`} className="underline">
          Submit a resource
        </Link>{" "}
        (you&apos;ll be asked to sign in with GitHub).
      </p>
    </div>
  );
}
