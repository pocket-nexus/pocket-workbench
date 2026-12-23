// The aqua set, in the manner of the first years of Mac OS X: real things in miniature, seen from the front and a little from above,
// light from the top, no drawn outline but a thin translucent edge, glass where it fits, and a soft shadow on the ground below.
import { BOARDS } from "../../src/boards.ts";
import type { BoardId } from "../../src/contract.ts";
import type { IconName } from "../../src/desktop/icon-names.ts";
import { lit, SHELLS } from "./boards.ts";
import { alpha, darker, fill, gear, group, lighter, oval, path, type Point, poly, rect, type Sheet, soft, stroke, View } from "./kit.ts";
import * as S from "./shapes.ts";

type Draw = (s: Sheet) => string;
const TILT = 15, BLUE = "#2f86ee", GREEN = "#3cb531", RED = "#ea3a34", AMBER = "#ffc21f", GRAPHITE = "#7d8794", cap = 'stroke-linecap="round"';

/** Solid material: lighter at the top, a bright line along the upper edge, a thin translucent dark edge. */
function solid(s: Sheet, d: string, c: string, o: { paint?: string; edge?: number; line?: number; width?: number } = {}): string {
  const w = o.width ?? 0.5;
  return path(d, `fill="${o.paint ?? s.down(lighter(c, 0.42), [0.5, c], darker(c, 0.2))}"`) + (o.line === 0 ? "" : `<g ${s.clip(d)}>${path(d, `fill="none" stroke="${s.down([0, alpha("#ffffff", o.line ?? 0.85)], [0.3, "#ffffff00"], [0.85, "#ffffff00"], [1, "#ffffff40"])}" stroke-width="${w * 3}"`)}</g>`) + path(d, stroke(alpha(darker(c, 0.65), o.edge ?? 0.6), w));
}
/** A glass ball: deep at the top, glowing at the bottom, a lamp reflected near the upper edge. */
function gel(s: Sheet, cx: number, cy: number, r: number, c: string, inside = ""): string {
  const d = oval(cx, cy, r);
  return path(d, `fill="${s.down(darker(c, 0.28), [0.45, c], [1, lighter(c, 0.5)])}"`) + path(d, `fill="${s.glow(0.5, 0.95, 0.62, alpha(lighter(c, 0.75), 0.85), alpha(lighter(c, 0.5), 0))}"`) + path(d, `fill="${s.glow(0.5, 0.5, 0.5, [0.8, "#00000000"], [1, alpha(darker(c, 0.6), 0.75)])}"`) + inside + path(oval(cx, cy - r * 0.48, r * 0.72, r * 0.42), `fill="${s.down("#ffffffee", "#ffffff18")}"`) + path(d, stroke(alpha(darker(c, 0.62), 0.85), r * 0.05));
}
const mark = (d: string, w: number, c: string) => group(path(d, stroke(alpha(darker(c, 0.7), 0.5), w, cap)), `translate(0 ${w * 0.28})`) + path(d, stroke("#ffffff", w, cap));
const shape = (d: string, c: string) => group(path(d, fill(alpha(darker(c, 0.7), 0.5))), "translate(0 .5)") + path(d, fill("#ffffff"));

const wall = (c: string) => ([x, y]: Point) => (y < 0 ? lighter(c, 0.14 + 0.34 * -y) : darker(c, 0.15 + 0.3 * Math.abs(x)));
function box(s: Sheet, v: View, b: { w: number; h: number; d: number; r?: number; x?: number; y?: number; z?: number; c: string; body?: string; front?: string; width?: number }): string {
  const { w, h, d, r = 0, x = 0, y = 0, z = 0, c, body = c, front = "", width = 0.5 } = b;
  const hull = v.hull(w, h, r, d, x, y, z);
  return path(hull, fill(lighter(body, 0.4))) + v.walls(w, h, r, d, wall(body), x, y, z) + path(hull, stroke(alpha(darker(body, 0.7), 0.75), width)) + v.front(solid(s, rect(x - w / 2, y - h / 2, w, h, r), c, { edge: 0.35, width: width / v.scale }) + front, z);
}
/** The light of a window on a pane: brighter over a curve. */
const gloss = (s: Sheet, pane: string, x: number, y: number, w: number, h: number, k = 0.34) => `<g ${s.clip(pane)}>${path(`M${x} ${y}h${w}v${h * 0.36}Q${x + w * 0.5} ${y + h * 0.4} ${x} ${y + h * 0.62}Z`, `fill="${s.down(alpha("#ffffff", k), alpha("#ffffff", k * 0.25))}"`)}</g>`;

// ---- things, in a square of 48
function page(s: Sheet, art: string, x = 24): string {
  const w = 33, h = 42, cut = 9, d = S.LEAF.sheet(w, h, cut), f = S.LEAF.fold(w, h, cut);
  return group(path(d, `fill="${s.down("#ffffff", "#f1f3f6")}"`) + art + `<g ${s.clip(d)}>${path(poly([[w / 2 - cut - 1, -h / 2], [w / 2 + 1, -h / 2 + cut + 1], [w / 2 + 1, -h / 2 + cut + 4], [w / 2 - cut - 3, -h / 2 + cut + 1.6]]), `${fill("#00000050")} ${s.blur(1)}`)}</g>` + path(d, stroke("#4a5568a0", 0.5)) + path(f, `fill="${s.slant("#c9d0da", "#ffffff", "#e3e7ed")}"`) + path(f, stroke("#4a5568a0", 0.5)), `translate(${x} 23)`);
}
const codeLines = (x: number, y: number, step: number, k: number, width: number) => S.CODE.map((row, i) => row.map(([c, from, long]) => path(`M${x + from * k} ${y + i * step}h${long * k}`, stroke(c, width))).join("")).join("");
function photo(s: Sheet, x: number, y: number, w: number, h: number): string {
  const f = rect(x, y, w, h), p = (a: number, b: number): Point => [x + a * w, y + b * h];
  return path(f, `fill="${s.down("#2d7fd8", "#8cc6f4", [0.62, "#fff1c8"])}"`) + `<g ${s.clip(f)}>${path(oval(...p(0.7, 0.4), h * 0.12), fill("#fffbe0"))}${path(poly([p(-0.05, 0.75), p(0.14, 0.42), p(0.3, 0.6), p(0.44, 0.3), p(0.72, 0.72), p(0.86, 0.56), p(1.1, 0.8), p(1.1, 1), p(-0.1, 1)]), `fill="${s.down("#7d93b8", "#3d5684")}"`)}${path(poly([p(0.355, 0.483), p(0.44, 0.3), p(0.54, 0.45), p(0.47, 0.43), p(0.42, 0.5)]), fill("#ffffffd0"))}${path(`M${p(0, 0.72).join(" ")}h${w}v${h * 0.3}h${-w}Z`, `fill="${s.down("#5fa3cf", "#1d5a94")}"`)}${path(`M${p(0.5, 0.78).join(" ")}h${w * 0.4}M${p(0.56, 0.86).join(" ")}h${w * 0.28}`, stroke("#fff1c8c0", h * 0.03))}</g>`;
}
function folder(s: Sheet, open: boolean): string {
  const c = "#62a9ea", back = soft([[4, 8.6], [5, 6.4], [17.6, 6.4], [19.4, 9.4], [44, 9.4], [44, 40.5], [4, 40.5]], 1.6), flap = open ? soft([[0.8, 18.6], [47.2, 18.6], [43.6, 41.5], [4.4, 41.5]], 1.8) : soft([[2.6, 13.6], [45.4, 13.6], [45.4, 41.5], [2.6, 41.5]], 1.8);
  const leafs = open ? solid(s, rect(8.6, 10.6, 29, 20), "#ffffff", { paint: s.down("#ffffff", "#e8ecf2"), edge: 0.35 }) + solid(s, rect(10.6, 12.8, 30, 20), "#ffffff", { paint: s.down("#ffffff", "#dfe5ee"), edge: 0.35 }) : solid(s, rect(6.4, 11.6, 35, 20), "#ffffff", { paint: s.down("#ffffff", "#dfe5ee"), edge: 0.35 });
  return solid(s, back, darker(c, 0.16), { paint: s.down("#7db9ee", "#3d82c8") }) + leafs + solid(s, flap, c, { paint: s.down("#a9d5fb", [0.5, "#74b6f1"], "#4c94dd") }) + `<g ${s.clip(flap)}>${path(open ? "M0 18H48V28Q24 31 0 28Z" : "M0 13H48V25Q24 29 0 25Z", `fill="${s.down("#ffffff66", "#ffffff14")}"`)}</g>`;
}
function laptop(s: Sheet): string {
  const lid = rect(5.6, 5, 36.8, 27.4, 2), view = rect(7.8, 7.2, 32.4, 21.8, 0.4), wave = (y: number, k: number, a: number) => path(`M6 ${y}C14 ${y - 6 * k} 22 ${y + 5 * k} 30 ${y - 1}S40 ${y - 5 * k} 42 ${y - 3}V30H6Z`, fill(alpha("#ffffff", a)));
  const deck = soft([[5.4, 32], [42.6, 32], [47.4, 41], [0.6, 41]], 0.8), lip = "M.6 40.6H47.4V42.2Q47.4 43.4 46 43.4H2Q.6 43.4 .6 42.2Z", keys = [0, 1, 2, 3].map((r) => { const y = 33.3 + r * 1.35, k = (y - 32) / 9, x = 8.2 - k * 3.2; return path(`M${x} ${y}H${48 - x}`, `fill="none" stroke="#4d545e" stroke-width=".95" stroke-dasharray="${1.75 + k * 0.2} .5"`); }).join("");
  return group(solid(s, lid, "#c9ced6") + path(view, `fill="${s.down("#1c58b4", "#4f9ae6", "#9fd0fa")}"`) + `<g ${s.clip(view)}>${wave(20, 1, 0.22)}${wave(23.4, -0.8, 0.25)}${wave(26, 1.1, 0.3)}</g>` + gloss(s, view, 7.8, 7.2, 32.4, 21.8, 0.42) + path(view, stroke("#20262f", 0.5)) + solid(s, deck, "#c4c9d1", { paint: s.down("#aab0ba", "#e6e9ed") }) + keys + path(poly([[18.4, 38.9], [29.6, 38.9], [30, 40.5], [18, 40.5]]), fill("#a8aeb8")) + solid(s, lip, "#b4bac4") + path("M20.4 40.7h7.2q-.3 1-1.2 1h-4.8q-.9 0-1.2-1z", fill("#8d95a1")), "translate(1.4 .9) scale(.942)");
}
function circuit(s: Sheet): string {
  const v = View.fit(43, 33, 3, [2.2, 5, 43.6, 36], 0, TILT), gold = "#e9c56a", pins = [-6, -3.6, -1.2, 1.2, 3.6, 6].map((k) => path(`M${k} -10.6v21.2M-10.6 ${k}h21.2`, stroke(gold, 1.2)) + path(`M${k + 0.25} -10.6v21.2M-10.6 ${k + 0.25}h21.2`, stroke("#fff3c4a0", 0.35))).join("");
  const track = path("M-20 -12h8l4.4 4.4M-20 -9.4h6.6l5 5M20 12h-8l-4.4 -4.4M20 9.4h-6.6l-5 -5M-20 12h8l4.4 -4.4M6 -15v5M3.6 -15v5M1.2 -15v3", stroke("#7ddf86c0", 0.7)), chip = rect(-8.4, -8.4, 16.8, 16.8, 0.8);
  const parts = solid(s, rect(-21, -5.4, 7, 9.6, 0.5), "#f4f4ef") + path("M-19 -3v5M-16.4 -3v5", stroke("#8b8f96", 0.8)) + solid(s, rect(14, -14, 7.2, 8, 0.8), "#bfc5cf") + path(rect(15.6, -12.2, 4, 4.4, 0.4), fill("#4e5560")) + solid(s, rect(14.2, 1.2, 2.6, 2, 0.2), "#ff5a4a") + solid(s, rect(18, 1.2, 2.6, 2, 0.2), "#6fe04c") + solid(s, rect(-3.4, 12.4, 3.4, 1.8, 0.2), "#b89a68") + solid(s, rect(1.4, 12.4, 3.4, 1.8, 0.2), "#b89a68");
  return box(s, v, { w: 43, h: 33, d: 3, r: 1.8, c: "#218a48", front: track + [[-19, -14], [19, 14], [-19, 14]].map(([x, y]) => path(oval(x!, y!, 1.3), fill(gold)) + path(oval(x!, y!, 0.6), fill("#1c3a26"))).join("") + pins + parts + solid(s, chip, "#343841", { paint: s.down("#5a606c", "#2c3038", "#1c1f26") }) + gloss(s, chip, -8.4, -8.4, 16.8, 16.8, 0.24) + path(oval(-6, 6, 0.8), fill("#9aa2ae")) + path("M-4.6 -1h9.2M-3 1.8h6", stroke("#b9c0cc", 0.8)) });
}
function beetle(s: Sheet): string {
  const legs = "M-7 -5L-12.4 -8.4L-13.4 -11.4M-8.4 1H-13.4L-15 3.4M-7 6.6L-11.6 10.6L-11.8 13.6M7 -5L12.4 -8.4L13.4 -11.4M8.4 1H13.4L15 3.4M7 6.6L11.6 10.6L11.8 13.6M-2.4 -13.4Q-3.6 -16.4 -6.6 -17.4M2.4 -13.4Q3.6 -16.4 6.6 -17.4", body = oval(0, 1.4, 9.6, 11.2);
  return path(legs, stroke("#1c1e24", 1.3, cap)) + solid(s, oval(0, -9.4, 5.6, 5), "#2e323b") + path(oval(-2.8, -10.6, 1.1), fill("#ffffffd0")) + path(oval(2.8, -10.6, 1.1), fill("#ffffffd0")) + path(body, `fill="${s.glow(0.42, 0.25, 0.85, "#ff9a78", [0.4, "#ee3a26"], [1, "#8e0d10"])}"`) + path("M0 -9.6V12.6", stroke("#4a0a0a", 0.9)) + [[-4.7, -3.2, 2.2], [4.7, -3.2, 2.2], [-5, 4.4, 2.3], [5, 4.4, 2.3], [-1.6, 9.2, 1.2], [1.6, 9.2, 1.2]].map(([x, y, r]) => path(oval(x!, y!, r!), fill("#1e1214"))).join("") + path(oval(-2.6, -4, 4.6, 3.6), `fill="${s.down("#ffffffc0", "#ffffff10")}" transform="rotate(-24 -2.6 -4)"`) + path(body, stroke("#4a080a", 0.5));
}
/** With nothing under it a lens is `milky`, or its own shadow would shine through. */
function loupe(s: Sheet, cx: number, cy: number, r: number, handle: number, milky = false): string {
  const grip = rect(r * 0.98, -r * 0.15, handle * 0.3, r * 0.3), hold = rect(r + handle * 0.24, -r * 0.25, handle * 0.76, r * 0.5, r * 0.22), lens = oval(cx, cy, r * 0.88);
  return group(solid(s, grip, "#c3c9d2") + solid(s, hold, "#30343c", { paint: s.down("#8a919d", "#3a3f49", "#16181d") }), `translate(${cx} ${cy}) rotate(45)`) + path(lens, `fill="${milky ? s.down("#c4dcf2", "#d9ecfb", "#ffffff") : s.down("#d9ecfb70", "#a9d2f560", "#e8f6ffa0")}"`) + path(oval(cx, cy - r * 0.36, r * 0.62, r * 0.4), `fill="${s.down("#ffffffe0", "#ffffff10")}"`) + path(oval(cx, cy, r), `fill="none" stroke="#3f4650" stroke-width="${r * 0.3}"`) + path(oval(cx, cy, r), `fill="none" stroke="${s.down("#ffffff", "#c2c9d3", "#7d8693", "#dfe4ea")}" stroke-width="${r * 0.2}"`);
}
function terminal(s: Sheet): string {
  const frame = rect(2, 5, 44, 37, 2.4), glass = rect(4, 12, 40, 27.6, 0.6), stripes = [0, 1, 2, 3].map((i) => path(`M2.4 ${7 + i * 1.4}h43.2`, stroke("#00000012", 0.6))).join("");
  return solid(s, frame, "#d3d6db", { paint: s.down("#fafbfc", [0.18, "#d8dbe0"], "#b4b9c1") }) + stripes + [["#ff5b50", 6], ["#ffc02e", 10], ["#58c940", 14]].map(([c, x]) => gel(s, x as number, 8.6, 1.5, c as string)).join("") + path(glass, `fill="${s.down("#20242c", "#05070a")}"`) + path("M9 18L16 23.4L9 28.8", stroke("#74f06a", 2.8, cap)) + path("M20 30.4H31", stroke("#f2f6fa", 2.8, cap)) + gloss(s, glass, 4, 12, 40, 27.6, 0.3) + path(glass, stroke("#00000090", 0.5));
}
function panel(s: Sheet): string {
  const v = View.fit(44, 31, 1.8, [2.2, 2.6, 43.6, 32], 0, TILT), flex = soft([[15, 32], [33, 32], [33, 38], [30.6, 40], [30.6, 44.2], [17.4, 44.2], [17.4, 40], [15, 38]], 1), rim = rect(-20.4, -13.6, 40.8, 26, 0.6), view = [-18.6, -11.8, 37.2, 22.4] as const;
  return solid(s, flex, "#e58a2c", { paint: s.down("#a85a12", [0.3, "#f0a044"], "#d97b1e") }) + [19, 21, 23, 25, 27, 29].map((x) => path(`M${x} 41.2v2.8`, stroke("#ffe9a8", 0.9))).join("") + path("M18.4 35v5M20.6 35v5M27.4 35v5M29.6 35v5", stroke("#8a470c80", 0.5)) + box(s, v, { w: 44, h: 31, d: 1.8, r: 1.2, c: "#ccd1d9", front: path(rim, fill("#0d0f14")) + photo(s, ...view) + gloss(s, rim, ...view, 0.4) });
}
function brush(s: Sheet): string { return group(solid(s, "M0 -1.5H18C21 -1.4 23 -.6 23 0S21 1.4 18 1.5H0Z", "#2b2f38", { paint: s.down("#9aa1ad", "#2f343d", "#101216") }) + solid(s, rect(-5.8, -2, 6.4, 4, 0.4), "#d6dbe2", { paint: s.down("#ffffff", "#aab1bc", "#e6eaee") }) + solid(s, "M-5.8 -2.4C-9.4 -3.2 -12.4 -1.4 -15.4 1C-11.8 2.6 -8.4 3 -5.8 2.4Z", RED), "translate(30 20) rotate(-47)"); }
function basket(s: Sheet): string {
  const rim = oval(24, 9.4, 17, 4.4), side = "M7 9.4L11.4 41.6C12 45.4 36 45.4 36.6 41.6L41 9.4C41 15.4 7 15.4 7 9.4Z", at = (u: number, t: number): Point => { const a = u * Math.PI * 0.5, r = 17 - 4.4 * t; return [24 + r * Math.sin(a), 9.4 + 33 * t + (4.4 - 0.9 * t) * Math.cos(a)]; }, wires: string[] = [];
  for (let i = -9; i <= 9; i++) for (const d of [-1, 1]) { const p: string[] = []; for (let t = 0; t <= 1.001; t += 0.125) { const u = i / 6 + d * t * 0.62; if (Math.abs(u) <= 1) p.push(at(u, t).map((v) => v.toFixed(2)).join(" ")); } if (p.length > 1) wires.push(`M${p.join("L")}`); }
  const ball = (x: number, y: number, r: number, a: number) => { const pts = Array.from({ length: 9 }, (_, i): Point => { const t = a + (i * Math.PI * 2) / 9, q = r * (i % 2 ? 0.88 : 1.05); return [x + q * Math.cos(t), y + q * Math.sin(t)]; }); return solid(s, soft(pts, 1.2), "#f2f3f5", { paint: s.down("#ffffff", "#c6ccd6") }) + path(`M${x - r * 0.6} ${y}L${x - r * 0.1} ${y - r * 0.5}L${x + r * 0.3} ${y + r * 0.1}L${x + r * 0.7} ${y - r * 0.3}M${x - r * 0.1} ${y - r * 0.5}L${x + r * 0.1} ${y - r * 0.9}M${x + r * 0.3} ${y + r * 0.1}L${x} ${y + r * 0.7}`, stroke("#8b94a3b0", 0.5)); };
  return path(rim, fill("#5b646f60")) + path(side, `fill="${s.across("#5f6873a0", "#c7ced680", "#d9dfe560", "#7a838f90", "#4e5661b0")}"`) + ball(18.4, 35, 6.6, 0.4) + ball(28.6, 34.4, 7, 1.2) + ball(23, 25.6, 6.4, 2) + `<g ${s.clip(side)}>${path(wires.join(""), stroke("#58616cd0", 0.55))}${group(path(wires.join(""), stroke("#ffffff90", 0.3)), "translate(-.3 -.2)")}</g>` + path(side, stroke("#3c444e", 0.6)) + path("M11.4 41.4C12 45.2 36 45.2 36.6 41.4", stroke("#6d7682", 1.6, cap)) + path(rim, `fill="none" stroke="#3f4751" stroke-width="2.2"`) + path(rim, `fill="none" stroke="${s.across("#8c95a1", "#ffffff", "#dde2e8", "#8c95a1")}" stroke-width="1.4"`);
}
/** A wheel cut from brushed metal, with a glass hub. */
function wheel(s: Sheet, cx: number, cy: number, outer: number, teeth: number, phase: number, c: string, hub: string): string {
  const d = gear(cx, cy, outer, outer * 0.79, teeth, 0, phase);
  return group(path(d, `${fill(darker(c, 0.45))}`), "translate(0 1.3)") + solid(s, d, c, { paint: s.down("#ffffff", [0.45, c], darker(c, 0.28)) }) + path(oval(cx, cy, outer * 0.62), `fill="${s.down(darker(c, 0.25), "#ffffff")}"`) + path(oval(cx, cy, outer * 0.56), `fill="${s.down("#fafbfc", c)}"`) + gel(s, cx, cy, outer * 0.3, hub);
}
const AREA: Record<BoardId, readonly [number, number, number, number]> = { tab5: [2, 8, 44, 32], stopwatch: [4.5, 4, 39, 40], sticks3: [10, 1.5, 28, 42.8], atoms3: [6.5, 7, 35, 37], atoms3r: [6.5, 7, 35, 37], corep4x: [4, 3.5, 40, 41], mosaicox: [4, 3.5, 40, 41], d125: [2, 8, 44, 32] };
function board(s: Sheet, id: BoardId): string {
  const b = SHELLS[id], v = View.fit(b.w, b.h, b.depth, AREA[id], 0, TILT), g = b.glass, y = g.y ?? 0, pane = rect(-g.w / 2, y - g.h / 2, g.w, g.h, g.r), k = 1 / v.scale;
  const knob = (a: number, c: string) => { const t = (a * Math.PI) / 180, [x, yy] = v.at(26.6 * Math.sin(t), -26.6 * Math.cos(t), -b.depth * 0.4); return group(solid(s, rect(-4.8 * v.scale, -2.2 * v.scale, 9.6 * v.scale, 5 * v.scale, 0.9), c), `translate(${x} ${yy}) rotate(${a})`); };
  return (id === "stopwatch" ? knob(-52, "#f5a417") + knob(-128, "#e0342a") : "") + box(s, v, { w: b.w, h: b.h, d: b.depth, r: b.r, c: b.rim, body: b.body, front: path(pane, fill("#07070c")) + lit(s, b) + gloss(s, pane, -g.w / 2, y - g.h / 2, g.w, g.h, 0.3) + path(pane, stroke("#00000090", 0.5 * k)) + (b.extras?.(s) ?? "") });
}
const lines = (d: string, w: number) => path(d, stroke("#8f9aab", w)), brackets = (w: number) => path("M-3.6 -4.4L-8.4 0L-3.6 4.4M3.6 -4.4L8.4 0L3.6 4.4", stroke("#2d6fd2", w, cap));

/** White, as the cables of those years: only the sign is grey. */
function plug(s: Sheet): string {
  const P = S.PLUG, sign = (c: string, w: number) => path(P.sign, stroke(c, w, cap)) + P.ends.map(([x, y, r]) => path(oval(x, y, r), fill(c))).join("") + path(rect(P.square[0], P.square[1], P.square[2], P.square[2]), fill(c)) + path(P.arrow, fill(c)), white = s.across([0, "#e4e8ee"], [0.3, "#ffffff"], [0.7, "#f4f6f9"], [1, "#b9c0cb"]);
  const wire = path(P.cable, stroke("#6b7482", 4.4, cap)) + path(P.cable, stroke("#e6e9ee", 3.5, cap)) + group(path(P.cable, stroke("#ffffff", 1.2, cap)), "translate(-.5 -.6)");
  return group(wire + solid(s, P.sleeve, "#dfe3e9", { paint: white }) + solid(s, P.tip, "#b4bbc5", { paint: s.across([0, "#8d95a1"], [0.25, "#f4f6f8"], [0.6, "#bcc3cd"], [1, "#79818d"]) }) + path("M-2.6 -16.8H2.6", stroke("#555d69", 1.1, cap)) + solid(s, P.body, "#e8ebf0", { paint: white }) + group(sign("#ffffff", 1.25), "translate(0 .6)") + sign("#8a93a1", 1.25), "translate(24 19.9) rotate(24) scale(.8)");
}
const big: Partial<Record<IconName, Draw>> = {
  usb: plug,
  computer: laptop, devices: circuit, console: terminal, screen: panel, trash: basket, folder: (s) => folder(s, false), "folder-open": (s) => folder(s, true),
  "file-code": (s) => page(s, codeLines(-12, -14, 4, 1.1, 1.3) + group(brackets(2.8), "translate(0 12)")),
  "file-image": (s) => page(s, photo(s, -13, -9, 26, 23) + path(rect(-13, -9, 26, 23), stroke("#00000070", 0.4))),
  "file-text": (s) => page(s, lines("M-12.4 -15h13M-12.4 -11.6h13M-12.4 -6.6h24.8M-12.4 -3.2h24.8M-12.4 .2h24.8M-12.4 3.6h24.8M-12.4 7h24.8M-12.4 10.4h24.8M-12.4 13.8h15", 1.1)),
  editor: (s) => page(s, path("M-11.6 -21v42", stroke("#f0a0a0", 0.5)) + codeLines(-9, -13.6, 5, 1.1, 1.6) + lines("M-9 11.4h9", 1.6), 21.4) + group(solid(s, rect(0, -2.9, 7, 5.8, 1.6), "#e4708a") + solid(s, rect(5, -2.9, 3.6, 5.8), "#c9ced6", { paint: s.down("#ffffff", "#9aa2ae", "#d9dee4") }) + solid(s, rect(8.6, -2.9, 20.4, 5.8), "#f7a81c", { paint: s.down("#ffe08a", [0.3, "#ffc83c"], [0.31, "#f8ad1c"], [0.68, "#f09a10"], [0.69, "#c8740a"], "#b5650a") }) + solid(s, poly([[29, -2.9], [37.4, 0], [29, 2.9]]), "#ecc99a") + path(poly([[34.2, -1.1], [37.4, 0], [34.2, 1.1]]), fill("#2a2c32")), "translate(42.4 8.4) rotate(130)"),
  devtools: (s) => group(beetle(s), "translate(20 21) rotate(-20) scale(1.03)") + loupe(s, 29, 27.8, 9.4, 12.6),
  appearance: (s) => solid(s, S.PALETTE + S.THUMB, "#d9a05c", { paint: s.down("#f7d9a6", "#dca765", "#a9702f") }) + S.BLOBS.map(([c, x, y, r]) => solid(s, oval(x, y, r * 1.06, r * 0.94), c) + path(oval(x, y - r * 0.4, r * 0.66, r * 0.34), `fill="${s.down("#ffffffd8", "#ffffff20")}"`)).join("") + brush(s),
  help: (s) => gel(s, 24, 23.4, 20.6, "#7a55d8", mark(S.QUESTION, 5, "#7a55d8") + shape(S.QUESTION_DOT, "#7a55d8")),
  globe: (s) => { const o = oval(24, 23.4, 20.6); return gel(s, 24, 23.4, 20.6, BLUE, `<g ${s.clip(o)}>${group(path(S.LAND, `fill="${s.down("#5f9a3a", "#8cc653", "#c9e88a")}"`) + path(S.LAND, stroke("#1d4d2a80", 0.5)), "translate(-1.2 -1.2) scale(1.03)")}</g>` + path(o, `fill="${s.glow(0.5, 0.5, 0.5, [0.78, "#00184000"], [1, "#00184070"])}"`)); },
  settings: (s) => wheel(s, 19.2, 18.8, 17, 12, 0, "#b9c0ca", BLUE) + wheel(s, 35.4, 33.4, 10.2, 9, 12, "#a9b1bd", GRAPHITE),
};
for (const { id } of BOARDS) big[`board-${id}`] = (s) => board(s, id);

// ---- the same things for 16 pixels
const W = 0.5, small16 = (s: Sheet, d: string, c: string, o: Parameters<typeof solid>[3] = {}) => solid(s, d, c, { width: W, edge: 0.7, ...o });
const leaf = (s: Sheet, art: string) => group(path(S.LEAF.sheet(11.5, 13.5, 3.5), `fill="${s.down("#ffffff", "#eef1f5")}"`) + art + path(S.LEAF.sheet(11.5, 13.5, 3.5), stroke("#4a5568d0", W)) + path(S.LEAF.fold(11.5, 13.5, 3.5), `fill="${s.slant("#c9d0da", "#ffffff")}"`) + path(S.LEAF.fold(11.5, 13.5, 3.5), stroke("#4a5568d0", W)), "translate(8 7.5)");
function board16(s: Sheet, id: BoardId): string {
  const b = SHELLS[id], wide = b.w / b.h > 1.05, z = wide ? 14.5 / b.w : (id.startsWith("atom") ? 12.5 : 13.5) / b.h, u = W / z, slim = id === "sticks3", round = id === "stopwatch", soft8 = id === "mosaicox", g = b.glass, y = g.y ?? 0, frame = 1.1 / z, gw = slim ? g.w * 1.12 : Math.min(b.w - 2 * frame, g.w), gh = slim ? g.h : Math.min(b.h - 2 * frame, g.h);
  const r = round ? gw / 2 : soft8 ? 6.6 : g.r, pane = rect(-gw / 2, y - gh / 2, gw, gh, r), inner = { ...b, screen: { ...b.screen, w: gw - u, h: gh - u, r: round ? gw / 2 : soft8 ? 6 : 0 } };
  const knobs = round ? ([[-52, "#f5a417"], [-128, "#e0342a"]] as const).map(([a, c]) => group(small16(s, rect(-6, -28.8, 12, 7, 1), c, { width: u }), `rotate(${a})`)).join("") : "";
  return group(knobs + solid(s, rect(-b.w / 2, -b.h / 2, b.w, b.h, b.r), b.rim, { width: u, edge: 0.8 }) + path(pane, fill("#07070c")) + lit(s, inner, "", true) + gloss(s, pane, -gw / 2, y - gh / 2, gw, gh, 0.22) + (slim ? path(rect(-6.4, 12.4, 12.8, 4.6, 2), fill("#3f9cff")) : ""), `translate(8 7.5) scale(${z * (slim ? 1.24 : 1)} ${z})`);
}
const small: Partial<Record<IconName, Draw>> = {
  usb: (s) => { const w = "M7.5 11.6C7.5 14 9 14.6 10.6 14.6C13 14.6 12.6 12 15 11.8"; return group(path(w, stroke("#5c6573", 2, cap)) + path(w, stroke("#eef0f4", 1.2, cap)) + small16(s, rect(5.25, 0.75, 4.5, 4, 1), "#b4bbc5") + small16(s, rect(3.5, 3.75, 8, 8, 1.7), "#eceff3", { paint: s.across([0, "#dfe3ea"], [0.35, "#ffffff"], [1, "#bcc3cd"]) }) + path("M7.5 10V5.5M7.5 8.8L5.5 7.4V6.6M7.5 8.1L9.5 6.8V6", stroke("#6b7482", 0.9, cap)), "translate(-1.1 .1) scale(.96)"); },
  computer: (s) => small16(s, rect(2.25, 1.25, 11.5, 9.5, 0.9), "#c9ced6") + path(rect(3.5, 2.5, 9, 7), `fill="${s.down("#1c58b4", "#6cb0f0", "#c4e4ff")}"`) + path("M3.5 2.5h9v2.4q-4 .4-9 2.4z", fill("#ffffff48")) + small16(s, soft([[2.25, 10.75], [13.75, 10.75], [15.2, 13.25], [0.8, 13.25]], 0.5), "#cdd2d9", { paint: s.down("#a9b0ba", "#f0f2f5") }) + path("M3 11.75h10", stroke("#59616d", 0.6)),
  folder: (s) => small16(s, soft([[1.25, 3.6], [1.75, 1.75], [6, 1.75], [7, 3.25], [14.75, 3.25], [14.75, 12], [1.25, 12]], 0.7), "#4c92d8") + small16(s, rect(0.75, 4.75, 14.5, 8.5, 0.8), "#62a9ea", { paint: s.down("#b4dbfc", [0.5, "#74b6f1"], "#4c94dd") }),
  "folder-open": (s) => small16(s, soft([[1.75, 3.6], [2.25, 1.75], [6.4, 1.75], [7.4, 3.25], [14.25, 3.25], [14.25, 12], [1.75, 12]], 0.7), "#4c92d8") + small16(s, rect(3.25, 4.25, 9.5, 6), "#ffffff", { paint: s.down("#ffffff", "#e2e8f0") }) + small16(s, soft([[0.75, 6.75], [15.25, 6.75], [14, 13.25], [2, 13.25]], 0.7), "#62a9ea", { paint: s.down("#b4dbfc", [0.5, "#74b6f1"], "#4c94dd") }),
  "file-code": (s) => leaf(s, group(brackets(4), "translate(0 1.2) scale(.44 .62)")), "file-image": (s) => leaf(s, photo(s, -4.25, -2.75, 8.5, 7.5) + path(rect(-4.25, -2.75, 8.5, 7.5), stroke("#00000080", 0.5))), "file-text": (s) => leaf(s, path("M-4 -4h4M-4 -2h8M-4 0h8M-4 2h8M-4 4h5", stroke("#a3acba", 1))),
  editor: (s) => leaf(s, path("M-4 -4h3.5M-4 -2h5M-4 0h3", stroke("#2a66c8", 1)) + path("M-4 2h2", stroke("#d2691e", 1))) + group(small16(s, rect(0, -1.4, 3, 2.8, 0.7), "#e4708a") + small16(s, rect(2.4, -1.4, 6.8, 2.8), "#f7a81c") + small16(s, poly([[9.2, -1.4], [13, 0], [9.2, 1.4]]), "#ecc99a", { line: 0 }) + path(poly([[11.4, -0.6], [13.2, 0], [11.4, 0.6]]), fill("#2a2c32")), "translate(14.1 2.9) rotate(130) scale(.92)"),
  devices: (s) => [4.5, 8, 11.5].map((k) => path(`M${k} .5v14M1 ${k}h14`, stroke("#7a5e1c", 1.7)) + path(`M${k} .8v13.4M1.3 ${k}h13.4`, stroke("#f2d484", 0.9))).join("") + small16(s, rect(3.25, 2.75, 9.5, 9.5, 0.8), "#343841", { paint: s.down("#6d7482", "#2c3038", "#16191f") }) + path(oval(5.2, 10.4, 0.7), fill("#aab2bf")) + path("M5.5 6.25h5M6.5 8.25h3", stroke("#c3cad6", 0.5)),
  devtools: (s) => group(beetle(s), "translate(8 8.3) scale(.42)"),
  console: (s) => small16(s, rect(0.75, 1.25, 14.5, 12, 1), "#d3d6db", { paint: s.down("#ffffff", "#c3c8cf") }) + [["#ff5b50", 2.75], ["#ffc02e", 4.75], ["#58c940", 6.75]].map(([c, x]) => path(oval(x as number, 2.75, 0.75), fill(c as string))).join("") + path(rect(2, 4, 12, 8.5), `fill="${s.down("#2a2f38", "#05070a")}"`) + path("M3.6 5.9L5.8 8L3.6 10.1", stroke("#74f06a", 1.3)) + path("M7.5 10.5h3.5", stroke("#f2f6fa", 1)),
  screen: (s) => small16(s, rect(5.25, 10.75, 5.5, 3.5), "#e58a2c") + path("M6.75 12.2v1.8M8 12.2v1.8M9.25 12.2v1.8", stroke("#ffe9a8", 0.5)) + small16(s, rect(0.75, 0.75, 14.5, 10.5, 0.8), "#ccd1d9") + photo(s, 2.25, 2.25, 11.5, 7.5) + path("M2.25 2.25h11.5v2.6q-5 .4-11.5 2.6z", fill("#ffffff48")) + path(rect(2.25, 2.25, 11.5, 7.5), stroke("#0d0f14c0", 0.5)),
  appearance: (s) => group(solid(s, S.PALETTE + S.THUMB, "#d9a05c", { paint: s.down("#f7d9a6", "#dca765", "#a9702f"), width: 1.5, edge: 0.75 }) + S.BLOBS.map(([c, x, y]) => path(oval(x, y, 4.3), fill(c))).join("") + brush(s), "scale(.333)"),
  help: (s) => gel(s, 8, 7.5, 6.9, "#7a55d8", group(mark(S.QUESTION, 5.6, "#7a55d8") + shape(oval(24.2, 37, 3.4), "#7a55d8"), "translate(0 -.3) scale(.33)")),
  globe: (s) => group(big.globe!(s), "translate(-.04 -.34) scale(.335)"),
  trash: (s) => { const side = "M2.2 3L3.8 13C4 14.6 12 14.6 12.2 13L13.8 3Z"; return path(side, `fill="${s.across("#69727ec0", "#dfe4e9b0", "#eef1f4a0", "#7d8692c0")}"`) + path(oval(6.4, 10.4, 2.7), fill("#ffffff")) + path(oval(9.7, 10, 2.6), fill("#f0f2f5")) + path("M3 5L6.4 14M5.4 4.6L9.4 14.2M8.4 4.6L12 13M11.4 4.6L12.8 8M13 5L9.6 14M10.6 4.6L6.6 14.2M7.6 4.6L4 13M4.6 4.6L3.2 8", stroke("#58616c", 0.45)) + path(side, stroke("#3c444e", W)) + path(oval(8, 2.8, 6, 1.5), `fill="#69727e" stroke="#3f4751" stroke-width="1.3"`) + path(oval(8, 2.8, 6, 1.5), stroke("#eef1f4", 0.7)); },
  settings: (s) => group(wheel(s, 24, 21.6, 19.6, 10, 0, "#b9c0ca", BLUE), "scale(.3333)"),
};
for (const { id } of BOARDS) small[`board-${id}`] = (s) => board16(s, id);

// ---- controls are gel buttons, tools are things; in a square of 16 for every size
const button = (s: Sheet, c: string, ...d: string[]) => gel(s, 8, 7.5, 6.9, c, d.map((x) => shape(x, c)).join("")), inBall = (d: string) => group(d, "translate(8 7.5) scale(.6) translate(-8 -8)");
const tools: Partial<Record<IconName, Draw>> = {
  run: (s) => button(s, GREEN, soft([[6, 3.7], [12, 7.5], [6, 11.3]], 0.6)), pause: (s) => button(s, BLUE, rect(5, 4.5, 2, 6, 0.4), rect(9, 4.5, 2, 6, 0.4)), step: (s) => button(s, BLUE, soft([[4.8, 3.8], [9.6, 7.5], [4.8, 11.2]], 0.5), rect(10, 4.5, 1.5, 6, 0.3)), stop: (s) => button(s, RED, rect(5, 4.5, 6, 6, 0.6)), rewind: (s) => button(s, BLUE, soft([[7.6, 4], [3.1, 7.5], [7.6, 11]], 0.5), soft([[12, 4], [7.5, 7.5], [12, 11]], 0.5)),
  reboot: (s) => button(s, GREEN, S.around(8, 7.5, 3.3, 1.5, -78, 44, 1.9, 2.9), S.around(8, 7.5, 3.3, 1.5, 102, 224, 1.9, 2.9)), revert: (s) => gel(s, 8, 7.5, 6.9, AMBER, inBall(shape(S.REVERT, AMBER))), power: (s) => gel(s, 8, 7.5, 6.9, RED, group(mark(S.POWER.ring + S.POWER.bar, 1.7, RED), "translate(0 -.5)")),
  save: (s) => small16(s, S.FLOPPY.body, "#3f4650", { paint: s.down("#8a93a1", "#4b535f", "#2b3038") }) + path(S.FLOPPY.label, `fill="${s.down("#ffffff", "#e4e8ee")}"`) + path("M4.5 9.25h6M4.5 11.25h6", stroke("#2f86eec0", 0.5)) + path(S.FLOPPY.shutter, `fill="${s.down("#ffffff", "#b4bbc6")}"`) + path(S.FLOPPY.slot, fill("#3a414b")),
  inspect: (s) => path(rect(2, 2, 10, 8.5), `fill="${s.down("#e6f3ff", "#a9d3fb")}" stroke="${BLUE}" stroke-width="1"`) + [[2, 2], [12, 2], [2, 10.5]].map(([x, y]) => path(rect(x! - 1.25, y! - 1.25, 2.5, 2.5), `fill="#ffffff" stroke="#1c5cb8" stroke-width=".5"`)).join("") + group(path(S.ARROW, stroke("#ffffff", 1.8)) + path(S.ARROW, fill("#16181d")), "translate(7.4 4.8) scale(.92)"),
  camera: (s) => small16(s, S.CAMERA.body, "#b4bbc5", { paint: s.down("#ffffff", "#b9c0ca", "#8a929e") }) + path(rect(1, 6.5, 13, 4.5), `fill="${s.down("#4a515c", "#23272e")}"`) + path(oval(...S.CAMERA.lens, 3.8), `fill="${s.down("#ffffff", "#8a929e")}" stroke="#2b3038" stroke-width=".5"`) + path(oval(...S.CAMERA.lens, 2.7), `fill="${s.glow(0.5, 0.85, 0.8, "#9ad4ff", "#2a6cc8", "#0a1c44")}"`) + path(oval(7.5, 7.5, 1.7, 1), `fill="${s.down("#ffffffd0", "#ffffff10")}"`),
  search: (s) => loupe(s, 6.1, 5.9, 4.6, 6.2, true),
  info: (s) => gel(s, 8, 7.5, 6.9, BLUE, mark("M8 7V10.9", 1.9, BLUE) + shape(oval(8, 4.2, 1.15), BLUE)),
  warning: (s) => path(S.TRIANGLE, `fill="${s.down("#ffb000", "#ffd23c", "#fff0a0")}"`) + `<g ${s.clip(S.TRIANGLE)}>${path("M0 0H16V8Q8 10.4 0 8Z", `fill="${s.down("#ffffffc0", "#ffffff20")}"`)}</g>` + path(S.TRIANGLE, stroke("#8a5c00d0", 0.5)) + path("M7.75 5V9", stroke("#2a2208", 1.8, cap)) + path(oval(7.75, 11.5, 1.05), fill("#2a2208")),
  error: (s) => gel(s, 8, 7.5, 6.9, RED, mark("M5.4 4.9L10.6 10.1M10.6 4.9L5.4 10.1", 1.9, RED)), check: (s) => gel(s, 8, 7.5, 6.9, GREEN, mark("M4.6 7.8L7.1 10.3L11.5 4.9", 1.9, GREEN)),
};
export const aqua = { big, small, tools, shadow: (s: Sheet, art: string, size: number) => { const k = size / 48; return size === 16 ? s.shadow(art, { x: 0, y: 0.35, blur: 0.3, opacity: 0.5 }) : s.shadow(art, { x: 0, y: 0.5 * k + 0.1, blur: 0.4 * k + 0.1, opacity: 0.35 }, { x: 0, y: 1.4 * k + 0.1, blur: 1.2 * k + 0.15, opacity: 0.38 }); } };
