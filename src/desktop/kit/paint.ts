// PocketUI's paint (fill, bevel, gradient, layers) as style props of a View. The theme decides what a part looks like;
// this file only says it in the core's words.
import type { Bevel, Fill, Layer, Paint } from "@pocketjs/framework/ui";
import type { StyleObject } from "./style.ts";

const NONE = "#00000000", DIR = { up: 0, down: 1, left: 2, right: 3 } as const, FLAT = -1;

const bevelOf = (b: Bevel | undefined): StyleObject => ({ bevelOuterLight: b?.outerLight ?? NONE, bevelOuterDark: b?.outerDark ?? NONE, bevelInnerLight: b?.innerLight ?? NONE, bevelInnerDark: b?.innerDark ?? NONE, bevelWidth: b?.width ?? 1 });

/** Every key, each time: a style prop that is left out keeps its last value. */
function fillStyle(f: Fill): StyleObject {
  const g = f.gradient, last = g?.[g.length - 1];
  return {
    bgColor: f.fill ?? (g ? g[0] : NONE),
    ...(g ? { gradFrom: g[0], gradTo: last!, gradDir: DIR[f.gradientDir ?? "down"], gradVia: g.length === 3 ? g[1] : g[0], gradViaPos: g.length === 3 ? f.gradientMid ?? 0.5 : NaN } : { gradDir: FLAT }),
    borderColor: f.border ?? NONE, borderWidth: f.border ? f.borderWidth ?? 1 : 0, radius: f.radius ?? 0, opacity: f.opacity ?? 1,
    ...bevelOf(f.radius ? undefined : f.bevel),
  };
}
export const paintStyle = (p: Paint): StyleObject => ({ ...fillStyle(p), shadow: p.shadow ?? 0 });

/** A layer under a part's content. `height` is the part's, for the layers that are a share of it. */
export function layerStyle(l: Layer, height: number): StyleObject {
  const h = l.h ?? (l.hFrac !== undefined ? Math.round(height * l.hFrac) : undefined);
  return {
    ...fillStyle(l), posType: 1, hitPass: 1,
    ...(l.w === undefined ? { insetL: l.l ?? 0, insetR: l.r ?? 0 } : { width: l.w, ...(l.l === undefined && l.r !== undefined ? { insetR: l.r } : { insetL: l.l ?? 0 }) }),
    ...(h === undefined ? { insetT: l.t ?? 0, insetB: l.b ?? 0 } : { height: h, ...(l.t === undefined && l.b !== undefined ? { insetB: l.b } : { insetT: l.t ?? 0 }) }),
  };
}
type Sides = readonly [number, number, number, number];
/** A paint's padding as [top, right, bottom, left]. */
export function sides(pad: Paint["pad"]): Sides {
  if (pad === undefined) return [0, 0, 0, 0];
  if (typeof pad === "number") return [pad, pad, pad, pad];
  return pad.length === 2 ? [pad[0], pad[1], pad[0], pad[1]] : pad;
}
export const padStyle = (pad: Paint["pad"]): StyleObject => { const [t, r, b, l] = sides(pad); return { paddingT: t, paddingR: r, paddingB: b, paddingL: l }; };
