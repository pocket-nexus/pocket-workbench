// A mark of the theme: a check, an arrow, a cross. Drawn from its shapes into a small picture at the screen's density.
import { createMemo, Show } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import { REST, stockGlyph, type GlyphArt, type GlyphName, type GlyphShape, type PartState } from "@pocketjs/framework/ui";
import { look } from "../themes/look.ts";
import { useInk } from "./Part.tsx";
import { box, CLEAR, over, picture, polygon, rgb, textureSide, type Rgba } from "./pixels.ts";
import type { StyleObject } from "./style.ts";

function coverage(s: GlyphShape, x: number, y: number): number {
  if (s.tri) return polygon(x, y, s.tri);
  let px = x - s.x, py = y - s.y;
  if (s.rot) { const a = (-s.rot * Math.PI) / 180, dx = px - s.w / 2, dy = py - s.h / 2; px = dx * Math.cos(a) - dy * Math.sin(a) + s.w / 2; py = dx * Math.sin(a) + dy * Math.cos(a) + s.h / 2; }
  const outside = box(px, py, s.w, s.h, s.r ?? 0);
  return s.ring ? outside * (1 - box(px - s.ring, py - s.ring, s.w - 2 * s.ring, s.h - 2 * s.ring, Math.max(0, (s.r ?? 0) - s.ring))) : outside;
}
function markPicture(art: GlyphArt, ink: string): string {
  const colors = art.shapes.map((s) => rgb(s.color ?? ink));
  return picture(`mark:${ink}:${JSON.stringify(art.shapes)}`, Math.ceil(art.w), Math.ceil(art.h), (x, y) => {
    let c: Rgba = CLEAR;
    art.shapes.forEach((s, i) => { const k = coverage(s, x, y); if (k > 0) c = over([colors[i]![0], colors[i]![1], colors[i]![2], colors[i]![3] * k * (s.opacity ?? 1)], c); });
    return c;
  });
}

export function Mark(p: { art: GlyphArt; color?: string; style?: StyleObject }) {
  const ink = useInk(), side = (points: number) => textureSide(Math.ceil(points));
  return (
    <Show when={p.art.w > 0}>
      <View style={{ width: p.art.w, height: p.art.h, hitPass: 1, shrink: 0, ...p.style }}>
        <Image src={markPicture(p.art, p.color ?? ink("plain"))} style={{ posType: 1, hitPass: 1, insetL: 0, insetT: 0, width: side(p.art.w), height: side(p.art.h) }} />
      </View>
    </Show>
  );
}
export function Glyph(p: { name: GlyphName; size?: number; state?: Partial<PartState>; color?: string; style?: StyleObject }) {
  const art = createMemo(() => look().ui.glyph(p.name, p.size ?? 10, { ...REST, ...p.state }) ?? stockGlyph(p.name, p.size ?? 10));
  return <Mark art={art()} color={p.color} style={p.style} />;
}
