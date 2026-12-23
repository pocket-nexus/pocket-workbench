// The classic set, in the manner of the late 1990s: pixels on the grid of the picture's own size and the system colours. Everything
// stands with its front to the viewer and its depth up and to the right. Light comes from the upper left, so an outline is grey
// there and black at the lower right; two colours are woven where a surface turns away from the light.
import { BOARDS } from "../../src/boards.ts";
import type { BoardId } from "../../src/contract.ts";
import type { IconName } from "../../src/desktop/icon-names.ts";
import type { Point } from "./kit.ts";
import { corners, Grid, P } from "./pixel.ts";
import { LAND } from "./shapes.ts";

const { K, W, g: SILVER, d: GREY, l: PALE, D: DIM, r: MAROON, Y: YELLOW, n: PINE, C: CYAN, b: NAVY, s: SKY, S: AZURE, e: CREAM, f: STRAW, F: GOLD } = P;
const RED = "#e02020", ROSE = "#ff9090", LEAF = "#20b020", MINT = "#a0f0a0", NIGHT = "#000040", PINK = "#ff60a0", TAN = "#e0a860", WOOD = "#a06020", ORANGE = "#ff9020";
type Tone = (x: number, y: number) => string;
/** From colour to colour along the light, with a woven step between two. */
const tone = (c: readonly string[], x: number, y: number, w: number, h: number): Tone => (a, b) => { const t = Math.max(0, Math.min(1, ((a - x) / w + (b - y) / h) / 2)), k = Math.round(t * (c.length - 1) * 2), i = k >> 1; return k % 2 && (a + b) % 2 ? c[i + 1]! : c[i]!; };
/** Draws on its own layer, outlines it by the set's rule, and puts it on the picture. */
function layer(g: Grid, draw: (l: Grid) => void, light: string = GREY, dark: string = K) { const l = new Grid(g.w, g.h); draw(l); g.put(l.rim(light, dark)); }
const paint = (g: Grid, x: number, y: number, w: number, h: number, c: string | Tone) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) g.dot(i, j, typeof c === "string" ? c : c(i, j)); };
/** A box: its front at (x, y), `d` pixels deep. `cut` takes the corners off. */
function slab(g: Grid, x: number, y: number, w: number, h: number, d: number, c: { front: string | Tone; top: string; side: string; cut?: number; lit?: string; dim?: string }) {
  const k = c.cut ?? 0, inset = (j: number) => { const e = Math.min(j, h - 1 - j); return e >= k ? 0 : k === 1 ? 1 : k === 2 ? 2 - e : e === 0 ? k : e === 1 ? k - 2 : 1; };
  layer(g, (l) => {
    for (let i = d; i > 0; i--) for (let j = 0; j < h; j++) { const s = inset(j); for (let a = s; a < w - s; a++) l.dot(x + i + a, y - i + j, a + i >= w - (j < k ? k - j : 0) && j + 1 > k * 0.5 ? c.side : c.top); }
    for (let j = 0; j < h; j++) { const s = inset(j); for (let a = s; a < w - s; a++) l.dot(x + a, y + j, typeof c.front === "string" ? c.front : c.front(x + a, y + j)); }
    if (c.lit) { const s = inset(0); l.row(x + s, y, w - 2 * s, c.lit).col(x, y + s, h - 2 * s, c.lit); for (let j = 1; j < k; j++) l.dot(x + inset(j), y + j, c.lit); }
    if (c.dim) { const s = inset(0); l.row(x + s, y + h - 1, w - 2 * s, c.dim).col(x + w - 1, y + s, h - 2 * s, c.dim); for (let j = 1; j < k; j++) l.dot(x + w - 1 - inset(j), y + h - 1 - j, c.dim); }
  });
}
/** Part of a ring; angles run clockwise from the top. */
function ring(g: Grid, cx: number, cy: number, r0: number, r1: number, a: number, b: number, c: string) { for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const p = x + 0.5 - cx, q = y + 0.5 - cy, r = Math.hypot(p, q); if (r < r0 || r > r1) continue; const t = ((Math.atan2(p, -q) * 180) / Math.PI + 720 - a) % 360; if (t <= b - a) g.dot(x, y, c); } }
const pick = <T>(size: number, small: T, middle: T, large: T) => (size === 16 ? small : size < 40 ? middle : large);

// ---- signs that lie on other pictures
const TICK_BRACKETS: Record<number, string> = {
  16: `
..b..b..
.b....b.
b......b
.b....b.
..b..b..`,
  32: `
...bb....bb...
..bb......bb..
.bb........bb.
bb..........bb
.bb........bb.
..bb......bb..
...bb....bb...`,
  48: `
....bb......bb....
...bbb......bbb...
..bbb........bbb..
.bbb..........bbb.
bbb............bbb
.bbb..........bbb.
..bbb........bbb..
...bbb......bbb...
....bb......bb....`,
};
const QUESTIONS: Record<number, string> = {
  16: `
.xxxx.
xx..xx
....xx
...xx.
..xx..
......
..xx..`,
  32: `
..xxxxxx..
.xxx..xxx.
xxx....xxx
xxx....xxx
......xxx.
.....xxx..
....xxx...
....xxx...
..........
....xxx...
....xxx...`,
  48: `
...xxxxxxx...
..xxxxxxxxx..
.xxxx...xxxx.
xxxx.....xxxx
xxxx.....xxxx
.........xxxx
........xxxx.
.......xxxx..
......xxxx...
.....xxxx....
.....xxxx....
.....xxxx....
.............
.....xxxx....
.....xxxx....
.....xxxx....`,
};
const sign = (g: Grid, x: number, y: number, rows: string, c: string) => g.art(x, y, rows, { x: c, b: c });
function scene(g: Grid, x: number, y: number, w: number, h: number) {
  const horizon = Math.round(h * 0.62); paint(g, x, y, w, horizon, h > 9 ? tone([AZURE, SKY, SKY], x, y - h, w * 0.001 + 999, 2 * h) : SKY); if (h > 9) paint(g, x, y, w, Math.ceil(h * 0.3), AZURE); if (h > 9) g.weave(x, y + Math.ceil(h * 0.3), w, 1, SKY);
  const sun = Math.max(2, Math.round(h * 0.24)); g.oval(x + w - sun - Math.round(w * 0.14), y + Math.max(1, Math.round(h * 0.12)), sun, sun, YELLOW);
  const peak = Math.round(w * 0.34), tall = Math.round(h * 0.5); for (let i = 0; i < tall; i++) { const a = Math.max(x, x + peak - i), b = Math.min(x + w, x + peak + i + 1); g.row(a, y + horizon - tall + i, b - a, i < tall * 0.34 ? W : GREY); if (i >= tall * 0.34) g.row(x + peak + 1, y + horizon - tall + i, Math.max(0, b - x - peak - 1), DIM); }
  paint(g, x, y + horizon, w, h - horizon, LEAF); g.row(x, y + horizon, w, h > 6 ? "#80d040" : LEAF); if (h > 9) g.weave(x, y + h - Math.ceil(h * 0.18), w, Math.ceil(h * 0.18), PINE);
}
function pencil(g: Grid, x: number, y: number, long: number, thick: number) {
  // From the point at (x, y) up to the right; each step moves one pixel.
  layer(g, (l) => { for (let i = 0; i < long; i++) for (let k = 0; k < thick * 2; k++) { const a = x + i + ((k + 1) >> 1), b = y - i - (k >> 1) * -1 - thick + 1, end = long - i, wood = i < thick + 1; if (wood && (k < thick - 1 - i || k > thick + i)) continue; const c = i < 1 ? K : wood ? "#ffe0b0" : end <= Math.max(2, thick) ? ROSE : end <= Math.max(3, thick + 2) ? SILVER : k < thick * 0.7 ? CREAM : k < thick * 1.4 ? "#ffc820" : GOLD; l.dot(a, b, c); } }, K);
}
function lens(g: Grid, x: number, y: number, size: number, handle: number, thick: number) {
  layer(g, (l) => { const c = x + size / 2 - 0.5 + size * 0.34, q = y + size / 2 - 0.5 + size * 0.34; for (let i = 0; i < handle; i++) for (let k = 0; k < thick; k++) { l.dot(Math.round(c + i) + k, Math.round(q + i), i < 2 ? SILVER : k === 0 ? TAN : WOOD); l.dot(Math.round(c + i) + k, Math.round(q + i) + 1, i < 2 ? GREY : WOOD); } });
  layer(g, (l) => l.oval(x, y, size, size, SILVER)); const t = size > 12 ? 2 : 1; g.oval(x + t, y + t, size - 2 * t, size - 2 * t, K); g.oval(x + t + (size > 9 ? 1 : 0), y + t + (size > 9 ? 1 : 0), size - 2 * t - (size > 9 ? 2 : 0), size - 2 * t - (size > 9 ? 2 : 0), size > 9 ? tone([W, "#d0f0ff", SKY], x, y, size, size) : "#d0f0ff");
  const m = Math.round(size * 0.3); g.line([[x + m, y + m + Math.round(size * 0.16)], [x + m + Math.round(size * 0.16), y + m]], W);
}

