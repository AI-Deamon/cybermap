"use client";
import { useCallback, useRef, type KeyboardEvent } from "react";
import type { NodeKind } from "./types";

export interface KeyNode {
  kind: NodeKind;
  id: string;
  parentId: string | null;
  activate: () => void;
}

const ORDER: NodeKind[] = ["domain", "topic", "subtopic"];

/**
 * Keyboard model for the map (WAI-ARIA tree-like):
 * ←/→ move between siblings on the same ring, ↓ moves into the first child ring,
 * ↑ moves back to the parent, Enter/Space activates, Escape collapses, Home/End jump.
 */
export function useMapKeyboard(nodes: KeyNode[], onEscape: () => void) {
  const refs = useRef(new Map<string, SVGGElement | HTMLElement>());

  const register = useCallback(
    (id: string) => (el: SVGGElement | HTMLElement | null) => {
      if (el) refs.current.set(id, el);
      else refs.current.delete(id);
    },
    [],
  );

  const focus = (id: string | undefined) => {
    if (id) refs.current.get(id)?.focus();
  };

  const onKeyDown = useCallback(
    (node: KeyNode) => (e: KeyboardEvent) => {
      const siblings = nodes.filter((n) => n.kind === node.kind && n.parentId === node.parentId);
      const i = siblings.findIndex((n) => n.id === node.id);
      switch (e.key) {
        case "ArrowRight":
          focus(siblings[(i + 1) % siblings.length]?.id);
          break;
        case "ArrowLeft":
          focus(siblings[(i - 1 + siblings.length) % siblings.length]?.id);
          break;
        case "Home":
          focus(siblings[0]?.id);
          break;
        case "End":
          focus(siblings[siblings.length - 1]?.id);
          break;
        case "ArrowDown": {
          const child = ORDER[ORDER.indexOf(node.kind) + 1];
          focus(nodes.find((n) => n.kind === child && n.parentId === node.id)?.id);
          break;
        }
        case "ArrowUp":
          focus(node.parentId ?? undefined);
          break;
        case "Enter":
        case " ":
          node.activate();
          break;
        case "Escape":
          onEscape();
          focus(node.parentId ?? node.id);
          break;
        default:
          return;
      }
      e.preventDefault();
    },
    [nodes, onEscape],
  );

  return { register, onKeyDown };
}
