// The desktop's wallpapers, painted by calculation: a hill in summer (luna), light on moving water (aqua), clouds that repeat (classic).
import sharp from "sharp";
import type { Pixels } from "./kit.ts";

type Rgb = [number, number, number];
const rgb = (c: string): Rgb => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as Rgb;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** A colour from a row of colours. */
const ramp = (c: readonly Rgb[], t: number) => { const p = clamp(t) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(p)); return blend(c[i]!, c[i + 1]!, p - i); };

// Smooth noise; with `wrap` it repeats after so many cells.
const hash = (x: number, y: number, seed: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x: number, y: number, seed: number, wrap = 0) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), m = (n: number) => (wrap ? ((n % wrap) + wrap) % wrap : n), at = (a: number, b: number) => hash(m(i + a), m(j + b), seed); return lerp(lerp(at(0, 0), at(1, 0), u), lerp(at(0, 1), at(1, 1), u), v); }
function cloudy(x: number, y: number, seed: number, octaves: number, wrap = 0) { let sum = 0, size = 0.5, k = 1; for (let o = 0; o < octaves; o++) { sum += size * noise(x * k, y * k, seed + o, wrap * k); size *= 0.5; k *= 2; } return sum / (1 - 0.5 ** octaves); }

async function paint(width: number, height: number, fine: number, colour: (x: number, y: number) => Rgb): Promise<Pixels> {
  const W = width * fine, H = height * fine, px = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = colour((x + 0.5) / fine, (y + 0.5) / fine), i = (y * W + x) * 3; for (let k = 0; k < 3; k++) px[i + k] = clamp(c[k]!, 0, 255); }
  return { width, height, rgba: new Uint8Array(await sharp(px, { raw: { width: W, height: H, channels: 3 } }).resize(width, height, { kernel: "cubic" }).ensureAlpha().raw().toBuffer()) };
}

