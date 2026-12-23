// A small pixel editor for the classic set and its cursors: every call lands on whole pixels, nothing is smoothed.
import type { Pixels, Point } from "./kit.ts";

export type Palette = Readonly<Record<string, string>>;
/** The sixteen system colours and the shades the era added, by one letter each. A dot or a space is clear. */
export const P = {
  K: "#000000", W: "#ffffff", g: "#c0c0c0", d: "#808080", l: "#dfdfdf", D: "#404040", R: "#ff0000", r: "#800000", Y: "#ffff00", y: "#808000", G: "#00ff00", n: "#008000", C: "#00ffff", c: "#008080", B: "#0000ff", b: "#000080", M: "#ff00ff", m: "#800080",
  o: "#ff8000", O: "#ffc080", t: "#c08040", T: "#804000", s: "#a6caf0", S: "#4080e0", p: "#ff8080", e: "#ffffc0", f: "#ffe060", F: "#e0a020", i: "#c0c0ff", v: "#a040e0", h: "#60c060",
} as const;

/** The corners of the closed shapes in path data (M, L, C with absolute numbers), for drawings the smooth sets have as curves. */
export const corners = (d: string): Point[][] => d.split("Z").filter(Boolean).map((shape) => {
  const out: Point[] = [];
  for (const [, op, rest] of shape.matchAll(/([MLC])([^MLC]*)/g)) { const v = rest!.trim().split(/[\s,]+/).map(Number), [a, b] = out.at(-1) ?? [0, 0]; if (op === "C") for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t, at = (p: number, k: number) => u * u * u * p + 3 * u * u * t * v[k]! + 3 * u * t * t * v[k + 2]! + t * t * t * v[k + 4]!; out.push([at(a, 0), at(b, 1)]); } else out.push([v[0]!, v[1]!]); }
  return out;
});

export class Grid {
  readonly cells: (string | undefined)[];
  constructor(readonly w: number, readonly h = w) { this.cells = new Array(w * h); }
  get(x: number, y: number) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? undefined : this.cells[y * this.w + x]; }
  dot(x: number, y: number, c?: string) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y * this.w + x] = c; return this; }
  fill(x: number, y: number, w: number, h: number, c?: string) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, c); return this; }
  row(x: number, y: number, w: number, c?: string) { return this.fill(x, y, w, 1, c); }
  col(x: number, y: number, h: number, c?: string) { return this.fill(x, y, 1, h, c); }
  frame(x: number, y: number, w: number, h: number, c: string, right = c) { return this.row(x, y, w - 1, c).col(x, y, h - 1, c).row(x, y + h - 1, w, right).col(x + w - 1, y, h, right); }
  line(p: readonly Point[], c: string) { for (let i = 1; i < p.length; i++) { let [x, y] = p[i - 1]!; const [X, Y] = p[i]!, dx = Math.abs(X - x), dy = -Math.abs(Y - y), sx = Math.sign(X - x), sy = Math.sign(Y - y); let e = dx + dy; for (;;) { this.dot(x, y, c); if (x === X && y === Y) break; const f = 2 * e; if (f >= dy) { e += dy; x += sx; } if (f <= dx) { e += dx; y += sy; } } } return this; }
  /** Pixels whose middle lies inside the polygon; corners are given at pixel corners. */
  poly(p: readonly Point[], c: string | ((x: number, y: number) => string | undefined)) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { let inside = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[i]!, [bx, by] = p[j]!; if (ay > y + 0.5 !== by > y + 0.5 && x + 0.5 < ((bx - ax) * (y + 0.5 - ay)) / (by - ay) + ax) inside = !inside; } if (inside) { const v = typeof c === "string" ? c : c(x, y); if (v) this.dot(x, y, v); } }
    return this;
  }
  oval(x: number, y: number, w: number, h: number, c?: string | ((x: number, y: number) => string)) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = (i + 0.5 - w / 2) / (w / 2), b = (j + 0.5 - h / 2) / (h / 2); if (a * a + b * b <= 1) this.dot(x + i, y + j, typeof c === "function" ? c(x + i, y + j) : c); } return this; }
  /** Every second pixel, the way the era mixed two colours. */
  weave(x: number, y: number, w: number, h: number, c: string, only?: string) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((x + i + y + j) % 2 === 0 && (only === undefined || this.get(x + i, y + j) === only)) this.dot(x + i, y + j, c); return this; }
  art(x: number, y: number, rows: string, palette: Palette = P) { rows.replace(/^\n|\n\s*$/g, "").split("\n").forEach((r, j) => [...r].forEach((k, i) => { if (k !== "." && k !== " ") this.dot(x + i, y + j, palette[k] ?? "#ff00ff"); })); return this; }
  put(o: Grid, x = 0, y = 0) { for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) { const c = o.get(i, j); if (c) this.dot(x + i, y + j, c); } return this; }
  /** Outlines what is drawn so far: clear pixels that touch it. */
  rim(light: string, dark = light) { const near = (x: number, y: number) => this.get(x, y) !== undefined, add: [number, number, string][] = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!near(x, y)) { if (near(x - 1, y) || near(x, y - 1)) add.push([x, y, dark]); else if (near(x + 1, y) || near(x, y + 1)) add.push([x, y, light]); } for (const [x, y, c] of add) this.dot(x, y, c); return this; }
  /** Puts the grid in the middle of a larger clear square and makes every pixel `k` pixels wide. */
  pixels(side: number, k = 1): Pixels { const m = (side - this.w) / 2, q = (side - this.h) / 2, rgba = new Uint8Array(side * k * side * k * 4); for (let y = 0; y < side * k; y++) for (let x = 0; x < side * k; x++) { const c = this.get(Math.floor(x / k) - m, Math.floor(y / k) - q); if (c) for (let i = 0; i < 4; i++) rgba[(y * side * k + x) * 4 + i] = i < 3 ? parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16) : c.length > 7 ? parseInt(c.slice(7), 16) : 255; } return { width: side * k, height: side * k, rgba }; }
}