// ---- things
function sheet(size: number, art: (g: Grid, x: number, y: number, w: number, h: number) => void, left = 0): Grid {
  const g = new Grid(size), [w, h, cut] = pick(size, [11, 13, 3], [22, 28, 6], [32, 42, 9]), x = ((size - w) >> 1) - left, y = (size - h) >> 1;
  layer(g, (l) => { l.fill(x, y, w, h, W); for (let i = 0; i < cut; i++) l.fill(x + w - cut + i, y, cut - i, i + 1, undefined); });
  if (size > 16) g.row(x + 1, y + h - 1, w - 1, PALE).col(x + w - 1, y + cut, h - cut, PALE);
  for (let i = 0; i < cut; i++) g.dot(x + w - cut + i, y + i, K); g.col(x + w - cut - 1, y, cut + 1, GREY).row(x + w - cut - 1, y + cut, cut + 1, GREY); for (let j = 1; j < cut; j++) g.row(x + w - cut, y + j, j, size > 16 ? PALE : SILVER);
  art(g, x, y, w, h); return g;
}
const text = (g: Grid, x: number, y: number, step: number, rows: readonly (readonly (readonly [string, number, number])[])[], tall = 1) => rows.forEach((r, i) => r.forEach(([c, from, long]) => g.fill(x + from, y + i * step, long, tall, c)));
const PURPLE = "#800080", BLUE = "#0000c0";
const PROGRAM = [[[PURPLE, 0, 5], [BLUE, 6, 7]], [[BLUE, 2, 5], [MAROON, 8, 6]], [[PINE, 2, 9]], [[BLUE, 2, 3], [PURPLE, 6, 5]], [[BLUE, 0, 3]]] as const;
function folder(size: number, open: boolean): Grid {
  const g = new Grid(size), [x, y, w, h, tab, t] = pick(size, [1, 3, 13, 10, 5, 1], [2, 6, 27, 21, 10, 2], [3, 9, 40, 31, 15, 3]), skin = (top: number, wide: number, tall: number): Tone => (size === 16 ? () => STRAW : tone([CREAM, STRAW, STRAW, "#f8c840"], x, top, wide, tall));
  layer(g, (l) => { paint(l, x, y, w, h, "#e8c040"); l.fill(x + 1, y - t, tab, t, "#e8c040"); if (size > 16) l.dot(x + tab + 1, y - 1, "#e8c040").row(x, y, w, CREAM).row(x + 1, y - t, tab, CREAM); });
  if (open) {
    const paper = pick(size, 1, 2, 3); layer(g, (l) => l.fill(x + paper, y + paper - 1, w - 2 * paper - 1, h - paper, W)); if (size > 16) for (let i = 0; i < pick(size, 0, 2, 3); i++) g.row(x + paper + 3, y + paper + 1 + i * 2, w - 2 * paper - 9, SILVER);
    const top = y + pick(size, 4, 8, 12), lean = pick(size, 2, 4, 6), tall = y + h - top, face = skin(top, w + lean, tall);
    layer(g, (l) => { for (let j = 0; j < tall; j++) { const s = Math.round((lean * (tall - 1 - j)) / (tall - 1)); paint(l, x + s, top + j, w - 1, 1, face); } l.row(x + lean, top, w - 1, CREAM); });
  } else { const top = y + pick(size, 2, 4, 5); layer(g, (l) => { paint(l, x, top, w + 1, y + h - top, skin(top, w, h)); l.row(x, top, w + 1, W).col(x, top, y + h - top, size > 16 ? W : CREAM); if (size > 16) l.row(x + 1, y + h - 1, w, GOLD).col(x + w, top + 1, y + h - top - 1, GOLD); }); }
  return g;
}
function computer(size: number): Grid {
  const g = new Grid(size), k = { front: SILVER, top: PALE, side: GREY, lit: W, dim: size > 16 ? "#a0a0a0" : GREY };
  if (size === 16) { slab(g, 1, 12, 12, 2, 2, { ...k, dim: SILVER }); slab(g, 2, 2, 10, 8, 1, k); g.fill(3, 3, 8, 6, K).fill(4, 4, 7, 5, "#008080").fill(4, 4, 3, 2, CYAN).dot(11, 12, LEAF); return g; }
  const [mx, my, mw, mh, md, cx, cy, cw, ch, cd] = pick(size, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [4, 5, 21, 16, 3, 1, 24, 26, 6, 4], [6, 7, 31, 24, 5, 2, 36, 38, 9, 6]);
  slab(g, cx, cy, cw, ch, cd, k); const mid = cx + cw; g.fill(cx + 3, cy + Math.round(ch * 0.4), Math.round(cw * 0.3), 1, GREY).fill(cx + 3, cy + Math.round(ch * 0.4) + 1, Math.round(cw * 0.3), 1, W).fill(mid - Math.round(cw * 0.36), cy + 2, Math.round(cw * 0.26), 1, DIM).fill(mid - 4, cy + ch - 3, 2, 1, "#00e000"); if (size > 32) g.fill(mid - 14, cy + 4, 10, 1, W);
  layer(g, (l) => l.fill(mx + (mw >> 1) - pick(size, 0, 5, 7), my + mh + 1, pick(size, 0, 11, 15), pick(size, 0, 2, 3), GREY)); slab(g, mx, my, mw, mh, md, k);
  const b = pick(size, 0, 2, 3), sx = mx + b, sy = my + b, sw = mw - 2 * b, sh = mh - 2 * b - pick(size, 0, 1, 2); g.fill(sx, sy, sw, sh, GREY).fill(sx + 1, sy + 1, sw - 1, sh - 1, W).fill(sx + 1, sy + 1, sw - 2, sh - 2, K); paint(g, sx + 2, sy + 2, sw - 4, sh - 4, "#008080");
  const px = sx + 2, py = sy + 2, pw = sw - 4, ph = sh - 4; g.fill(px, py + ph - 2, pw, 2, SILVER).fill(px, py + ph - 2, 3, 2, W); g.fill(px + 1, py + 1, 2, 2, STRAW); if (size > 32) g.fill(px + 1, py + 5, 2, 2, W).fill(px + 1, py + 9, 2, 2, SKY); const wx = px + pick(size, 0, 5, 7), ww = pick(size, 0, 8, 12), wh = pick(size, 0, 4, 9); g.fill(wx, py + 2, ww, wh, W).fill(wx, py + 2, ww, size > 32 ? 2 : 1, NAVY);
  g.fill(mx + mw - pick(size, 0, 4, 6), my + mh - 2, pick(size, 0, 2, 3), 1, "#00e000"); return g;
}
function chipBoard(size: number): Grid {
  const g = new Grid(size), pcb = { front: "#009048", top: "#60d090", side: "#005028", lit: "#60d090", dim: "#006838" };
  if (size === 16) { layer(g, (l) => { for (const i of [4, 7, 10]) l.fill(i, 1, 1, 13, STRAW).fill(1, i, 13, 1, STRAW); }, WOOD, K); slab(g, 3, 3, 9, 9, 0, { front: DIM, top: DIM, side: DIM, lit: "#909090" }); g.dot(5, 5, W).fill(5, 8, 5, 1, SILVER); return g; }
  const [x, y, w, h, d, c, u] = pick(size, [0, 0, 0, 0, 0, 0, 0], [1, 5, 28, 22, 2, 11, 2], [2, 8, 42, 33, 3, 17, 2]); slab(g, x, y, w, h, d, pcb);
  const cx = x + ((w - c) >> 1) + 1, cy = y + ((h - c) >> 1), v = "#70e0a0"; for (const [p] of size > 32 ? [[[[x + 3, y + 8], [x + 6, y + 8], [cx - 3, cy + 1]]], [[[x + 3, y + 12], [x + 5, y + 12], [cx - 3, cy + 5]]], [[[x + w - 4, y + h - 6], [x + w - 7, y + h - 6], [cx + c + 2, cy + c - 2]]], [[[x + 4, y + h - 5], [x + 9, y + h - 5], [cx - 1, cy + c + 2]]]] as [Point[]][] : [[[[x + 2, y + 5], [x + 4, y + 5], [cx - 2, cy + 1]]], [[[x + w - 3, y + h - 4], [x + w - 5, y + h - 4], [cx + c + 1, cy + c - 2]]]] as [Point[]][]) g.line(p, v);
  for (let i = 1; i < c - 1; i += u) g.fill(cx + i, cy - 2, 1, c + 4, STRAW).fill(cx - 2, cy + i, c + 4, 1, STRAW); slab(g, cx, cy, c, c, 0, { front: size > 32 ? tone(["#505050", DIM, "#282828"], cx, cy, c, c) : DIM, top: DIM, side: DIM, lit: "#909090", dim: K }); g.fill(cx + 2, cy + 2, size > 32 ? 2 : 1, size > 32 ? 2 : 1, W).fill(cx + 3, cy + (c >> 1) + 1, c - 6, 1, SILVER); if (size > 32) g.fill(cx + 3, cy + (c >> 1) + 3, c - 9, 1, SILVER);
  const j = pick(size, 0, 4, 6), jh = pick(size, 0, 6, 9); slab(g, x + 1, y + h - jh - pick(size, 0, 5, 9), j, jh, 0, { front: W, top: W, side: W, dim: SILVER }); slab(g, x + w - j - 2, y + 2, j, j, 0, { front: SILVER, top: W, side: W, lit: W, dim: GREY }); g.fill(x + w - j - 2, y + j + pick(size, 0, 4, 7), 2, pick(size, 0, 1, 2), "#ff4040").fill(x + w - j + pick(size, 0, 1, 2), y + j + pick(size, 0, 4, 7), 2, pick(size, 0, 1, 2), YELLOW); if (size > 32) for (const [a, b] of [[3, 2], [3, h - 5]]) g.fill(x + a!, y + b!, 2, 2, STRAW);
  return g;
}
const BUG: Record<number, string> = {
  16: `
...K...K...
....K.K....
...KKKKK...
K.KKKWKKK.K
.KKRRKRRKK.
..KRKRRRKK.
.KpRRKRRRK.
KKpKRKRKRKK
.KpRRKRRRK.
.KRRRKRRrK.
KKRKRKRKrKK
..KRRKRrK..
.K.KKKKK.K.`,
  32: `
......K.....K.......
.......K...K........
.......KKKKK........
.K....KKKKKKK....K..
.K...KKWKKKWKK...K..
..K..KKKKKKKKK..K...
..KKKRRRRKRRRRKKK...
....KRRRRKRRRRRK....
...KppRRRKRRKKRRK...
...KpRKKRKRRKKRRK...
...KpRKKRKRRRRRrK...
KKKKpRRRRKRRRRRrKKKK
...KpRRRRKRRRRRrK...
...KRRRRRKRKKRrrK...
...KRRKKRKRKKRrrK...
...KKRKKRKRRRRrKK...
..K.KRRRRKRRRrrK.K..
.K...KRRRKRRrrK...K.
.K....KKRKRrKK....K.
........KKK.........`,
};
function bug(size: number): Grid {
  const g = new Grid(size), c = { ...P, R: RED, r: "#a00000", p: ROSE };
  if (size === 16) return g.art(2, 1, BUG[16]!, c);
  if (size === 32) { g.art(1, 1, BUG[32]!, c); lens(g, 13, 13, 13, 6, 3); return g; }
  const legs: Point[][] = [[[11, 14], [6, 10], [6, 7]], [[9, 21], [3, 21]], [[10, 28], [5, 32], [5, 35]], [[27, 14], [32, 10], [32, 7]], [[29, 21], [35, 21]], [[17, 6], [14, 2]], [[21, 6], [24, 2]]]; for (const l of legs) { g.line(l, K); g.line(l.map(([x, y]) => [x, y + 1] as Point), K); }
  layer(g, (l) => l.oval(13, 5, 13, 11, DIM), K); g.fill(15, 8, 2, 2, W).fill(22, 8, 2, 2, W); layer(g, (l) => l.oval(8, 11, 23, 25, tone([ROSE, RED, RED, "#a00000"], 8, 11, 23, 25)), K);
  g.fill(19, 11, 1, 25, K); for (const [x, y, d] of [[11, 16, 5], [23, 16, 5], [10, 24, 5], [24, 24, 5], [15, 30, 3], [21, 30, 3]]) g.oval(x!, y!, d!, d!, K); g.line([[12, 15], [15, 13]], W); lens(g, 20, 20, 19, 8, 4); return g;
}
function terminal(size: number): Grid {
  const g = new Grid(size), [x, y, w, h, bar] = pick(size, [1, 2, 13, 11, 2], [1, 4, 28, 23, 4], [2, 6, 43, 35, 6]); layer(g, (l) => l.fill(x, y, w, h, SILVER)); if (size > 16) g.row(x, y, w, W).col(x, y, h, W).row(x + 1, y + h - 1, w - 1, GREY).col(x + w - 1, y + 1, h - 1, GREY);
  const m = size > 16 ? 2 : 1, half = w - 2 * m; paint(g, x + m, y + m, half, bar, size > 32 ? (a) => (a < x + w * 0.5 ? NAVY : a < x + w * 0.62 ? "#0030a0" : "#1060c8") : NAVY); if (size > 16) for (let i = 0; i < 3; i++) { const b = pick(size, 0, 2, 4); g.fill(x + w - m - 1 - (b + 1) * (i + 1) + (size > 32 ? 1 : 0), y + m + 1, b, b, SILVER); } else g.dot(x + w - 3, y + 1, W).dot(x + w - 5, y + 1, W);
  const ty = y + m + bar + (size > 16 ? 1 : 0), th = y + h - m - ty; g.fill(x + m, ty, half, th, K); if (size > 16) g.row(x + m, ty - 1, half, GREY);
  const p = pick(size, 2, 3, 5), px = x + m + pick(size, 1, 3, 4), py = ty + pick(size, 1, 3, 5), thick = pick(size, 1, 2, 3); for (let i = 0; i <= 2 * p; i++) g.fill(px + (i <= p ? i : 2 * p - i), py + i, thick, 1, "#40ff40"); g.fill(px + p + thick + pick(size, 1, 2, 4), py + 2 * p + 1 - pick(size, 1, 2, 2), pick(size, 4, 7, 11), pick(size, 1, 2, 2), W); return g;
}
function panel(size: number): Grid {
  const g = new Grid(size), [x, y, w, h, d, b] = pick(size, [1, 2, 13, 9, 1, 1], [1, 4, 28, 19, 1, 2], [2, 6, 42, 29, 2, 3]), tw = pick(size, 5, 10, 16), tx = x + ((w - tw) >> 1), ty = y + h, th = pick(size, 3, 7, 10);
  layer(g, (l) => { l.fill(tx, ty - 1, tw, th, ORANGE).fill(tx + 1, ty + th - 1, tw - 2, 1, ORANGE); if (size > 16) l.row(tx, ty + 1, tw, "#a05000").col(tx, ty, th - 1, "#ffc080").col(tx + tw - 1, ty, th - 1, "#c06000"); }); for (let i = 1; i < tw - 1; i += 2) g.fill(tx + i, ty + th - pick(size, 1, 3, 4), 1, pick(size, 1, 2, 3), CREAM);
  slab(g, x, y, w, h, d, { front: SILVER, top: PALE, side: GREY, lit: W, dim: size > 16 ? "#a0a0a0" : GREY }); g.fill(x + b, y + b, w - 2 * b, h - 2 * b, K); const m = size > 16 ? 1 : 0; scene(g, x + b + m, y + b + m, w - 2 * b - 2 * m, h - 2 * b - 2 * m); return g;
}
function palette(size: number): Grid {
  const g = new Grid(size), [x, y, w, h] = pick(size, [1, 4, 13, 10], [1, 7, 27, 21], [2, 10, 41, 32]), dot = pick(size, 2, 5, 7), skin = size > 16 ? tone(["#ffe0b0", TAN, TAN, "#c08040"], x, y, w, h) : TAN;
  layer(g, (l) => l.oval(x, y, w, h, skin).oval(x + Math.round(w * 0.56), y + Math.round(h * 0.72), Math.round(w * 0.4), Math.round(h * 0.52)));
  const hole = pick(size, 2, 4, 6), hx = x + Math.round(w * 0.27), hy = y + Math.round(h * 0.64); if (size > 16) { g.oval(hx - 1, hy - 1, hole + 2, hole + 1, WOOD); g.oval(hx, hy, hole, hole - 1); } else g.fill(4, 10, 2, 1, undefined);
  for (const [c, a, b, lit] of [[RED, 0.1, 0.38, ROSE], [YELLOW, 0.24, 0.13, W], [LEAF, 0.46, 0.07, MINT], [AZURE, 0.68, 0.18, SKY]] as const) { const px = x + Math.round(w * a), py = y + Math.round(h * b) + (size === 16 ? 1 : 0); if (size > 16) layer(g, (l) => l.oval(px, py, dot, dot - 1, c), WOOD, WOOD); else g.fill(px, py, dot, dot, c); if (size > 16) g.fill(px + 1, py + 1, size > 32 ? 2 : 1, 1, lit); }
  const bx = pick(size, 7, 14, 21), by = pick(size, 11, 22, 33), long = pick(size, 8, 16, 24), t = pick(size, 1, 2, 3);
  layer(g, (l) => { for (let i = 0; i < long; i++) for (let k = 0; k < t; k++) { const c = i < long * 0.22 ? RED : i < long * 0.4 ? SILVER : k === 0 ? SKY : AZURE; l.dot(bx + i + k, by - i, c); l.dot(bx + i + k, by - i - (i ? 1 : 0), i < long * 0.22 ? (k ? RED : ROSE) : i < long * 0.4 ? W : k === t - 1 && t > 1 ? NAVY : c); } }, K); return g;
}
function book(size: number): Grid {
  const g = new Grid(size), [x, y, w, h, d] = pick(size, [2, 3, 10, 11, 2], [4, 5, 20, 25, 4], [6, 7, 30, 38, 5]);
  layer(g, (l) => { l.fill(x, y, w, h, NAVY); for (let i = 1; i <= d; i++) { l.row(x + i, y - i, w, i === d ? AZURE : W).col(x + w - 1 + i, y - i, h, i === d ? AZURE : i % 2 ? W : SILVER); } if (size > 16) for (let i = 2; i < d; i += 2) l.row(x + i, y - i, w, SILVER); });
  const skin = size > 16 ? tone(["#80a8f0", AZURE, "#2858b0"], x, y, w, h) : AZURE; paint(g, x, y, w, h, skin); g.row(x, y, w, SKY).col(x, y, h, SKY); const s = pick(size, 1, 3, 4); g.fill(x + s, y, 1, h, NAVY); if (size > 16) g.fill(x + s + 1, y, 1, h, SKY).row(x + 1, y + h - 1, w - 1, NAVY).col(x + w - 1, y + 1, h - 1, NAVY);
  const q = QUESTIONS[size]!, qw = pick(size, 6, 10, 13), qh = pick(size, 7, 11, 16), qx = x + s + 1 + ((w - s - 1 - qw) >> 1), qy = y + ((h - qh) >> 1); if (size > 16) sign(g, qx + 1, qy + 1, q, K); sign(g, qx, qy, q, YELLOW); return g;
}
const SMALL_LAND = `
...xxxx....
..xxxx...x.
.xxxx...xxx
.xxx...xxxx
..xx....xxx
...xx...xxx
....xxx..xx
....xxx..x.
....xx.....
....x......`;
function globe(size: number): Grid {
  const g = new Grid(size), d = pick(size, 14, 28, 42), o = (size - d) >> 1, x = o, y = o; layer(g, (l) => l.oval(x, y, d, d, size > 16 ? tone(["#c0e8ff", AZURE, AZURE, "#1040a0", NAVY], x, y, d, d) : AZURE)); const inside = (i: number, j: number) => { const a = (i + 0.5 - x - d / 2) / (d / 2), b = (j + 0.5 - y - d / 2) / (d / 2); return a * a + b * b <= 1; };
  if (size === 16) g.art(x + 2, y + 2, SMALL_LAND, { x: LEAF });
  else { const land = tone(["#c0f080", LEAF, LEAF, PINE], x, y, d, d), l = new Grid(size); for (const part of corners(LAND)) l.poly(part.map(([a, b]) => [(a * d) / 41 + x - (3.4 * d) / 41, (b * d) / 41 + y - (3.4 * d) / 41]), K); for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (inside(i, j)) { if (l.get(i, j)) g.dot(i, j, land(i, j)); else if (l.get(i - 1, j) || l.get(i, j - 1)) g.dot(i, j, "#1c4c98"); } }
  const m = pick(size, 3, 6, 9); if (size > 16) g.line([[x + m - 2, y + m + 3], [x + m + 3, y + m - 2]], W).line([[x + m - 1, y + m + 3], [x + m + 3, y + m - 1]], W); else g.dot(x + 3, y + 3, W); return g;
}
function bin(size: number): Grid {
  const g = new Grid(size), [x, y, w, h, taper, lip] = pick(size, [2, 5, 11, 9, 1, 1], [4, 8, 23, 21, 3, 2], [6, 12, 35, 32, 5, 3]);
  const ball = (cx: number, cy: number, d: number) => layer(g, (l) => { l.oval(cx, cy, d, d - 1, W); if (d > 4) { l.line([[cx + 2, cy + d - 4], [cx + (d >> 1), cy + 2], [cx + d - 3, cy + (d >> 1)]], SILVER); l.weave(cx + (d >> 1), cy + (d >> 1), d >> 1, d >> 1, PALE, W); } }); const b = pick(size, 6, 11, 16); ball(x + pick(size, 0, 2, 3), y - pick(size, 3, 6, 9), b); ball(x + w - b - pick(size, 0, 2, 3), y - pick(size, 4, 5, 7), b);
  layer(g, (l) => { for (let j = 0; j < h; j++) { const s = Math.round((taper * j) / (h - 1)); for (let i = s; i < w - s; i++) { const t = (i - s) / (w - 2 * s - 1); l.dot(x + i, y + j, t < 0.12 ? W : t < 0.55 ? PALE : t < 0.8 ? SILVER : "#a0a0a0"); } } });
  const ribs = pick(size, 3, 5, 7); for (let r = 1; r <= ribs; r++) { const t = r / (ribs + 1); for (let j = lip + 1; j < h - pick(size, 1, 2, 3); j++) { const s = (taper * j) / (h - 1), i = Math.round(s + t * (w - 1 - 2 * s)); g.dot(x + i, y + j, GREY); if (size > 16) g.dot(x + i + 1, y + j, W); } }
  if (size > 16) { g.row(x + taper + 1, y + h - 1, w - 2 * taper - 2, GREY); if (size > 32) g.row(x + taper + 1, y + h - 3, w - 2 * taper - 2, W).row(x + taper + 1, y + h - 2, w - 2 * taper - 2, GREY); } layer(g, (l) => { l.fill(x - 1, y - 1, w + 2, lip, SILVER).row(x - 1, y - 1, w + 2, W); if (lip > 1) l.row(x, y - 2 + lip, w + 1, GREY); }); return g;
}
/** Eight teeth: four bars through the middle, so that it stays even on the grid. */
function cog(g: Grid, cx: number, cy: number, r: number, body: number, half: number, hole: number, c: readonly string[]) {
  const inside = (x: number, y: number) => { const p = x + 0.5 - cx, q = y + 0.5 - cy, d = Math.hypot(p, q); if (d <= hole) return false; if (d <= body) return true; const m = Math.SQRT1_2, u = Math.abs(p + q) * m, v = Math.abs(p - q) * m; return (Math.abs(p) <= half && Math.abs(q) <= r) || (Math.abs(q) <= half && Math.abs(p) <= r) || (u <= half && v <= r * 0.98) || (v <= half && u <= r * 0.98); }, t = tone(c, cx - r, cy - r, 2 * r, 2 * r);
  layer(g, (l) => { for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (inside(x, y)) l.dot(x, y, !inside(x - 1, y) || !inside(x, y - 1) ? W : !inside(x + 1, y) || !inside(x, y + 1) ? GREY : t(x, y)); });
  if (r > 8) { const groove = body - (r > 14 ? 3.4 : 2.4); ring(g, cx, cy, groove - 0.9, groove, -135, 45, GREY); ring(g, cx, cy, groove - 0.9, groove, 45, 225, W); }
}
function gears(size: number): Grid {
  const g = new Grid(size), steel = [PALE, SILVER, SILVER, "#a0a0a0"], brass = [CREAM, STRAW, GOLD]; if (size === 16) { cog(g, 7.5, 7.5, 6.5, 4.8, 1.2, 1.6, [SILVER]); return g; }
  if (size === 32) { cog(g, 12, 12, 11, 8.2, 2, 3.2, steel); cog(g, 23.5, 23.5, 6.5, 4.8, 1.2, 1.6, brass); } else { cog(g, 18, 18, 17, 12.8, 3, 5, steel); cog(g, 35, 35, 10, 7.4, 2, 3, brass); } return g;
}

