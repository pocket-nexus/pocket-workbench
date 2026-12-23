// Where windows may be. Pure functions over rectangles in logical pixels.
export interface Rect { x: number; y: number; w: number; h: number }
export interface Size { w: number; h: number }
/** Which sides of a window a drag moves: any mix of n, s, e, w. */
export type Edges = "" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/** This much of a caption always stays on the screen, so a window can be dragged back. */
const GRAB = 64;
const CAPTION = 20;
const STEP = 26;

const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), Math.max(low, high));

/** Move without losing the caption: it never goes above the work area or completely off a side. */
export function moved(r: Rect, x: number, y: number, area: Rect): Rect {
  return { ...r, x: Math.round(clamp(x, area.x - r.w + GRAB, area.x + area.w - GRAB)), y: Math.round(clamp(y, area.y, area.y + area.h - CAPTION)) };
}

/** Drag sides by (dx, dy) from the rectangle the drag started with. The opposite side stays where it is. */
export function resized(start: Rect, edges: Edges, dx: number, dy: number, min: Size, area: Rect): Rect {
  let { x, y, w, h } = start;
  if (edges.includes("e")) w = Math.max(min.w, Math.min(w + dx, area.x + area.w - x));
  if (edges.includes("s")) h = Math.max(min.h, Math.min(h + dy, area.y + area.h - y));
  if (edges.includes("w")) { const right = x + w; x = clamp(x + dx, area.x, right - min.w); w = right - x; }
  if (edges.includes("n")) { const bottom = y + h; y = clamp(y + dy, area.y, bottom - min.h); h = bottom - y; }
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

/** The sides within `grip` of a point of a window; corners reach twice as far along each side. */
export function edgesAt(x: number, y: number, size: Size, grip: number): Edges {
  const near = (v: number, end: number, g: number) => (v < g ? -1 : v >= end - g ? 1 : 0);
  let h = near(x, size.w, grip), v = near(y, size.h, grip);
  if (h && !v) v = near(y, size.h, grip * 3);
  else if (v && !h) h = near(x, size.w, grip * 3);
  return `${v < 0 ? "n" : v > 0 ? "s" : ""}${h < 0 ? "w" : h > 0 ? "e" : ""}` as Edges;
}

/** Fit into the work area: smaller if it must be, then completely inside. For a new window or another theme. */
export function fitted(r: Rect, area: Rect, min: Size): Rect {
  const w = clamp(r.w, Math.min(min.w, area.w), area.w), h = clamp(r.h, Math.min(min.h, area.h), area.h);
  return { x: Math.round(clamp(r.x, area.x, area.x + area.w - w)), y: Math.round(clamp(r.y, area.y, area.y + area.h - h)), w: Math.round(w), h: Math.round(h) };
}

/** A place for a new window: `at` when it is free, else a step down and right of whatever has that corner. */
export function placed(size: Size, at: { x: number; y: number }, others: readonly Rect[], area: Rect, min: Size): Rect {
  let r = fitted({ ...at, ...size }, area, min);
  for (let i = 0; i < 12 && others.some((o) => Math.abs(o.x - r.x) < 8 && Math.abs(o.y - r.y) < 8); i++) {
    const next = fitted({ ...r, x: r.x + STEP, y: r.y + STEP }, area, min);
    r = next.x === r.x && next.y === r.y ? { ...next, x: area.x + i * 8, y: area.y } : next;
  }
  return r;
}

/** Cascade: every window at its own size, each a step further, from the top left. */
export function cascaded(sizes: readonly Size[], area: Rect, min: Size): Rect[] {
  return sizes.map((size, i) => fitted({ x: area.x + 12 + (i % 8) * STEP, y: area.y + 8 + (i % 8) * STEP, ...size }, area, min));
}
