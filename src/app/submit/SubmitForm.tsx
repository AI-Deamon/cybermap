"use client";
import Link from "next/link";
import { useState } from "react";
import {
  ACCESS_REQUIREMENTS,
  FREE_ACCESS_STATUSES,
  RESOURCE_TYPES,
  SKILL_LEVELS,
} from "@/types/database";
import { ACCESS_LABEL, titleCase } from "@/components/resources/labels";

interface TopicOption {
  id: string;
  name: string;
  domain: string;
}

const input = "mt-1 w-full rounded border border-white/20 bg-[var(--bg)] px-2 py-1";

export function SubmitForm({
  topics,
  defaultTopic,
}: {
  topics: TopicOption[];
  defaultTopic?: string;
}) {
  const [state, setState] = useState<
    | { kind: "form" | "sending" }
    | { kind: "done"; position: number }
    | { kind: "error"; message: string }
  >({ kind: "form" });

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!data.topic_id) delete data.topic_id;
    setState({ kind: "sending" });
    const res = await fetch("/api/submissions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 201) setState({ kind: "done", position: body.review_queue_position });
    else if (res.status === 409)
      setState({
        kind: "error",
        message: "That URL is already in CyberMap or waiting for review.",
      });
    else if (res.status === 422)
      setState({
        kind: "error",
        message: `Please check the form: ${(body.details ?? []).map((d: { path: string[]; message: string }) => `${d.path.join(".")}: ${d.message}`).join("; ")}`,
      });
    else setState({ kind: "error", message: "Something went wrong. Please try again." });
  };

  if (state.kind === "done") {
    return (
      <div role="status" className="rounded-lg bg-[var(--panel)] p-6">
        <p className="font-semibold">
          Thanks! Your submission is in the review queue (position {state.position}).
        </p>
        <p className="mt-2 text-sm">
          Track it on{" "}
          <Link href="/me/submissions" className="underline">
            My submissions
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        Title
        <input name="title" required maxLength={200} className={input} />
      </label>
      <label className="block">
        URL
        <input name="url" type="url" required placeholder="https://" className={input} />
      </label>
      <label className="block">
        What is it?
        <textarea name="description" rows={3} maxLength={2000} className={input} />
      </label>
      <label className="block">
        What will a learner get from it?
        <input name="learning_outcome" maxLength={500} className={input} />
      </label>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          Type
          <select name="resource_type" required className={input}>
            {RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {titleCase(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Skill level
          <select name="skill_level" required className={input}>
            {SKILL_LEVELS.map((t) => (
              <option key={t} value={t}>
                {titleCase(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Access
          <select name="access_requirements" className={input}>
            {ACCESS_REQUIREMENTS.map((t) => (
              <option key={t} value={t}>
                {titleCase(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Is it free?
          <select name="free_access_status" required className={input}>
            {FREE_ACCESS_STATUSES.map((t) => (
              <option key={t} value={t}>
                {ACCESS_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        Topic (suggestion)
        <select name="topic_id" defaultValue={defaultTopic ?? ""} className={input}>
          <option value="">Not sure</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.domain} › {t.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        Who made it? (author or organisation, required)
        <input name="citation" required maxLength={300} className={input} />
      </label>
      <p className="text-xs text-[var(--muted)]">
        Only free resources are published. Paid content is rejected.
      </p>
      {state.kind === "error" && (
        <p role="alert" className="text-[var(--warn)]">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={state.kind === "sending"}
        className="rounded bg-[var(--accent)] px-4 py-2 font-semibold text-black"
      >
        Submit for review
      </button>
    </form>
  );
}