// ---- boards
const LOOK: Record<BoardId, { size: readonly [readonly number[], readonly number[], readonly number[]]; front: string; lit: string; top: string; side: string; dim: string }> = {
  tab5: { size: [[1, 4, 13, 8, 1, 1, 1], [1, 8, 28, 17, 2, 2, 2], [1, 11, 43, 27, 3, 2, 3]], front: "#f0f0f0", lit: W, top: PALE, side: GREY, dim: SILVER },
  stopwatch: { size: [[2, 2, 12, 12, 1, 0, 1], [3, 4, 24, 24, 2, 0, 2], [4, 7, 36, 36, 4, 0, 3]], front: DIM, lit: GREY, top: GREY, side: "#282828", dim: K },
  sticks3: { size: [[4, 2, 7, 12, 1, 1, 1], [8, 4, 13, 26, 3, 1, 2], [12, 6, 19, 39, 5, 2, 2]], front: DIM, lit: GREY, top: GREY, side: "#282828", dim: "#282828" },
  atoms3: { size: [[1, 3, 11, 11, 2, 1, 2], [3, 8, 20, 20, 6, 2, 3], [5, 12, 29, 29, 9, 3, 4]], front: "#f0f0f0", lit: W, top: PALE, side: GREY, dim: SILVER },
  atoms3r: { size: [[1, 3, 11, 11, 2, 1, 2], [3, 8, 20, 20, 6, 2, 3], [5, 12, 29, 29, 9, 3, 4]], front: "#a0a0a0", lit: PALE, top: SILVER, side: DIM, dim: GREY },
  corep4x: { size: [[1, 2, 12, 12, 1, 1, 1], [2, 6, 23, 23, 4, 2, 2], [3, 9, 35, 35, 6, 3, 3]], front: GREY, lit: SILVER, top: W, side: SILVER, dim: DIM },
  mosaicox: { size: [[1, 2, 12, 12, 1, 2, 1], [2, 6, 23, 23, 4, 4, 1], [3, 9, 35, 35, 6, 6, 2]], front: "#202020", lit: GREY, top: SILVER, side: GREY, dim: K },
  d125: { size: [[1, 4, 13, 8, 0, 0, 1], [1, 7, 29, 18, 1, 1, 2], [1, 10, 44, 28, 2, 1, 3]], front: "#009048", lit: "#60d090", top: "#60d090", side: "#005028", dim: "#006838" },
};
const PIPS = [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]] as const;
/** The app of each board on its lit area. */
const APPS: Record<BoardId, (g: Grid, x: number, y: number, w: number, h: number, size: number) => void> = {
  tab5(g, x, y, w, h, size) { const cx = x + w / 2, cy = y + h / 2 + pick(size, 1, 0.5, 1), r = pick(size, 3, 5.6, 8.6), t = pick(size, 1.3, 1.6, 2.2); if (size > 16) ring(g, cx, cy, r - t, r, -135, 135, "#404080"); ring(g, cx, cy, r - t, r, -135, size > 16 ? 50 : 90, CYAN); if (size > 16) { const b = pick(size, 0, 3, 5), by = Math.round(cy - b / 2), n = size > 32 ? 2 : 1; g.oval(x + n, by, b, b, "#404080").oval(x + w - n - b, by, b, b, CYAN); if (size > 32) g.fill(x + n + 1, by + 2, 3, 1, W).fill(x + w - n - b + 1, by + 2, 3, 1, NAVY).fill(x + w - n - b + 2, by + 1, 1, 3, NAVY).art(Math.floor(cx) - 3, Math.floor(cy) - 2, "WWW.WWW\n..W...W\nWWW.WWW\nW...W..\nWWW.WWW", P); else g.fill(Math.floor(cx) - 1, Math.floor(cy) - 1, 2, 3, W); } },
  stopwatch(g, x, y, w, h, size) { const c = x + w / 2, q = y + h / 2; for (const [col, r, t, end] of pick(size, [[PINK, 4.4, 1.6, 270], [CYAN, 1.5, 9, 360]], [[PINK, 9.6, 2.1, 290], [YELLOW, 6.6, 2.1, 210], [CYAN, 3.6, 2.1, 140]], [[PINK, 14.6, 3.1, 290], [YELLOW, 10.2, 3.1, 215], [CYAN, 5.8, 3.1, 140]]) as [string, number, number, number][]) { if (size > 16) ring(g, c, q, r - t, r, 0, 360, col === PINK ? "#502048" : col === YELLOW ? "#484020" : "#104860"); ring(g, c, q, r - t, r, 0, end, col); } },
  sticks3(g, x, y, w, h, size) { const ink = "#201008"; g.fill(x, y, w, h, "#ff8020"); if (size === 16) { g.frame(x + ((w - 3) >> 1), y + ((h - 5) >> 1), 3, 5, ink); return; } const zero = size > 32 ? ".KK.\nK..K\nK..K\nK..K\nK..K\nK..K\n.KK." : "KKK\nK.K\nK.K\nK.K\nKKK", one = size > 32 ? "..K.\n.KK.\n..K.\n..K.\n..K.\n..K.\n..K." : ".K.\nKK.\n.K.\n.K.\n.K.", [dw, dh] = pick(size, [3, 5], [3, 5], [4, 7]), l = x + ((w - 2 * dw - 1) >> 1), up = y + ((h - 2 * dh - 2) >> 1); g.art(l, up, zero, P).art(l + dw + 1, up, one, P).art(l, up + dh + 2, zero, P).art(l + dw + 1, up + dh + 2, zero, P); },
  atoms3(g, x, y, w, _h, size) { const m = pick(size, 1, 0, 0), s = w - 2 * m, d = pick(size, 1, 2, 3); g.fill(x + m, y + m, s, s, W); if (size > 16) { for (const [a, b] of [[0, 0], [s - 1, 0], [0, s - 1], [s - 1, s - 1]]) g.dot(x + m + a!, y + m + b!, K); g.row(x + m + 1, y + m + s - 1, s - 2, SILVER); } const u = (s - d) / 2 - pick(size, 0, 1, 2); for (const [a, b] of PIPS) g.fill(Math.round(x + m + (s - d) / 2 + (a - 1) * u), Math.round(y + m + (s - d) / 2 + (b - 1) * u), d, d, RED); },
  atoms3r(g, x, y, w, h, size) { const ground = pick(size, 1, 3, 4); g.fill(x, y, w, h, "#90e0e0").fill(x, y + h - ground, w, ground, "#50c070"); if (size === 16) { const bw = w - 2, by = y + h - 4; g.fill(x + 1, by, bw, 4, YELLOW).dot(x + 1, by - 1, YELLOW).dot(x + bw, by - 1, YELLOW).dot(x + 2, by + 1, "#482040").dot(x + bw - 1, by + 1, "#482040"); return; } const pet = pick(size, "", ".K....K.\nKYKKKKYK\nKYYYYYYK\nKYKYYKYK\nKYYKKYYK\n.KKKKKK.", ".KK......KK.\nKYYK....KYYK\nKYYYKKKKYYYK\nKYYYYYYYYYYK\nKYYKYYYYKYYK\nKYYYYYYYYYYK\nKRRYKYYKYRRK\nKYYYYKKYYYYK\n.KKKKKKKKKK."), [pw, ph] = pick(size, [0, 0], [8, 6], [12, 9]), sun = pick(size, 0, 2, 4); g.fill(x + w - sun - 1, y + 1, sun, sun, CREAM).art(x + ((w - pw) >> 1), y + h - ph - 1, pet, { K: "#482040", Y: YELLOW, R: "#ff8080" }); },
  corep4x(g, x, y, w, h, size) { const m = pick(size, 1, 3, 5), s = w - 2 * m, top = y + pick(size, 1, 1, 2), t = pick(size, h - 4, h - 7, h - 9); paint(g, x + m, top, s, t, size > 16 ? (a, b) => { const k = Math.floor(((b - top) / t) * 5 + ((a + b) % 2 ? 0.5 : 0)); return ["#ffc040", "#ff9040", "#ff6070", "#c040a0", "#7030b0", "#7030b0"][k]!; } : ORANGE); const d = pick(size, 2, 5, 8); g.oval(x + ((w - d) >> 1), top + pick(size, 1, 2, 3), d, d, CREAM); if (size > 16) for (let i = 0; i < t * 0.34; i++) { const a = Math.round(s * 0.3), k = Math.min(i * 2, s); g.fill(Math.max(x + m, x + m + a - k), top + t - Math.floor(t * 0.34) + i, Math.min(s, a + k) - Math.max(0, a - k), 1, "#401870"); } const by = y + h - pick(size, 2, 3, 4), bh = size > 32 ? 2 : 1; g.fill(x + 1, by, w - 2, bh, "#505080").fill(x + 1, by, Math.round((w - 2) * 0.55), bh, W); if (size > 32) g.fill(x + Math.round((w - 2) * 0.55), by - 1, 3, 4, W); },
  mosaicox(g, x, y, w, h, size) { const n = pick(size, 3, 5, 6), bh = pick(size, 1, 2, 3), k = Math.floor((w + 1) / n), o = (w - n * k + 1) >> 1, top = y + pick(size, 1, 2, 3); [YELLOW, ORANGE, "#ff6060", "#d050a0"].slice(0, pick(size, 2, 4, 4)).forEach((c, j) => { for (let i = 0; i < n; i++) if (j < 3 || i % 2) g.fill(x + o + i * k, top + j * (bh + 1), k - 1, bh, c); }); const b = pick(size, 1, 2, 3), pw = pick(size, 3, 6, 10); g.fill(x + Math.round(w * 0.4), y + h - pick(size, 3, 6, 9), b, b, W).fill(x + Math.round(w * 0.34), y + h - pick(size, 1, 2, 4), pw, pick(size, 1, 1, 2), W); },
  d125(g, x, y, w, h, size) { const r = pick(size, 2.1, 4.6, 7.1), t = pick(size, 1.2, 1.5, 2.1), q = y + r + pick(size, 1, 1, 1.5), a = x + w * 0.26, b = x + w * 0.74; for (const [c, cx, end] of [[CYAN, a, 40], [PINK, b, 90]] as const) { if (size > 16) ring(g, cx, q, r - t, r, -130, 130, "#404080"); ring(g, cx, q, r - t, r, -130, size > 16 ? end : 130, c); if (size > 16) g.line([[Math.floor(cx), Math.floor(q)], [Math.floor(cx) + pick(size, 0, 1, 2), Math.floor(q) - pick(size, 0, 1, 2)]], W); } if (size > 16) [1, 2, 3, 2, 1, 2, 3, 2].forEach((v, i) => { const n = size > 32 ? 2 : 1, tall = Math.round(v * pick(size, 0, 0.7, 1.4)); g.fill(x + Math.round(w / 2) - 4 * (n + 1) + i * (n + 1), y + h - 1 - tall, n, tall, i % 2 ? ORANGE : YELLOW); }); },
};
function board(id: BoardId, size: number): Grid {
  const g = new Grid(size), look = LOOK[id], [x, y, w, h, d, cut, m] = look.size[pick(size, 0, 1, 2)] as [number, number, number, number, number, number, number];
  if (id === "stopwatch") {
    const k = pick(size, 2, 4, 6), knob = (kx: number, ky: number, c: string, lit: string) => layer(g, (l) => l.fill(kx, ky, k, k, c).row(kx, ky, k, lit)); knob(x + pick(size, 0, 1, 2), y + pick(size, 0, 1, 2), ORANGE, CREAM); knob(x + pick(size, 0, 1, 2), y + h - k - pick(size, 0, 1, 2), RED, ROSE);
    layer(g, (l) => { for (let i = d; i > 0; i--) l.oval(x + i, y - i, w, h, i > d / 2 ? look.side : GREY); l.oval(x, y, w, h, look.front); if (size > 16) for (let a = 0; a < 2; a++) ring(l, x + w / 2, y + h / 2, w / 2 - 1.2, w / 2, -80 + a * 180, 40 + a * 150, a ? K : SILVER); }); g.oval(x + m, y + m, w - 2 * m, h - 2 * m, K); if (size > 16) g.oval(x + m + 1, y + m + 1, w - 2 * m - 2, h - 2 * m - 2, NIGHT); APPS[id](g, x + m, y + m, w - 2 * m, h - 2 * m, size); return g;
  }
  slab(g, x, y, w, h, d, { ...look, cut }); const stick = id === "sticks3", gh = stick ? pick(size, 7, 16, 24) : h - 2 * m, gx = x + m, gy = y + m + (stick ? pick(size, 0, 1, 2) : 0), gw = w - 2 * m;
  if (id === "mosaicox") { for (let j = 0; j < gh; j++) { const e = Math.min(j, gh - 1 - j), s = e < cut - 1 ? cut - 1 - e : 0; g.row(gx + s, gy + j, gw - 2 * s, size > 16 ? NIGHT : K); } } else { g.fill(gx, gy, gw, gh, K); if (size > 16) g.fill(gx + 1, gy + 1, gw - 2, gh - 2, NIGHT); }
  const e = size > 16 ? pick(size, 0, 1, 2) : 0; APPS[id](g, gx + e, gy + e, gw - 2 * e, gh - 2 * e, size); if (stick) { const kw = pick(size, 3, 7, 10), ky = gy + gh + pick(size, 1, 3, 4); g.fill(x + ((w - kw) >> 1), ky, kw, pick(size, 1, 2, 3), "#2080ff"); if (size > 16) g.row(x + ((w - kw) >> 1), ky, kw, SKY); }
  if (id === "d125" && size > 16) for (const [a, b] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) g.dot(x + a!, y + b!, STRAW); return g;
}