export function hill(): Promise<Pixels> {
  const sky = ["#1f5bc0", "#3a7ddb", "#6aa7ea", "#a2ccf4", "#d8ebfb"].map(rgb), white = rgb("#ffffff"), shade = rgb("#a9bfdc"), haze = rgb("#b9d6ea"), wood = [rgb("#5f8f9e"), rgb("#4f8a5e")], grass = ["#2a6812", "#458a1a", "#67ab27", "#8dc838", "#b9e05c"].map(rgb), dark = rgb("#17430e"), leaves = ["#14380e", "#235a16", "#3b8020", "#69a934", "#a2d04e"].map(rgb);
  const bump = (x: number, at: number, wide: number) => Math.exp(-(((x - at) / wide) ** 2));
  const ridge = (x: number) => 438 - 92 * bump(x, 705, 330) + 34 * bump(x, 60, 230) + 5 * Math.sin(x / 90), near = (x: number) => 566 - 60 * bump(x, 160, 300) + 26 * step(500, 1024, x);
  const far = [(x: number) => 416 - 32 * bump(x, 210, 190) - 14 * bump(x, 420, 90) - 24 * bump(x, 1010, 120) + 3 * cloudy(x / 40, 1, 5, 3), (x: number) => 434 - 26 * bump(x, 40, 170) - 9 * bump(x, 300, 60) + 5 * cloudy(x / 16, 4, 9, 3)];
  const cloud = (x: number, y: number) => { const away = 1 / (0.16 + (1 - clamp(y / 470)) * 0.95), u = (x - 512) * away * 0.0042 + 40, v = away * 1.9 + 7, warp = cloudy(u * 0.9 + 9, v * 0.9, 31, 3) - 0.5; return cloudy(u + warp * 1.1, v * 1.5 + warp * 0.8, 77, 7); };
  // A lone oak on the slope: boughs as balls of leaves, lit from the upper left like the clouds.
  const foot: [number, number] = [842, ridge(842) + 9], boughs = [[0, -44, 17], [-17, -34, 14], [17, -35, 15], [-9, -52, 13], [9, -54, 13], [-25, -27, 9], [26, -27, 10], [0, -29, 16], [1, -62, 9]] as const;
  const crown = (x: number, y: number) => { let best = -1; for (const [a, b, r] of boughs) { const p = (x - foot[0] - a) / r, q = (y - foot[1] - b) / (r * 0.86), d = 1 - Math.hypot(p, q) + (cloudy(x / 4.2, y / 4.2, 51, 3) - 0.5) * 0.62; if (d > 0) best = Math.max(best, 0.5 - p * 0.24 - q * 0.36 + (cloudy(x / 2.6, y / 2.6, 57, 2) - 0.5) * 0.9 - (b + 44) * 0.006); } return best; };
  return paint(1024, 640, 2, (x, y) => {
    const top = ridge(x), front = near(x), dx = x - foot[0], dy = y - foot[1];
    if (Math.abs(dx) < 42 && dy < 2 && dy > -80) { const leaf = crown(x, y); if (leaf >= 0) return ramp(leaves, leaf); if (dy > -34 && Math.abs(dx - 0.6) < 1.7 + 2.2 * step(-7, 2, dy)) return blend(rgb("#6d5a3c"), rgb("#2c2416"), step(-1.5, 1.8, dx)); }
    if (y < Math.min(top, front, far[0]!(x), far[1]!(x))) {
      const base = ramp(sky, (y / 430) ** 1.1), cover = 0.47 + 0.05 * Math.sin(x / 210 + 1), d = cloud(x, y), lit = clamp(0.62 + (d - cloud(x - 9, y - 10)) * 5.5);
      return blend(base, blend(shade, white, lit), step(cover, cover + 0.2, d) * 0.96);
    }
    if (y < Math.min(top, front)) { const k = y >= far[1]!(x) ? 1 : 0, depth = y - far[k]!(x), trees = cloudy(x / (k ? 5 : 8), y / (k ? 3 : 6), 13, 3) - 0.5; return blend(blend(wood[k]!, k ? rgb("#8dbb62") : wood[k]!, k ? step(5, 26, depth) * 0.8 : 0).map((v) => v + trees * (k ? 46 : 14)) as Rgb, haze, k ? 0.24 + clamp(depth / 160) * 0.2 : 0.42); }
    const isFront = y >= front, depth = y - (isFront ? front : top), k = isFront ? 1.5 + depth / 120 : 0.45 + depth / 210, line = isFront ? near : ridge, slope = (line(x + 6) - line(x - 6)) / 12;
    const wind = cloudy(x / (150 * k), y / (46 * k), 11, 4), tuft = cloudy(x / (4.6 * k), y / (8 * k), 21, 4), lean = x + depth * 0.25 + 2 * tuft, blade = noise(lean / (0.75 * k), y / (3.4 * k), 41), fine = noise(lean / (0.5 * k), y / (1.8 * k), 43), shadow = step(0.5, 0.66, cloudy(x / 330 + 3, y / 120 + 2, 61, 2));
    let t = 0.58 - slope * 1.15 + (wind - 0.5) * 0.66 + (tuft - 0.5) * 0.5 + (blade - 0.5) * 0.26 + (fine - 0.5) * 0.14 - clamp(depth / 300) * 0.14; if (isFront) t -= 0.12; t += 0.2 * Math.exp(-depth / 7);
    const oak = Math.exp(-(((dx - 30) / 40) ** 2) - ((dy - 7 - dx * 0.1) / 7) ** 2), c = blend(ramp(grass, t), dark, Math.max(shadow * 0.42, isFront ? 0 : oak * 0.62));
    const bloom = 1.35 * k, i = Math.floor(x / bloom), j = Math.floor(y / bloom), luck = hash(i, j, 91);
    return depth > 8 && luck > 0.9955 && noise(x / 60, y / 26, 17) > 0.52 && Math.hypot(x / bloom - i - 0.5, y / bloom - j - 0.5) < 0.5 ? blend(c, rgb(luck > 0.998 ? "#ffffff" : "#ffe45a"), 0.85) : c;
  });
}

