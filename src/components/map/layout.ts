import { scaleLinear } from "d3";

export const SIZE = 760;
export const CENTER = SIZE / 2;
export const RINGS = { domain: 160, topic: 265, subtopic: 345 } as const;

export interface Placed {
  id: string;
  angle: number; // radians, 0 = 12 o'clock, clockwise
  x: number;
  y: number;
}

export function polar(radius: number, angle: number) {
  return { x: CENTER + radius * Math.sin(angle), y: CENTER - radius * Math.cos(angle) };
}

/** Evenly spaced around the full circle. */
export function placeRing(ids: string[], radius: number): Placed[] {
  const step = (2 * Math.PI) / Math.max(ids.length, 1);
  return ids.map((id, i) => ({ id, angle: i * step, ...polar(radius, i * step) }));
}

/** Spread children over an arc centred on the parent's angle. */
export function placeArc(
  ids: string[],
  radius: number,
  around: number,
  maxSpan = Math.PI / 1.5,
): Placed[] {
  if (ids.length === 0) return [];
  const span = Math.min(maxSpan, (ids.length - 1) * 0.28);
  const scale = scaleLinear()
    .domain([0, Math.max(ids.length - 1, 1)])
    .range([around - span / 2, around + span / 2]);
  return ids.map((id, i) => {
    const angle = ids.length === 1 ? around : scale(i);
    return { id, angle, ...polar(radius, angle) };
  });
}

/** Wrap a label onto at most two short lines. */
export function labelLines(name: string, max = 16): string[] {
  const words = name.split(" ");
  const lines: string[] = [""];
  for (const w of words) {
    const cur = lines[lines.length - 1]!;
    if ((cur + " " + w).trim().length <= max || cur === "")
      lines[lines.length - 1] = (cur + " " + w).trim();
    else if (lines.length < 2) lines.push(w);
    else {
      lines[1] = (lines[1]! + " " + w).slice(0, max - 1) + "…";
      break;
    }
  }
  return lines;
}
