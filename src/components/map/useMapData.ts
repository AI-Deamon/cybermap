"use client";
import { useCallback, useState } from "react";
import type { DomainRow, SubtopicRow, TopicRow } from "@/types/database";
import type { MapNode, MapState } from "./types";

/** Shared state for the map and list views: lazy-loads topics and subtopics. */
export function useMapData(domains: DomainRow[]) {
  const [state, setState] = useState<MapState>({
    domains,
    topicsByDomain: {},
    subtopicsByTopic: {},
    expandedDomain: null,
    expandedTopic: null,
    selected: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async <T>(url: string, key: string): Promise<T[]> => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      return ((await res.json()) as Record<string, T[]>)[key] ?? [];
    } catch {
      setError("Couldn't load this part of the map. Please try again.");
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const toggleDomain = useCallback(
    async (d: DomainRow) => {
      const node: MapNode = {
        kind: "domain",
        id: d.id,
        name: d.name,
        description: d.description,
        parentId: null,
      };
      if (state.expandedDomain === d.id) {
        setState((s) => ({ ...s, expandedDomain: null, expandedTopic: null, selected: node }));
        return;
      }
      const topics =
        state.topicsByDomain[d.id] ??
        (await load<TopicRow>(`/api/topics?domain_id=${d.id}`, "topics"));
      setState((s) => ({
        ...s,
        topicsByDomain: { ...s.topicsByDomain, [d.id]: topics },
        expandedDomain: d.id,
        expandedTopic: null,
        selected: node,
      }));
    },
    [state.expandedDomain, state.topicsByDomain, load],
  );

  const toggleTopic = useCallback(
    async (t: TopicRow) => {
      const node: MapNode = {
        kind: "topic",
        id: t.id,
        name: t.name,
        description: t.description,
        parentId: t.domain_id,
      };
      if (state.expandedTopic === t.id) {
        setState((s) => ({ ...s, expandedTopic: null, selected: node }));
        return;
      }
      const subs =
        state.subtopicsByTopic[t.id] ??
        (await load<SubtopicRow>(`/api/subtopics?topic_id=${t.id}`, "subtopics"));
      setState((s) => ({
        ...s,
        subtopicsByTopic: { ...s.subtopicsByTopic, [t.id]: subs },
        expandedTopic: t.id,
        selected: node,
      }));
    },
    [state.expandedTopic, state.subtopicsByTopic, load],
  );

  const selectSubtopic = useCallback((s: SubtopicRow) => {
    setState((st) => ({
      ...st,
      selected: {
        kind: "subtopic",
        id: s.id,
        name: s.name,
        description: s.description,
        parentId: s.topic_id,
      },
    }));
  }, []);

  const collapse = useCallback(() => {
    setState((s) =>
      s.expandedTopic
        ? { ...s, expandedTopic: null }
        : { ...s, expandedDomain: null, expandedTopic: null },
    );
  }, []);

  return { state, error, loading, toggleDomain, toggleTopic, selectSubtopic, collapse };
}