/** Veils of light: each lies between two lines and shines brighter where they come close, as light on water does. */
export function waves(): Promise<Pixels> {
  const deep = ["#164f9f", "#2a74c8", "#4f9be2", "#3c87d6", "#1b58ab"].map(rgb), light = rgb("#e8f6ff"), glow = rgb("#8fd0ff"), wave = (x: number, a: number, long: number, at: number, b: number, short: number, by: number) => a * Math.sin(x / long + at) + b * Math.sin(x / short + by);
  const veils = [
    { top: (x: number) => 300 - x * 0.1 + wave(x, 78, 190, 0.4, 20, 83, 1), end: (x: number) => 420 - x * 0.16 + wave(x, 96, 240, 2.1, 16, 97, 3), power: 0.5, lines: 9 },
    { top: (x: number) => 210 + x * 0.12 + wave(x, 64, 230, 3.6, 18, 101, 0), end: (x: number) => 120 + x * 0.2 + wave(x, 90, 170, 1.4, 12, 77, 2), power: 0.36, lines: 7 },
    { top: (x: number) => 520 - x * 0.14 + wave(x, 60, 210, 5.2, 14, 88, 4), end: (x: number) => 640 - x * 0.24 + wave(x, 84, 260, 0.2, 12, 120, 1), power: 0.42, lines: 8 },
    { top: (x: number) => 430 + x * 0.05 + wave(x, 50, 160, 2.6, 10, 60, 5), end: (x: number) => 560 - x * 0.02 + wave(x, 60, 300, 4.4, 14, 90, 0), power: 0.22, lines: 5 },
  ];
  return paint(1024, 640, 2, (x, y) => {
    let c = blend(ramp(deep, y / 640 + 0.1 * Math.sin(x / 330 + 0.8)), glow, 0.42 * Math.exp(-(((x - 600) / 420) ** 2) - ((y - 330) / 210) ** 2));
    for (const { top, end, power, lines } of veils) {
      const a = top(x), b = end(x), wide = b - a, t = (y - a) / wide; c = blend(c, light, power * 0.9 * step(7, 0, Math.abs(wide)) * Math.exp(-(((y - (a + b) / 2) / 1.1) ** 2))); // seen from its side a veil is a line
      if (t < -0.02 || t > 1.02) continue;
      const pinch = Math.min(1, 95 / (Math.abs(wide) + 38)), edge = Math.min(1, Math.max(0, Math.min(t, 1 - t) * Math.abs(wide)) / 1.4), body = 0.34 + 0.66 * (1 - clamp(t)) ** 1.6, silk = 0.86 + 0.14 * Math.cos(t * lines * 6.283 + x / 300), rim = Math.exp(-t * Math.abs(wide) / 2.4) * 0.5;
      c = blend(c, light, clamp(power * pinch * edge * (body * silk + rim) * (0.72 + 0.28 * Math.sin(x / 260 + lines))));
    }
    return c;
  });
}

/** For the pixel desktop: sixteen steps a channel, mixed by a pattern of four by four, and it repeats. */
export async function clouds(): Promise<Pixels> {
  const sky = rgb("#4488cc"), white = rgb("#ffffff"), shade = rgb("#9fbce0"), N = 5, field = (x: number, y: number) => { const u = (x / 512) * N, v = (y / 512) * N * 1.6, w = cloudy(u, v, 5, 3, N) - 0.5; return cloudy(u + w * 0.5 + 20 * N, v + w * 0.4 + 20 * N, 23, 7, N); };
  const p = await paint(512, 512, 1, (x, y) => { const d = field(x, (y * 5) / 8), thick = step(0.5, 0.63, d), lit = clamp(0.66 + (d - field(x - 8, ((y - 12) * 5) / 8)) * 4.5); return blend(sky, blend(shade, white, lit), thick); });
  const pattern = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; p.rgba.forEach((v, i) => { if (i % 4 === 3) return; const at = i >> 2, m = (pattern[((at >> 9) & 3) * 4 + (at & 3)]! + 0.5) / 16; p.rgba[i] = Math.min(15, Math.floor(v / 17 + m)) * 17; });
  return p;
}
