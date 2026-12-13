"use client";
import { usePathname } from "next/navigation";
import { useId, useRef, useState } from "react";
import { SafeLink } from "@/components/ui/SafeLink";

interface Answer {
  response_text: string;
  resources: { id: string; title: string; url: string }[];
}
type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "answer"; answer: Answer }
  | { kind: "unavailable" };

const CLIENT_TIMEOUT_MS = 10_000; // matches the server timeout (FR-023)
const TOPIC_PATH = /^\/topics\/([0-9a-f-]{36})$/i;

/** Floating learning assistant (FR-004, FR-021–FR-023). */
export function AssistantPanel() {
  const pathname = usePathname();
  const topicContext = pathname.match(TOPIC_PATH)?.[1] ?? null;
  const id = useId();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<State>({ kind: "idle" });
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) {
      setError("Type a question first.");
      inputRef.current?.focus();
      return; // FR-021: never sent
    }
    setError(null);
    setState({ kind: "loading" });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
    try {
      const res = await fetch("/api/ai-query", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query_text: q, topic_context: topicContext }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(String(res.status));
      setState({ kind: "answer", answer: await res.json() });
    } catch {
      setState({ kind: "unavailable" });
    } finally {
      clearTimeout(timer);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {open ? (
        <section
          role="dialog"
          aria-labelledby={`${id}-title`}
          className="w-[22rem] max-w-[calc(100vw-2rem)] rounded-lg border border-white/20 bg-[var(--panel)] p-4 shadow-xl"
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        >
          <div className="flex items-center justify-between">
            <h2 id={`${id}-title`} className="font-semibold">
              Ask the learning assistant
            </h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="px-2"
            >
              ✕
            </button>
          </div>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Questions are sent to a third-party AI service and stored without any account or IP
            details for 90 days.
          </p>
          <form onSubmit={submit} className="mt-3" noValidate>
            <label htmlFor={`${id}-q`} className="sr-only">
              Your question
            </label>
            <textarea
              id={`${id}-q`}
              ref={inputRef}
              rows={3}
              maxLength={1000}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-err` : undefined}
              placeholder="e.g. How does XSS work?"
              className="w-full rounded border border-white/20 bg-[var(--bg)] p-2 text-sm"
            />
            {error && (
              <p id={`${id}-err`} role="alert" className="text-sm text-[var(--warn)]">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={state.kind === "loading"}
              className="mt-2 rounded bg-[var(--accent)] px-3 py-1 text-sm font-semibold text-black disabled:opacity-60"
            >
              {state.kind === "loading" ? "Thinking…" : "Ask"}
            </button>
          </form>
          <div aria-live="polite" className="mt-3 text-sm">
            {state.kind === "unavailable" && (
              <p role="status">
                Assistant unavailable right now.{" "}
                <a href="/map" className="underline">
                  Browse the map
                </a>{" "}
                or use the search box at the top of the page.
              </p>
            )}
            {state.kind === "answer" && (
              <>
                <p className="whitespace-pre-line">{state.answer.response_text}</p>
                {state.answer.resources.length > 0 && (
                  <ul className="mt-2 list-disc pl-5">
                    {state.answer.resources.map((r) => (
                      <li key={r.id}>
                        <SafeLink href={r.url} className="underline">
                          {r.title}
                        </SafeLink>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full bg-[var(--accent)] px-4 py-2 font-semibold text-black shadow-lg"
        >
          Ask the assistant
        </button>
      )}
    </div>
  );
}