/** A USB plug that points up, its cable to the right. */
function plug(s: number): Grid {
  const g = new Grid(s), k = pick(s, 1, 2, 3), cx = pick(s, 6, 13, 19), tw = pick(s, 5, 9, 13), bw = pick(s, 9, 15, 23), y = pick(s, 1, 2, 3), th = pick(s, 3, 6, 9), bh = pick(s, 7, 13, 20), at = (w: number) => cx - (w >> 1), end = y + th + bh, sw = pick(s, 3, 5, 7), sh = pick(s, 1, 3, 4);
  const wire = [[cx, end + sh], [cx, end + sh + pick(s, 1, 2, 3)], [cx + pick(s, 1, 2, 3), end + sh + pick(s, 2, 4, 6)], [cx + pick(s, 3, 6, 10), end + sh + pick(s, 2, 4, 6)], [cx + pick(s, 4, 8, 13), end + sh + pick(s, 1, 2, 3)], [cx + pick(s, 4, 8, 13), end - pick(s, 1, 2, 3)], [cx + pick(s, 5, 10, 16), end - pick(s, 3, 5, 7)], [cx + pick(s, 7, 14, 22), end - pick(s, 3, 5, 7)]] as Point[];
  layer(g, (l) => { for (let i = 0; i < Math.max(1, k); i++) for (let j = 0; j < Math.max(1, k); j++) l.line(wire.map(([a, b]) => [a + i, b + j]), i + j === 0 && k > 1 ? SILVER : GREY); }, K);
  layer(g, (l) => l.fill(at(sw), end, sw, sh + 1, GREY).col(at(sw), end, sh + 1, SILVER));
  layer(g, (l) => { l.fill(at(tw), y, tw, th + 1, SILVER).row(at(tw), y, tw, W).col(at(tw), y, th + 1, W).col(at(tw) + tw - 1, y + 1, th, GREY); if (s > 16) l.fill(at(tw) + 2, y + 2, tw - 4, pick(s, 1, 1, 2), DIM); });
  layer(g, (l) => { l.fill(at(bw), y + th, bw, bh, SILVER).row(at(bw), y + th, bw, W).col(at(bw), y + th, bh, W).row(at(bw), end - 1, bw, GREY).col(at(bw) + bw - 1, y + th, bh, GREY); for (const [a, b] of [[0, 0], [bw - 1, 0], [0, bh - 1], [bw - 1, bh - 1]]) l.dot(at(bw) + a!, y + th + b!, undefined); });
  const top = y + th; if (s === 16) g.col(cx, top + 1, 5, NAVY).dot(cx - 2, top + 2, NAVY).dot(cx - 2, top + 3, NAVY).dot(cx - 1, top + 4, NAVY).dot(cx + 2, top + 1, NAVY).dot(cx + 2, top + 2, NAVY).dot(cx + 1, top + 3, NAVY);
  else { const q = pick(s, 1, 1, 2), n = pick(s, 1, 9, 14); g.fill(cx - (q >> 1), top + 2, q, n, NAVY).fill(cx - 1 - (q >> 1), top + n + 1, q + 2, q + 1, NAVY).fill(cx - 1 - (q >> 1), top + 2 + q, q + 2, 1, NAVY); for (const [d, from] of [[-1, 0.42], [1, 0.26]] as const) { const r = pick(s, 1, 4, 6), Y = Math.round(top + 2 + n * from); for (let i = 0; i < q; i++) g.line([[cx - (q >> 1) + i, Y + r + q], [cx - (q >> 1) + i + d * r, Y + q], [cx - (q >> 1) + i + d * r, Y - q]], NAVY); g.fill(cx - (q >> 1) + d * r - 1, Y - q - 1, q + (d < 0 ? 2 : 2), q + 1, NAVY); } }
  return g;
}

