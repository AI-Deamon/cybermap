"use client";
import { useId, useState } from "react";
import { ApiButton } from "@/components/ui/ApiButton";

interface TopicOption {
  id: string;
  label: string;
}

/** Approve, or reject with required notes (FR-024). */
export function ReviewActions({
  id,
  topicId,
  topics,
}: {
  id: string;
  topicId: string | null;
  topics: TopicOption[];
}) {
  const uid = useId();
  const [notes, setNotes] = useState("");
  const [topic, setTopic] = useState(topicId ?? "");
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-3 space-y-2">
      <label className="block text-sm" htmlFor={`${uid}-topic`}>
        Topic
      </label>
      <select
        id={`${uid}-topic`}
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        className="w-full rounded border border-white/20 bg-[var(--bg)] px-2 py-1 text-sm"
      >
        <option value="">Choose a topic…</option>
        {topics.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </select>
      <label className="block text-sm" htmlFor={`${uid}-notes`}>
        Review notes (required to reject)
      </label>
      <textarea
        id={`${uid}-notes`}
        rows={2}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        className="w-full rounded border border-white/20 bg-[var(--bg)] p-2 text-sm"
      />
      {error && (
        <p role="alert" className="text-xs text-[var(--warn)]">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <ApiButton
          url={`/api/submissions/${id}/review`}
          label="Approve and publish"
          body={{ decision: "approve" }}
          getBody={() => ({
            ...(topic ? { topic_id: topic } : {}),
            ...(notes.trim() ? { review_notes: notes } : {}),
          })}
        />
        <ApiButton
          url={`/api/submissions/${id}/review`}
          label="Reject"
          body={{ decision: "reject" }}
          getBody={() => {
            if (!notes.trim()) {
              setError("Add notes explaining the rejection.");
              return null;
            }
            setError(null);
            return { review_notes: notes };
          }}
        />
      </div>
    </div>
  );
}
