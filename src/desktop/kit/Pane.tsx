import { untrack, type JSX } from "solid-js";
import { look, paint } from "../themes/look.ts";
import { Part } from "./Part.tsx";
import { sides } from "./paint.ts";
import { area } from "./input.ts";
import { View } from "@pocketjs/framework/solid/components";

/** A sunken white (or, as a column of names, tinted) surface at a place. Its content gets the room inside the edge. */
export function Pane(p: { x: number; y: number; w: number; h: number; side?: boolean; children: (w: () => number, h: () => number) => JSX.Element }) {
  // Aqua's surfaces have no edge of their own: a hairline keeps two of them apart.
  const part = () => (p.side && look().id === "aqua" ? "sidebar" : "pane"), edge = () => Math.max(look().id === "aqua" ? 1 : 0, sides(paint(part()).pad)[0]);
  return (
    <Part part={part()} height={p.h} class="absolute overflow-hidden" style={{ insetL: p.x, insetT: p.y, width: p.w, ...(look().id === "aqua" ? { borderColor: "#a0a0a0", borderWidth: 1 } : {}) }}>
      <View class="absolute overflow-hidden" style={{ insetL: edge(), insetT: edge(), width: p.w - 2 * edge(), height: p.h - 2 * edge() }}>{untrack(() => p.children(() => p.w - 2 * edge(), () => p.h - 2 * edge()))}</View>
    </Part>
  );
}

/** The gap between two panes: a drag changes the size of one of them. */
export const Splitter = (p: { x: number; y: number; w: number; h: number; value: number; set: (value: number) => void; /** the pane that changes lies after it */ after?: boolean }) => (
  <View class="absolute" style={{ insetL: p.x, insetT: p.y, width: p.w, height: p.h }} ref={area({ cursor: () => (p.w > p.h ? "ns-resize" : "ew-resize"), down: (e) => { const start = p.value, upright = p.h >= p.w, sign = p.after ? -1 : 1; return { move: (q) => p.set(start + sign * (upright ? q.sx - e.sx : q.sy - e.sy)) }; } })} />
);