const things: Partial<Record<IconName, (size: number) => Grid>> = {
  usb: plug,
  computer, devices: chipBoard, devtools: bug, console: terminal, screen: panel, appearance: palette, help: book, globe, trash: bin, settings: gears, folder: (s) => folder(s, false), "folder-open": (s) => folder(s, true),
  "file-code": (s) => sheet(s, (g, x, y, w, h) => { if (s > 16) text(g, x + pick(s, 0, 3, 5), y + pick(s, 0, 7, 9), pick(s, 0, 2, 3), PROGRAM.slice(0, 4)); const [bw, bh] = pick(s, [8, 5], [14, 7], [18, 9]); sign(g, x + ((w - bw + 1) >> 1), y + h - bh - pick(s, 2, 4, 6), TICK_BRACKETS[s]!, BLUE); }),
  "file-image": (s) => sheet(s, (g, x, y, w) => { const m = pick(s, 1, 3, 4), top = pick(s, 4, 9, 13), ph = pick(s, 7, 14, 21); g.frame(x + m, y + top, w - 2 * m, ph, K); scene(g, x + m + 1, y + top + 1, w - 2 * m - 2, ph - 2); }),
  "file-text": (s) => sheet(s, (g, x, y, w, h) => { const m = pick(s, 2, 4, 5), step = pick(s, 2, 3, 4); for (let j = pick(s, 3, 5, 7), i = 0; j < h - pick(s, 1, 3, 4); j += step, i++) g.row(x + m, y + j, i < 2 ? Math.round(w * 0.42) : i % 4 === 3 ? w - 2 * m - pick(s, 2, 4, 6) : w - 2 * m, s > 16 ? GREY : DIM); }),
  editor: (s) => { const g = sheet(s, (l, x, y, _w, h) => { if (s > 16) l.fill(x + pick(s, 0, 3, 4), y, 1, h, ROSE); text(l, x + pick(s, 2, 5, 7), y + pick(s, 3, 5, 7), pick(s, 2, 3, 4), s > 16 ? PROGRAM : [[[PURPLE, 0, 3]], [[BLUE, 0, 5]], [[PINE, 0, 4]], [[BLUE, 0, 3]]], 1); }, pick(s, 1, 3, 4)); pencil(g, pick(s, 6, 11, 17), pick(s, 13, 26, 40), pick(s, 8, 16, 24), pick(s, 1, 2, 3)); return g; },
};
for (const { id } of BOARDS) things[`board-${id}`] = (s) => board(id, s);

