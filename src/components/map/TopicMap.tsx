"use client";
import { select, zoom, type ZoomBehavior } from "d3";
import { useEffect, useMemo, useRef } from "react";
import type { DomainRow, SubtopicRow, TopicRow } from "@/types/database";
import { CENTER, RINGS, SIZE, labelLines, placeArc, placeRing, type Placed } from "./layout";
import type { MapState } from "./types";
import { useMapKeyboard, type KeyNode } from "./useMapKeyboard";

interface Props {
  state: MapState;
  onDomain: (d: DomainRow) => void;
  onTopic: (t: TopicRow) => void;
  onSubtopic: (s: SubtopicRow) => void;
  onCollapse: () => void;
}

const COLORS = { domain: "#4fb3ff", topic: "#9b8cff", subtopic: "#5fd3a5" } as const;

export function TopicMap({ state, onDomain, onTopic, onSubtopic, onCollapse }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);

  // Zoom and pan (D3); keyboard users can still reach every node without zooming.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !gRef.current) return;
    const g = select(gRef.current);
    const z: ZoomBehavior<SVGSVGElement, unknown> = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.6, 3])
      .on("zoom", (ev) => g.attr("transform", ev.transform.toString()));
    select(svg).call(z);
    return () => {
      select(svg).on(".zoom", null);
    };
  }, []);

  const domains = useMemo(
    () =>
      placeRing(
        state.domains.map((d) => d.id),
        RINGS.domain,
      ),
    [state.domains],
  );
  const domainAngle = new Map(domains.map((p) => [p.id, p.angle]));
  const topics = state.expandedDomain ? (state.topicsByDomain[state.expandedDomain] ?? []) : [];
  const topicPos = state.expandedDomain
    ? placeArc(
        topics.map((t) => t.id),
        RINGS.topic,
        domainAngle.get(state.expandedDomain) ?? 0,
      )
    : [];
  const topicAngle = new Map(topicPos.map((p) => [p.id, p.angle]));
  const subs = state.expandedTopic ? (state.subtopicsByTopic[state.expandedTopic] ?? []) : [];
  const subPos = state.expandedTopic
    ? placeArc(
        subs.map((s) => s.id),
        RINGS.subtopic,
        topicAngle.get(state.expandedTopic) ?? 0,
        Math.PI / 2,
      )
    : [];

  const keyNodes: KeyNode[] = [
    ...state.domains.map((d) => ({
      kind: "domain" as const,
      id: d.id,
      parentId: null,
      activate: () => onDomain(d),
    })),
    ...topics.map((t) => ({
      kind: "topic" as const,
      id: t.id,
      parentId: t.domain_id,
      activate: () => onTopic(t),
    })),
    ...subs.map((s) => ({
      kind: "subtopic" as const,
      id: s.id,
      parentId: s.topic_id,
      activate: () => onSubtopic(s),
    })),
  ];
  const { register, onKeyDown } = useMapKeyboard(keyNodes, onCollapse);
  const keyNode = (id: string) => keyNodes.find((k) => k.id === id)!;

  const node = (
    p: Placed,
    kind: keyof typeof COLORS,
    name: string,
    opts: { expanded?: boolean; count?: number; parent?: Placed },
  ) => {
    const selected = state.selected?.id === p.id;
    const r = kind === "domain" ? 30 : kind === "topic" ? 24 : 18;
    return (
      <g key={p.id}>
        {opts.parent && (
          <line
            x1={opts.parent.x}
            y1={opts.parent.y}
            x2={p.x}
            y2={p.y}
            stroke="#ffffff30"
            aria-hidden="true"
          />
        )}
        <g
          ref={register(p.id)}
          role="button"
          tabIndex={0}
          aria-label={`${kind} ${name}${opts.count !== undefined ? `, ${opts.count} ${kind === "domain" ? "topics" : "resources"}` : ""}`}
          aria-expanded={kind === "subtopic" ? undefined : !!opts.expanded}
          aria-pressed={selected}
          data-kind={kind}
          data-node-id={p.id}
          className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-white [&:focus-visible>circle]:stroke-[3px]"
          onClick={() => keyNode(p.id).activate()}
          onKeyDown={onKeyDown(keyNode(p.id))}
        >
          <circle
            cx={p.x}
            cy={p.y}
            r={r}
            fill={COLORS[kind]}
            fillOpacity={selected || opts.expanded ? 0.95 : 0.55}
            stroke={selected ? "#fff" : "transparent"}
            strokeWidth={2}
          />
          {labelLines(name).map((line, i, all) => (
            <text
              key={i}
              x={p.x}
              y={p.y + r + 14 + i * 13 - (all.length > 1 ? 0 : 0)}
              textAnchor="middle"
              fontSize={kind === "domain" ? 12 : 11}
              fill="#e6edf3"
              aria-hidden="true"
            >
              {line}
            </text>
          ))}
        </g>
      </g>
    );
  };

  const domainById = new Map(domains.map((p) => [p.id, p]));
  const topicById = new Map(topicPos.map((p) => [p.id, p]));

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="h-auto w-full max-w-[760px] rounded-lg bg-[var(--panel)]"
      role="group"
      aria-label="Cybersecurity topic map. Use arrow keys to move, Enter to open, Escape to close."
    >
      <g ref={gRef}>
        {[RINGS.domain, RINGS.topic, RINGS.subtopic].map((r) => (
          <circle
            key={r}
            cx={CENTER}
            cy={CENTER}
            r={r}
            fill="none"
            stroke="#ffffff10"
            aria-hidden="true"
          />
        ))}
        <circle cx={CENTER} cy={CENTER} r={44} fill="#1d2633" aria-hidden="true" />
        <text
          x={CENTER}
          y={CENTER + 5}
          textAnchor="middle"
          fill="#e6edf3"
          fontWeight={700}
          aria-hidden="true"
        >
          CyberMap
        </text>
        {state.domains.map((d, i) =>
          node(domains[i]!, "domain", d.name, {
            expanded: state.expandedDomain === d.id,
            count: d.topic_count,
          }),
        )}
        {topics.map((t, i) =>
          node(topicPos[i]!, "topic", t.name, {
            expanded: state.expandedTopic === t.id,
            count: t.resource_count,
            parent: domainById.get(t.domain_id),
          }),
        )}
        {subs.map((s, i) =>
          node(subPos[i]!, "subtopic", s.name, { parent: topicById.get(s.topic_id) }),
        )}
      </g>
    </svg>
  );
}
