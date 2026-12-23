// Pictures drawn at run time: window corners, soft shadows, pinstripes, gel lights. A shader gives the colour of a point;
// `picture` samples it at the screen's own density and registers the result, so an <Image src={key}> shows it.
import { getOps, TEX_FORMAT } from "@pocketjs/framework/host";
import { registerTexture } from "@pocketjs/framework/native-tree";
import { platform } from "@pocketjs/framework/platform";

/** red, green, blue 0..255 and alpha 0..1 */
export type Rgba = readonly [number, number, number, number];
/** The colour at (x, y), in points from the picture's top left. */
export type Shader = (x: number, y: number) => Rgba;

const DENSITY = platform.pixelRatio;
export const CLEAR: Rgba = [0, 0, 0, 0];
const drawn = new Set<string>();

/** The side of a texture for `points`: a power of two. */
export const textureSide = (points: number) => { let side = 8; while (side < points * DENSITY) side *= 2; return side / DENSITY; };

/** Draws `w` x `h` points once and returns `key`. The texture is larger (textureSide); what is outside stays clear. */
export function picture(key: string, w: number, h: number, shader: Shader): string {
  if (drawn.has(key)) return key;
  const W = textureSide(w) * DENSITY, H = textureSide(h) * DENSITY, px = new Uint8Array(W * H * 4), across = Math.min(W, w * DENSITY), down = Math.min(H, h * DENSITY);
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const c = shader((i + 0.5) / DENSITY, (j + 0.5) / DENSITY), at = (j * W + i) * 4;
    px[at] = c[0]; px[at + 1] = c[1]; px[at + 2] = c[2]; px[at + 3] = Math.round(Math.min(1, Math.max(0, c[3])) * 255);
  }
  registerTexture(key, getOps().uploadTexture(px, W, H, TEX_FORMAT.RGBA8));
  drawn.add(key);
  return key;
}

// ---- colours ----
export function rgb(hex: string): Rgba {
  const n = parseInt(hex.slice(1, 7), 16);
  return [n >> 16, (n >> 8) & 255, n & 255, hex.length > 7 ? parseInt(hex.slice(7, 9), 16) / 255 : 1];
}
export const mix = (a: Rgba, b: Rgba, t: number): Rgba => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
/** `top` over `under`, both with straight alpha. */
export function over(top: Rgba, under: Rgba): Rgba {
  const a = top[3] + under[3] * (1 - top[3]);
  if (a <= 0) return CLEAR;
  const k = under[3] * (1 - top[3]);
  return [(top[0] * top[3] + under[0] * k) / a, (top[1] * top[3] + under[1] * k) / a, (top[2] * top[3] + under[2] * k) / a, a];
}
export const faded = (c: Rgba, by: number): Rgba => [c[0], c[1], c[2], c[3] * by];
/** A gradient through colours at rising places 0..1. */
export function ramp(...stops: readonly (readonly [number, string])[]): (t: number) => Rgba {
  const at = stops.map(([t, c]) => [t, rgb(c)] as const);
  return (t) => {
    const i = at.findIndex(([place]) => place >= t);
    if (i < 0) return at[at.length - 1]![1];
    if (i === 0) return at[0]![1];
    const [t0, c0] = at[i - 1]!, [t1, c1] = at[i]!;
    return mix(c0, c1, (t - t0) / (t1 - t0 || 1));
  };
}

// ---- shapes: coverage 0..1 of a point, smooth over one device pixel ----
const soft = (distance: number) => Math.min(1, Math.max(0, 0.5 - distance * DENSITY));
/** Distance from a rounded box; negative inside. `r` rounds [top left, top right, bottom right, bottom left]. */
export function boxDistance(x: number, y: number, w: number, h: number, r: number | readonly [number, number, number, number]): number {
  const left = x < w / 2, top = y < h / 2, radius = typeof r === "number" ? r : top ? (left ? r[0] : r[1]) : left ? r[3] : r[2];
  const qx = Math.abs(x - w / 2) - w / 2 + radius, qy = Math.abs(y - h / 2) - h / 2 + radius;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - radius;
}
export const box = (x: number, y: number, w: number, h: number, r: number | readonly [number, number, number, number]) => soft(boxDistance(x, y, w, h, r));
export const disc = (x: number, y: number, cx: number, cy: number, r: number) => soft(Math.hypot(x - cx, y - cy) - r);
/** A straight stroke with round ends. */
export function line(x: number, y: number, ax: number, ay: number, bx: number, by: number, width: number): number {
  const dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return soft(Math.hypot(x - ax - dx * t, y - ay - dy * t) - width / 2);
}
/** A filled polygon given as [x, y, x, y, ...], sampled sixteen times. */
export function polygon(x: number, y: number, points: readonly number[]): number {
  let hits = 0;
  for (let s = 0; s < 16; s++) {
    const px = x + ((s % 4) - 1.5) / 4 / DENSITY, py = y + (Math.floor(s / 4) - 1.5) / 4 / DENSITY;
    let inside = false;
    for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
      const ax = points[i]!, ay = points[i + 1]!, bx = points[j]!, by = points[j + 1]!;
      if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
    }
    if (inside) hits++;
  }
  return hits / 16;
}

/** The soft shadow of a box: how dark a point is, 0..1. A product of two smoothed edges, as a blurred box is. */
export function shadowOf(x: number, y: number, w: number, h: number, blur: number): number {
  const edge = (v: number, size: number) => rise((v + blur) / (2 * blur)) - rise((v - size + blur) / (2 * blur));
  return Math.max(0, edge(x, w) * edge(y, h));
}
const rise = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