// ---- tools and states
const BLUES = [SKY, AZURE, NAVY] as const, GREENS = [MINT, LEAF, PINE] as const, REDS = [ROSE, RED, MAROON] as const;
type Three = readonly [string, string, string];
/** A flat shape with a light upper left edge and a dark lower right one. */
function raised(g: Grid, c: Three, draw: (l: Grid) => void) { layer(g, (l) => { const m = new Grid(l.w, l.h); draw(m); const on = (x: number, y: number) => m.get(x, y) !== undefined; for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (on(x, y)) l.dot(x, y, !on(x - 1, y) || !on(x, y - 1) ? c[0] : !on(x + 1, y) || !on(x, y + 1) ? c[2] : c[1]); }); }
const wedge = (g: Grid, x: number, y: number, n: number, left = false) => { for (let i = 0; i < n; i++) g.row(left ? x + n - 1 - i : x, y + i, i + 1, K).row(left ? x + n - 1 - i : x, y + 2 * n - 2 - i, i + 1, K); };
const coin = (g: Grid, size: number, c: Three) => { const d = size - 2, r = d / 2; layer(g, (l) => { l.oval(1, 1, d, d, c[1]); ring(l, 1 + r, 1 + r, r - (size > 20 ? 1.9 : 1.2), r, -80, 40, c[0]); ring(l, 1 + r, 1 + r, r - (size > 20 ? 1.9 : 1.2), r, 100, 220, c[2]); }); };
const stamp = (g: Grid, x: number, y: number, rows: string, c = W, under?: string) => { if (under) g.art(x + 1, y + 1, rows, { x: under }); return g.art(x, y, rows, { x: c }); };
const S16 = { tick: "........x\n.......xx\nx.....xx.\nxx...xx..\n.xx.xx...\n..xxx....\n...x.....", cross: "xx...xx\nxxx.xxx\n.xxxxx.\n..xxx..\n.xxxxx.\nxxx.xxx\nxx...xx", i: ".xx.\n.xx.\n....\nxxx.\n.xx.\n.xx.\n.xx.\nxxxx" };
const S32 = { tick: "..............xx\n.............xxx\n............xxx.\n...........xxx..\nxx........xxx...\nxxx......xxx....\n.xxx....xxx.....\n..xxx..xxx......\n...xxxxxx.......\n....xxxx........\n.....xx.........", cross: "xx.........xx\nxxx.......xxx\nxxxx.....xxxx\n.xxxx...xxxx.\n..xxxx.xxxx..\n...xxxxxxx...\n....xxxxx....\n...xxxxxxx...\n..xxxx.xxxx..\n.xxxx...xxxx.\nxxxx.....xxxx\nxxx.......xxx\nxx.........xx", i: "..xxxx..\n..xxxx..\n..xxxx..\n........\nxxxxxx..\nxxxxxx..\n..xxxx..\n..xxxx..\n..xxxx..\n..xxxx..\n..xxxx..\nxxxxxxxx\nxxxxxxxx" };
const small = (s: number) => s < 20, FLOPPY16 = `
bbbbbbbbbbbbb.
bAWWWWWWWgbAAb
bAWggggggbgAAb
bAWWWWWWWbgAAb
bAWggggggbgAAb
bAWWWWWWWggAAb
bAAAAAAAAAAAAb
bAAgggggggAAAb
bAgWWgggbbgAAb
bAgWggggbbgAAb
bAgWggggbbgAAb
bAgWggggbbgAAb
bbbbbbbbbbbbbb`;
const tools: Partial<Record<IconName, (size: number) => Grid>> = {
  run: (s) => { const g = new Grid(s); raised(g, GREENS, (l) => (small(s) ? wedge(l, 5, 1, 7) : wedge(l, 7, 2, 10))); return g; },
  pause: (s) => { const g = new Grid(s), [w, h, y] = small(s) ? [4, 11, 2] : [6, 17, 3]; raised(g, BLUES, (l) => l.fill(small(s) ? 3 : 4, y, w, h, K).fill(small(s) ? 9 : 14, y, w, h, K)); return g; },
  step: (s) => { const g = new Grid(s); raised(g, BLUES, (l) => { if (small(s)) { wedge(l, 2, 2, 6); l.fill(10, 2, 3, 11, K); } else { wedge(l, 4, 3, 9); l.fill(15, 3, 4, 17, K); } }); return g; },
  stop: (s) => { const g = new Grid(s); raised(g, REDS, (l) => (small(s) ? l.fill(3, 3, 10, 10, K) : l.fill(4, 4, 16, 16, K))); return g; },
  rewind: (s) => { const g = new Grid(s); raised(g, BLUES, (l) => { if (small(s)) { wedge(l, 1, 2, 6, true); wedge(l, 8, 2, 6, true); } else { wedge(l, 2, 3, 9, true); wedge(l, 12, 3, 9, true); } }); return g; },
  reboot: (s) => { const g = new Grid(s), c = s / 2, [r0, r1] = small(s) ? [3.2, 5.7] : [5, 8.6], n = small(s) ? 3 : 5; for (const flip of [false, true]) raised(g, GREENS, (l) => { const m = new Grid(s); ring(m, c, c, r0, r1, -85, 50, K); const ax = small(s) ? 11 : 16, ay = small(s) ? 7 : 10; for (let i = 0; i < n + (small(s) ? 1 : 0); i++) m.row(ax - n + i + (small(s) ? 1 : 1), ay + i - (small(s) ? 1 : 1), 2 * (n - i) + (small(s) ? 1 : 0), K); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) if (m.get(x, y)) l.dot(flip ? s - 1 - x : x, flip ? s - 1 - y : y, K); }); return g; },
  revert: (s) => { const g = new Grid(s); raised(g, BLUES, (l) => { if (small(s)) { for (let i = 0; i < 5; i++) l.fill(1 + i, 5 - i, 1, 2 * i + 1, K); l.fill(6, 4, 4, 3, K); ring(l, 9.5, 8.5, 1.8, 4.6, 0, 180, K); l.fill(7, 11, 3, 2, K); } else { for (let i = 0; i < 8; i++) l.fill(2 + i, 9 - i, 1, 2 * i + 1, K); l.fill(10, 7, 5, 5, K); ring(l, 14.5, 13.5, 2.6, 6.6, 0, 180, K); l.fill(10, 16, 5, 4, K); } }); return g; },
  power: (s) => { const g = new Grid(s); coin(g, s, REDS); if (small(s)) { ring(g, 8, 8.5, 2.6, 4.2, 40, 320, W); g.fill(7, 3, 2, 5, W); } else { ring(g, 12, 12.8, 4.2, 6.4, 38, 322, W); g.fill(11, 5, 2, 8, W); } return g; },
  save: (s) => { const g = new Grid(s), c = { b: K, A: "#4048b0", W, g: SILVER }; if (small(s)) return g.art(1, 1, FLOPPY16, c); layer(g, (l) => { l.fill(2, 2, 20, 20, "#4048b0").dot(21, 2, undefined).row(2, 2, 19, "#8088e0").col(2, 2, 20, "#8088e0").row(3, 21, 19, "#202868").col(21, 3, 19, "#202868"); }); g.fill(6, 2, 12, 9, W); for (const y of [4, 6, 8]) g.row(7, y, 10, SILVER); g.frame(5, 1, 14, 11, "#202868").fill(6, 14, 12, 8, SILVER).col(6, 14, 8, W).row(6, 14, 12, W).fill(13, 15, 3, 6, "#202868").fill(5, 13, 1, 9, "#202868").row(5, 13, 14, "#202868"); return g; },
  inspect: (s) => { const g = new Grid(s), n = small(s) ? 11 : 17; for (let i = 0; i < n; i++) if (i % 3 !== 2) g.dot(1 + i, 1, NAVY).dot(1, 1 + i, NAVY).dot(1 + i, n, NAVY).dot(n, 1 + i, NAVY); g.fill(2, 2, n - 2, n - 2, "#c8dcff"); const a = small(s) ? "K......\nKK.....\nKWK....\nKWWK...\nKWWWK..\nKWWWWK.\nKWWWKKK\nKWKWK..\nKK.KWK.\nK..KKK." : "K..........\nKK.........\nKWK........\nKWWK.......\nKWWWK......\nKWWWWK.....\nKWWWWWK....\nKWWWWWWK...\nKWWWWWWWK..\nKWWWWWKKKK.\nKWWKWWK....\nKWK.KWWK...\nKK..KWWK...\nK....KWWK..\n.....KKK..."; return g.art(small(s) ? 7 : 11, small(s) ? 5 : 8, a, P); },
  camera: (s) => { const g = new Grid(s); if (small(s)) { layer(g, (l) => l.fill(1, 5, 13, 8, SILVER).fill(5, 3, 5, 2, SILVER).row(1, 5, 13, W).row(5, 3, 5, W).col(1, 5, 8, W).fill(2, 7, 12, 4, DIM)); g.oval(4, 5, 7, 7, W).oval(5, 6, 5, 5, NAVY).fill(6, 7, 2, 2, SKY).fill(11, 6, 2, 1, YELLOW); } else { layer(g, (l) => l.fill(2, 7, 20, 13, SILVER).fill(8, 4, 8, 3, SILVER).row(2, 7, 20, W).row(8, 4, 8, W).col(2, 7, 13, W).row(3, 19, 19, GREY).col(21, 8, 12, GREY).fill(3, 10, 18, 7, DIM)); layer(g, (l) => l.oval(7, 8, 11, 11, SILVER), GREY); g.oval(8, 9, 9, 9, NAVY).oval(9, 10, 7, 7, AZURE).fill(10, 11, 2, 2, W).fill(18, 8, 2, 1, YELLOW).fill(4, 5, 3, 1, DIM); } return g; },
  search: (s) => { const g = new Grid(s); if (small(s)) lens(g, 1, 1, 9, 5, 2); else lens(g, 2, 2, 13, 7, 3); return g; },
  info: (s) => { const g = new Grid(s); coin(g, s, ["#80b0ff", "#2060d0", NAVY]); return small(s) ? stamp(g, 6, 4, S16.i) : stamp(g, 12, 9, S32.i, W, NAVY); },
  warning: (s) => { const g = new Grid(s), n = small(s) ? 7 : 15, x = small(s) ? 7 : 15; layer(g, (l) => { for (let i = 0; i < n * 2 - (small(s) ? 1 : 3); i++) { const k = Math.floor(i / 2); l.row(x - k, 1 + i, 2 * k + (small(s) ? 2 : 2), i ? "#ffe000" : "#ffe000").dot(x - k, 1 + i, CREAM); } }, "#a08000", K); return small(s) ? g.fill(7, 5, 2, 5, K).fill(7, 11, 2, 2, K) : g.fill(14, 9, 4, 11, K).fill(14, 22, 4, 4, K); },
  error: (s) => { const g = new Grid(s); coin(g, s, REDS); return small(s) ? stamp(g, 5, 5, S16.cross) : stamp(g, 10, 10, S32.cross, W, MAROON); },
  check: (s) => { const g = new Grid(s); coin(g, s, GREENS); return small(s) ? stamp(g, 4, 5, S16.tick) : stamp(g, 8, 11, S32.tick, W, PINE); },
};
export const drawClassic = (name: IconName, size: number): Grid => { const make = tools[name] ?? things[name]; if (!make) throw new Error(`classic has no ${name}`); return make(size); };
