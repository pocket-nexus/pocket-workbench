// What all icon sets share: colours, shapes, paints, the perspective, and the way from a drawing to a small PNG.
// A drawing is SVG text in logical pixels; a set decides its light, its outline and its shadow (luna.ts, aqua.ts, classic.ts).
import { deflateSync } from "node:zlib";
import sharp from "sharp";

export type Point = readonly [number, number];
export interface Pixels { width: number; height: number; rgba: Uint8Array }

// ---- colours: "#rrggbb", or "#rrggbbaa" where it is translucent
const channels = (c: string) => [1, 3, 5, 7].map((i) => (i < c.length ? parseInt(c.slice(i, i + 2), 16) : 255));
const hex = (v: number[]) => "#" + v.map((n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0")).join("");
export const mix = (a: string, b: string, t: number) => { const p = channels(a), q = channels(b); return hex(p.map((n, i) => n + (q[i]! - n) * t)); };
export const lighter = (c: string, t: number) => mix(c, "#ffffff", t).slice(0, 7);
export const darker = (c: string, t: number) => mix(c, "#000000", t).slice(0, 7);
export const alpha = (c: string, a: number) => c.slice(0, 7) + Math.round(a * 255).toString(16).padStart(2, "0");
const paintOf = (c: string, what: string) => (/^#\w{8}$/.test(c) ? `${what}="${c.slice(0, 7)}" ${what}-opacity="${(parseInt(c.slice(7), 16) / 255).toFixed(3)}"` : `${what}="${c}"`);
export const fill = (c: string) => paintOf(c, "fill");
export const stroke = (c: string, width: number, more = "") => `fill="none" ${paintOf(c, "stroke")} stroke-width="${width}" stroke-linejoin="round" ${more}`;

// ---- shapes as path data, so that one shape can be filled, stroked and clipped with
const n = (v: number) => +v.toFixed(3);
export const poly = (p: readonly Point[], open = false) => "M" + p.map(([x, y]) => `${n(x)} ${n(y)}`).join("L") + (open ? "" : "Z");
export const rect = (x: number, y: number, w: number, h: number, r = 0) => { r = Math.min(r, w / 2, h / 2); return r ? `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${n(2 * r - w)}a${r} ${r} 0 0 1 ${-r} ${-r}v${n(2 * r - h)}a${r} ${r} 0 0 1 ${r} ${-r}Z` : `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`; };
export const oval = (cx: number, cy: number, rx: number, ry = rx) => `M${n(cx - rx)} ${n(cy)}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
const turn = (cx: number, cy: number, r: number, deg: number): Point => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)];
/** An arc from `a` to `b` degrees, clockwise from twelve o'clock. */
export const arc = (cx: number, cy: number, r: number, a: number, b: number) => { const [x0, y0] = turn(cx, cy, r, a), [x1, y1] = turn(cx, cy, r, b); return `M${n(x0)} ${n(y0)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${n(x1)} ${n(y1)}`; };
export const polar = turn;
/** A polygon with rounded corners. */
export const soft = (p: readonly Point[], r: number) => p.map((c, i) => { const a = p[(i + p.length - 1) % p.length]!, b = p[(i + 1) % p.length]!, to = (q: Point): Point => { const l = Math.hypot(q[0] - c[0], q[1] - c[1]), t = Math.min(r / l, 0.5); return [c[0] + (q[0] - c[0]) * t, c[1] + (q[1] - c[1]) * t]; }, [x0, y0] = to(a), [x1, y1] = to(b); return `${i ? "L" : "M"}${n(x0)} ${n(y0)}Q${n(c[0])} ${n(c[1])} ${n(x1)} ${n(y1)}`; }).join("") + "Z";
export function gear(cx: number, cy: number, outer: number, inner: number, teeth: number, hole: number, phase = 0): string {
  const step = 360 / teeth, p: Point[] = [];
  for (let i = 0; i < teeth; i++) for (const [r, k] of [[inner, -0.31], [outer, -0.19], [outer, 0.19], [inner, 0.31]] as const) p.push(turn(cx, cy, r, phase + (i + k) * step));
  return soft(p, outer * 0.07) + (hole ? oval(cx, cy, hole) : "");
}
/** Outline of a rounded rectangle as points, with the direction each point faces. */
export function outline(w: number, h: number, r: number, corner = 8): { at: Point; faces: Point }[] {
  const out: { at: Point; faces: Point }[] = [];
  for (const [cx, cy, from] of [[w / 2 - r, -h / 2 + r, 0], [w / 2 - r, h / 2 - r, 90], [-w / 2 + r, h / 2 - r, 180], [-w / 2 + r, -h / 2 + r, 270]] as const) for (let i = 0; i <= corner; i++) { const at = turn(cx, cy, r, from + (90 * i) / corner), f = turn(0, 0, 1, from + (90 * i) / corner); out.push({ at, faces: f }); }
  return out;
}

// ---- perspective: parallel projection of an object turned to the side and seen from above. x right, y down, z to the viewer.
export class View {
  readonly sx; readonly sy; readonly zx; readonly zy; readonly yy; private readonly eye: Point;
  constructor(readonly ox: number, readonly oy: number, turned: number, tilted: number, readonly scale = 1) {
    const a = (turned * Math.PI) / 180, p = (tilted * Math.PI) / 180; this.eye = [Math.sin(a) * Math.cos(p), -Math.sin(p)];
    this.sx = Math.cos(a) * scale; this.sy = Math.sin(a) * Math.sin(p) * scale; this.zx = -Math.sin(a) * scale; this.zy = Math.cos(a) * Math.sin(p) * scale; this.yy = Math.cos(p) * scale;
  }
  /** The view in which a box (width, height, depth) fills a rectangle of the icon. */
  static fit(w: number, h: number, d: number, [x, y, W, H]: readonly [number, number, number, number], turned: number, tilted: number) {
    const v = new View(0, 0, turned, tilted), across = w * v.sx - d * v.zx, tall = h * v.yy + w * v.sy + d * v.zy, k = Math.min(W / across, H / tall);
    return new View(x + W / 2 + (d * v.zx * k) / 2, y + H / 2 + (d * v.zy * k) / 2, turned, tilted, k);
  }
  at(x: number, y: number, z = 0): Point { return [this.ox + x * this.sx + z * this.zx, this.oy + x * this.sy + z * this.zy + y * this.yy]; }
  /** Draws flat art on the plane that faces the viewer, `z` in front of the middle. */
  front(art: string, z = 0) { const [x, y] = this.at(0, 0, z); return `<g transform="matrix(${n(this.sx)} ${n(this.sy)} 0 ${n(this.yy)} ${n(x)} ${n(y)})">${art}</g>`; }
  /** The visible walls of a rounded box behind its front. `shade` gets the direction a wall faces. */
  walls(w: number, h: number, r: number, depth: number, shade: (faces: Point) => string, cx = 0, cy = 0, z = 0): string {
    const o = outline(w, h, r, r > 0.6 ? 8 : 1); let s = "";
    o.forEach((p, i) => { const q = o[(i + 1) % o.length]!, f: Point = [(p.faces[0] + q.faces[0]) / 2, (p.faces[1] + q.faces[1]) / 2];
      if (f[0] * this.eye[0] + f[1] * this.eye[1] <= 0.001) return;
      const c = shade(p.at[0] === q.at[0] || p.at[1] === q.at[1] ? [Math.sign(q.at[1] - p.at[1]), Math.sign(p.at[0] - q.at[0])] : f), a = p.at, b = q.at;
      s += `<path d="${poly([this.at(cx + a[0], cy + a[1], z), this.at(cx + b[0], cy + b[1], z), this.at(cx + b[0], cy + b[1], z - depth), this.at(cx + a[0], cy + a[1], z - depth)])}" fill="${c}" stroke="${c}" stroke-width=".25"/>`; });
    return s;
  }
  /** Silhouette of a rounded box. */
  hull(w: number, h: number, r: number, depth: number, cx = 0, cy = 0, z = 0): string {
    const p = outline(w, h, r, r > 0.6 ? 8 : 1).flatMap(({ at }) => [this.at(cx + at[0], cy + at[1], z), this.at(cx + at[0], cy + at[1], z - depth)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (q: Point[]) => { const o: Point[] = []; for (const c of q) { while (o.length > 1 && (o.at(-1)![0] - o.at(-2)![0]) * (c[1] - o.at(-2)![1]) - (o.at(-1)![1] - o.at(-2)![1]) * (c[0] - o.at(-2)![0]) <= 0) o.pop(); o.push(c); } return o.slice(0, -1); };
    return poly([...half(p), ...half([...p].reverse())]);
  }
}

// ---- paints: gradients, blurs and clips of one drawing
type Stop = string | readonly [number, string];
export class Sheet {
  private defs: string[] = [];
  private def(make: (id: string) => string) { const id = `d${this.defs.length}`; this.defs.push(make(id)); return id; }
  private stops(c: readonly Stop[]) { return c.map((s, i) => { const [at, colour] = typeof s === "string" ? [c.length > 1 ? i / (c.length - 1) : 0, s] : s; return `<stop offset="${n(at)}" ${paintOf(colour, "stop").replace(/stop=/, "stop-color=")}/>`; }).join(""); }
  private linear(x: number, y: number, c: readonly Stop[]) { return `url(#${this.def((id) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x}" y2="${y}">${this.stops(c)}</linearGradient>`)})`; }
  /** top to bottom, left to right, and from the upper left to the lower right */
  down(...c: Stop[]) { return this.linear(0, 1, c); }
  across(...c: Stop[]) { return this.linear(1, 0, c); }
  slant(...c: Stop[]) { return this.linear(1, 1, c); }
  /** from a point outwards, in fractions of the shape's box */
  glow(cx: number, cy: number, r: number, ...c: Stop[]) { return `url(#${this.def((id) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${this.stops(c)}</radialGradient>`)})`; }
  blur(d: number) { return `filter="url(#${this.def((id) => `<filter id="${id}" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="${d}"/></filter>`)})"`; }
  clip(d: string) { return `clip-path="url(#${this.def((id) => `<clipPath id="${id}"><path d="${d}" clip-rule="evenodd"/></clipPath>`)})"`; }
  /** Light and dark shapes under a drawing, made from its outline: offset down and right, softened. */
  shadow(art: string, ...layers: { x: number; y: number; blur: number; opacity: number }[]) {
    const id = this.def((id) => `<filter id="${id}" x="-.3" y="-.3" width="1.6" height="1.6" color-interpolation-filters="sRGB">${layers.map((l, i) => `<feGaussianBlur in="SourceAlpha" stdDeviation="${l.blur}"/><feOffset dx="${l.x}" dy="${l.y}"/><feComponentTransfer result="s${i}"><feFuncA type="linear" slope="${l.opacity}"/></feComponentTransfer>`).join("")}<feMerge>${layers.map((_, i) => `<feMergeNode in="s${i}"/>`).join("")}<feMergeNode in="SourceGraphic"/></feMerge></filter>`);
    return `<g filter="url(#${id})">${art}</g>`;
  }
  svg(size: number, canvas: number, body: string) { const m = (canvas - size) / 2; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${canvas} ${canvas}" width="${canvas}" height="${canvas}"><defs>${this.defs.join("")}</defs>${body}</svg>`; }
}
export const path = (d: string, paint: string) => `<path d="${d}" fill-rule="evenodd" ${paint}/>`;
export const group = (art: string, transform: string) => `<g transform="${transform}">${art}</g>`;

// ---- from SVG to pixels, and from pixels to a palette PNG: small on disk and one byte a pixel in the pak
export async function rasterise(svg: string, width: number, height = width): Promise<Pixels> {
  const { data } = await sharp(Buffer.from(svg.replace(/width="[\d.]+" height="[\d.]+"><defs>/, `width="${width}" height="${height}"><defs>`))).resize(width, height, { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width, height, rgba: new Uint8Array(data) };
}
const CRC = Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i >>> 0; });
function png(width: number, height: number, type: number, rows: Uint8Array, stride: number, extra: [string, Uint8Array][] = []): Uint8Array {
  const chunk = (name: string, data: Uint8Array) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(name, 4, "latin1"); b.set(data, 8); let c = 0xffffffff; for (let i = 4; i < 8 + data.length; i++) c = CRC[(c ^ b[i]!) & 255]! ^ (c >>> 8); b.writeUInt32BE((c ^ 0xffffffff) >>> 0, 8 + data.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = type;
  const raw = Buffer.alloc((stride + 1) * height); for (let y = 0; y < height; y++) raw.set(rows.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), ...extra.map(([k, v]) => chunk(k, v)), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", new Uint8Array())]);
}
/** At most 256 colours. With `edge`, clear pixels next to the picture keep its colour, so that a scaled icon has no dark rim. */
export async function encode(p: Pixels, edge = false): Promise<Uint8Array> {
  const q = new Uint8Array(await sharp(p.rgba, { raw: { width: p.width, height: p.height, channels: 4 } }).png({ palette: true, colours: edge ? 224 : 256, effort: 10, dither: 0.6 }).toBuffer().then((b) => sharp(b).ensureAlpha().raw().toBuffer()));
  const table = new Map<number, number>(), index = new Uint8Array(p.width * p.height), view = new DataView(q.buffer, q.byteOffset);
  const slot = (rgba: number) => { let i = table.get(rgba); if (i === undefined) { if (table.size > 255) { const near = [...table.keys()].filter((k) => (k & 255) === (rgba & 255)).sort((a, b) => far(a, rgba) - far(b, rgba))[0]; return near === undefined ? 0 : table.get(near)!; } table.set(rgba, (i = table.size)); } return i; };
  const far = (a: number, b: number) => [24, 16, 8].reduce((s, k) => s + Math.abs(((a >>> k) & 255) - ((b >>> k) & 255)), 0);
  for (let i = 0; i < index.length; i++) index[i] = slot(q[i * 4 + 3] ? view.getUint32(i * 4) : 0);
  if (edge) for (let i = 0; i < index.length; i++) { if (q[i * 4 + 3]) continue; const x = i % p.width, y = (i / p.width) | 0, sum = [0, 0, 0]; let k = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const j = (y + b) * p.width + x + a; if (x + a < 0 || x + a >= p.width || j < 0 || j >= index.length || q[j * 4 + 3]! < 16) continue; k++; for (let c = 0; c < 3; c++) sum[c]! += q[j * 4 + c]!; }
    if (k) index[i] = slot(((sum.reduce((v, c) => v * 256 + (Math.round(c / k) & 0xf0), 0) * 256) + 1) >>> 0); }
  const colours = [...table.keys()];
  return png(p.width, p.height, 3, index, p.width, [["PLTE", Uint8Array.from(colours.flatMap((c) => [c >>> 24, (c >>> 16) & 255, (c >>> 8) & 255]))], ["tRNS", Uint8Array.from(colours.map((c) => c & 255))]]);
}
