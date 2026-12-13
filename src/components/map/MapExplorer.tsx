"use client";
import Link from "next/link";
import { useState } from "react";
import type { DomainRow } from "@/types/database";
import { TopicMap } from "./TopicMap";
import { TopicTreeList } from "./TopicTreeList";
import { useMapData } from "./useMapData";

export function MapExplorer({ domains }: { domains: DomainRow[] }) {
  const [view, setView] = useState<"map" | "list">("map");
  const { state, error, loading, toggleDomain, toggleTopic, selectSubtopic, collapse } =
    useMapData(domains);
  const sel = state.selected;
  const children =
    sel?.kind === "domain"
      ? (state.topicsByDomain[sel.id] ?? []).map((t) => t.name)
      : sel?.kind === "topic"
        ? (state.subtopicsByTopic[sel.id] ?? []).map((s) => s.name)
        : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <div role="group" aria-label="View" className="mb-3 flex gap-2">
          {(["map", "list"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`rounded px-3 py-1 text-sm ${view === v ? "bg-[var(--accent)] text-black" : "border border-white/20"}`}
            >
              {v === "map" ? "Map view" : "List view"}
            </button>
          ))}
          <span aria-live="polite" className="ml-2 self-center text-sm text-[var(--muted)]">
            {loading ? "Loading…" : ""}
          </span>
        </div>
        {error && (
          <p role="alert" className="mb-3 text-[var(--warn)]">
            {error}
          </p>
        )}
        {view === "map" ? (
          <TopicMap
            state={state}
            onDomain={toggleDomain}
            onTopic={toggleTopic}
            onSubtopic={selectSubtopic}
            onCollapse={collapse}
          />
        ) : (
          <TopicTreeList
            state={state}
            onDomain={toggleDomain}
            onTopic={toggleTopic}
            onSubtopic={selectSubtopic}
          />
        )}
      </div>
      <aside
        aria-label="Selected item"
        aria-live="polite"
        className="rounded-lg bg-[var(--panel)] p-4"
      >
        {sel ? (
          <>
            <p className="text-xs uppercase text-[var(--muted)]">{sel.kind}</p>
            <h2 className="mt-1 text-xl font-semibold">{sel.name}</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">{sel.description}</p>
            {sel.kind === "topic" && (
              <Link
                href={`/topics/${sel.id}`}
                className="mt-4 inline-block rounded bg-[var(--accent)] px-3 py-1 font-semibold text-black"
              >
                View resources
              </Link>
            )}
            {sel.kind === "subtopic" && sel.parentId && (
              <Link href={`/topics/${sel.parentId}`} className="mt-4 inline-block underline">
                Resources for this topic
              </Link>
            )}
            {children.length > 0 && (
              <>
                <h3 className="mt-4 text-sm font-semibold">
                  {sel.kind === "domain" ? "Topics" : "Subtopics"}
                </h3>
                <ul className="mt-1 list-disc pl-5 text-sm">
                  {children.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </>
            )}
          </>
        ) : (
          <p className="text-sm text-[var(--muted)]">
            Select a domain to see its topics, then a topic to see its subtopics.
          </p>
        )}
      </aside>
    </div>
  );
}
