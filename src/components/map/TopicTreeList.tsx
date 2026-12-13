"use client";
import Link from "next/link";
import type { DomainRow, SubtopicRow, TopicRow } from "@/types/database";
import type { MapState } from "./types";

interface Props {
  state: MapState;
  onDomain: (d: DomainRow) => void;
  onTopic: (t: TopicRow) => void;
  onSubtopic: (s: SubtopicRow) => void;
}

/** List-view equivalent of the map: the same three tiers as nested lists of buttons. */
export function TopicTreeList({ state, onDomain, onTopic, onSubtopic }: Props) {
  return (
    <ul aria-label="Cybersecurity domains" className="space-y-1">
      {state.domains.map((d) => {
        const open = state.expandedDomain === d.id;
        return (
          <li key={d.id}>
            <button
              type="button"
              aria-expanded={open}
              data-kind="domain"
              className="w-full rounded px-2 py-1 text-left hover:bg-white/5"
              onClick={() => onDomain(d)}
            >
              <span aria-hidden="true">{open ? "▾" : "▸"}</span> {d.name}{" "}
              <span className="text-xs text-[var(--muted)]">({d.topic_count} topics)</span>
            </button>
            {open && (
              <ul className="ml-6 space-y-1" aria-label={`Topics in ${d.name}`}>
                {(state.topicsByDomain[d.id] ?? []).map((t) => {
                  const topicOpen = state.expandedTopic === t.id;
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        aria-expanded={topicOpen}
                        data-kind="topic"
                        className="rounded px-2 py-1 text-left hover:bg-white/5"
                        onClick={() => onTopic(t)}
                      >
                        <span aria-hidden="true">{topicOpen ? "▾" : "▸"}</span> {t.name}
                      </button>{" "}
                      <Link href={`/topics/${t.id}`} className="text-xs underline">
                        {t.resource_count} resources
                      </Link>
                      {topicOpen && (
                        <ul className="ml-6" aria-label={`Subtopics in ${t.name}`}>
                          {(state.subtopicsByTopic[t.id] ?? []).map((s) => (
                            <li key={s.id}>
                              <button
                                type="button"
                                data-kind="subtopic"
                                className="rounded px-2 py-1 text-left text-sm hover:bg-white/5"
                                onClick={() => onSubtopic(s)}
                              >
                                {s.name}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
