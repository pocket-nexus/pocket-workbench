// The luna set, in the manner of the early 2000s: objects turned to the left and seen from above, light from the upper left,
// saturated colour that runs from light to dark along the light, a white rim inside a dark rim of the same hue, a soft shadow.
import { BOARDS } from "../../src/boards.ts";
import type { BoardId } from "../../src/contract.ts";
import type { IconName } from "../../src/desktop/icon-names.ts";
import { lit, SHELLS } from "./boards.ts";
import { alpha, darker, fill, gear, group, lighter, oval, path, type Point, poly, rect, type Sheet, soft, stroke, View } from "./kit.ts";
import * as S from "./shapes.ts";

type Draw = (s: Sheet) => string;
const TURN = 24, TILT = 17, BLUE = "#3b7ae0", GREEN = "#48b02c", RED = "#e2452b", AMBER = "#f6b51e", STEEL = "#aab4c6", PAPER = "#f3f6fc";
const cap = 'stroke-linecap="round"';

/** The set's one material: colour along the light, a white inner rim that fades with it, a dark rim of the same hue. */
function part(s: Sheet, d: string, c: string, o: { edge?: string; width?: number; rim?: number; paint?: string } = {}): string {
  const w = o.width ?? 0.9, rim = o.rim ?? 0.8;
  return path(d, `fill="${o.paint ?? s.slant([0, lighter(c, 0.5)], [0.45, c], [1, darker(c, 0.18)])}"`) + (rim ? `<g ${s.clip(d)}>${path(d, `fill="none" stroke="${s.slant([0, alpha("#ffffff", rim)], [0.55, alpha("#ffffff", rim * 0.35)], [1, "#ffffff00"])}" stroke-width="${w * 3.6}" stroke-linejoin="round"`)}</g>` : "") + path(d, stroke(o.edge ?? darker(c, 0.52), w));
}
/** Walls lit from above and from the left. */
const wall = (c: string) => ([x, y]: Point) => { const l = -0.45 * x - 0.8 * y; return l > 0 ? lighter(c, l * 0.62) : darker(c, -l * 0.75); };
interface Box { w: number; h: number; d: number; r?: number; x?: number; y?: number; z?: number; c: string; front?: string; body?: string; edge?: string; width?: number }
function box(s: Sheet, v: View, b: Box): string {
  const { w, h, d, r = 0, x = 0, y = 0, z = 0, c, body = c, front = "", width = 0.9 } = b;
  const hull = v.hull(w, h, r, d, x, y, z);
  return path(hull, fill(body)) + v.walls(w, h, r, d, wall(body), x, y, z) + v.front(part(s, rect(x - w / 2, y - h / 2, w, h, r), c, { edge: alpha(darker(c, 0.5), 0.55), width: width * 0.7 / v.scale }) + front, z) + path(hull, stroke(b.edge ?? darker(body, 0.58), width));
}
/** A ball: icons that mean a state are balls. */
const ball = (s: Sheet, cx: number, cy: number, r: number, c: string, width: number) => path(oval(cx, cy, r), `fill="${s.glow(0.36, 0.28, 0.85, lighter(c, 0.62), [0.45, c], [1, darker(c, 0.34)])}"`) + path(oval(cx, cy, r - width * 1.4), `fill="none" stroke="${s.slant("#ffffffcc", "#ffffff33", [0.7, "#ffffff00"])}" stroke-width="${width * 1.2}"`) + path(oval(cx, cy, r), stroke(darker(c, 0.5), width));
/** Marks on balls: white with a dark lower right side. */
const mark = (d: string, w: number, c: string) => group(path(d, stroke(alpha(darker(c, 0.6), 0.6), w, cap)), `translate(${w * 0.14} ${w * 0.2})`) + path(d, stroke("#ffffff", w, cap));

function pencil(s: Sheet, from: Point, to: Point, w: number, c = "#f7b526"): string {
  const l = Math.hypot(to[0] - from[0], to[1] - from[1]), a = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI, tip = w * 1.5, h = w / 2, dark = darker(c, 0.55), all = soft([[0, -h], [l - tip, -h], [l, 0], [l - tip, h], [0, h]], w * 0.12);
  return group(path(rect(0, -h, l - tip, w), `fill="${s.down([0, lighter(c, 0.5)], [0.34, lighter(c, 0.35)], [0.35, c], [0.68, c], [0.69, darker(c, 0.22)])}"`) + path(poly([[l - tip, -h], [l, 0], [l - tip, h]]), `fill="${s.down("#fff0d2", "#e2b482")}"`) + path(poly([[l - tip * 0.36, -h * 0.36], [l, 0], [l - tip * 0.36, h * 0.36]]), fill("#2c3040"))
    + path(rect(0, -h, w * 0.7, w), `fill="${s.down("#ffc4c4", "#d8626e")}"`) + path(rect(w * 0.7, -h, w * 0.55, w), `fill="${s.down("#ffffff", "#8a94a8")}"`) + path(all, stroke(dark, w * 0.17)), `translate(${from[0]} ${from[1]}) rotate(${a})`);
}
/** With nothing under it a lens is `solid`, or its own shadow would shine through. */
function glass(s: Sheet, cx: number, cy: number, r: number, handle: number, w: number, solid = false): string {
  const a = Math.SQRT1_2, at = (k: number): Point => [cx + a * k, cy + a * k];
  const grip = (from: number, to: number, t: number) => poly([[at(from)[0] + a * t, at(from)[1] - a * t], [at(to)[0] + a * t, at(to)[1] - a * t], [at(to)[0] - a * t, at(to)[1] + a * t], [at(from)[0] - a * t, at(from)[1] + a * t]]);
  return part(s, grip(r, r + handle * 0.3, r * 0.16), STEEL, { width: w }) + part(s, grip(r + handle * 0.22, r + handle, r * 0.27), "#c9702a", { width: w }) + path(oval(cx, cy, r), `fill="${solid ? s.slant("#ffffff", "#cfe8fd", "#8fc2f2") : s.slant("#ffffffd8", "#bfe2ffa0", "#7fb8f0b0")}"`) + path(oval(cx, cy, r), stroke("#4c5a74", r * 0.36)) + path(oval(cx, cy, r), `fill="none" stroke="${s.slant("#ffffff", "#c4cddc", "#7f8ba2")}" stroke-width="${r * 0.2}"`) + path(`M${cx - r * 0.6} ${cy - r * 0.05}A${r * 0.62} ${r * 0.62} 0 0 1 ${cx} ${cy - r * 0.6}`, stroke("#ffffff", r * 0.17, cap));
}

// ---- things, in a square of 48
function sheetOf(s: Sheet, art: string, left = 6): string {
  const v = View.fit(30, 38, 0.6, [left, 2, 34, 42], TURN, TILT), w = 30, h = 38, cut = 8;
  return v.front(part(s, S.LEAF.sheet(w, h, cut), PAPER, { edge: "#63759a", paint: s.slant("#ffffff", "#fbfcff", "#cfdaf0"), rim: 0 }) + art + path(S.LEAF.fold(w, h, cut), `fill="${s.slant("#ffffff", "#a9bad8")}"`) + path(S.LEAF.fold(w, h, cut), stroke("#63759a", 0.8)));
}
const codeLines = (x: number, y: number, step: number, k: number, width: number) => S.CODE.map((row, i) => row.map(([c, from, long]) => path(`M${x + from * k} ${y + i * step}h${long * k}`, stroke(c, width))).join("")).join("");
const landscape = (s: Sheet, x: number, y: number, w: number, h: number) => { const f = rect(x, y, w, h), p = (a: number, b: number): Point => [x + a * w, y + b * h]; return path(f, `fill="${s.down("#5aa8f4", "#d6efff")}"`) + `<g ${s.clip(f)}>${path(oval(...p(0.74, 0.27), h * 0.13), fill("#ffe25a"))}${path(poly([p(-0.1, 0.9), p(0.32, 0.36), p(0.7, 1)]), fill("#7a8fb8"))}${path(poly([p(0.2, 0.56), p(0.32, 0.36), p(0.44, 0.56), p(0.34, 0.5)]), fill("#ffffff"))}${path(`M${p(-0.1, 0.78).join(" ")}Q${p(0.4, 0.55).join(" ")} ${p(1.1, 0.78).join(" ")}V${y + h}H${x - 9}Z`, `fill="${s.down("#8fd04a", "#3f9a2c")}"`)}</g>`; };

function folder(s: Sheet, open: boolean): string {
  const v = View.fit(38, 28, open ? 7 : 4, open ? [5.6, 5, 40, 36] : [2, 6, 42, 36], TURN - 6, TILT), c = "#f8cf57", at = ([x, y, z]: readonly [number, number, number]) => v.at(x, y, z);
  const back = soft(([[-19, -9.6, 0], [-18, -14, 0], [-7.4, -14, 0], [-5.6, -10.6, 0], [19, -10.6, 0], [19, 14, 0], [-19, 14, 0]] as const).map(at), 1.3), lean = open ? 8 : 2.2, top = open ? -4 : -7.4, shift = open ? 1.8 : 0;
  const flap = soft(([[-19 - shift, top, lean], [19 - shift, top, lean], [19, 14, 0.4], [-19, 14, 0.4]] as const).map(at), 1.3), page = (z: number, y: number, x: number) => poly(([[-15 + x, y, z], [15 + x, y, z], [15 + x, 12, 0.2], [-15 + x, 12, 0.2]] as const).map(at));
  return part(s, back, darker(c, 0.1), { edge: "#a8761a" }) + part(s, page(open ? 3 : 0.6, open ? -12.4 : -9, open ? 1 : 0), PAPER, { edge: "#7487ac", rim: 0, width: 0.7 }) + (open ? part(s, page(5.4, -10.6, -0.6), "#ffffff", { edge: "#7487ac", rim: 0, width: 0.7 }) : "") + part(s, flap, c, { edge: "#a8761a", paint: s.slant([0, "#fff3bd"], [0.4, "#fbdc74"], [1, "#eeb43a"]) });
}
function computer(s: Sheet): string {
  const v = new View(21.5, 24, TURN, TILT), silver = "#ccd3e0", W = 27, H = 21;
  const slots = path("M8.6 -13h9M8.6 -9.4h9", stroke("#7a869e", 1.3)) + path(oval(13.1, 8, 1.5), fill("#58d43a")) + path("M9.4 12h7.4M9.4 14h7.4", stroke("#8d98ae", 0.8));
  const picture = path(rect(-5 - W / 2 + 2, -7 - H / 2 + 2, W - 4, H - 4, 0.8), `fill="${s.slant("#a6dcff", "#2f86ea", "#1048b4")}"`) + path(rect(-5 - W / 2 + 2, -7 - H / 2 + 2, W - 4, H - 4, 0.8), stroke("#3a4866", 0.8)) + path(`M${-5 - W / 2 + 3} ${-7 - H / 2 + 3}h14l-6 8h-8z`, fill("#ffffff50"));
  return group(box(s, v, { w: 12.5, h: 36, d: 19, r: 0.8, x: 13, y: 0, z: -3, c: silver, front: slots }) + path(oval(...v.at(-5, 14.6, 4), 9.4, 3.6), `fill="${s.slant("#ffffff", "#aeb8ca")}"`) + path(oval(...v.at(-5, 14.6, 4), 9.4, 3.6), stroke("#56627a", 0.9)) + part(s, poly([v.at(-8, 2, 4), v.at(-2, 2, 4), v.at(-1, 14, 4), v.at(-9, 14, 4)]), "#b4bdcd") + box(s, v, { w: W, h: H, d: 4, r: 1.6, x: -5, y: -7, z: 7, c: silver, front: picture }), "translate(.4 1.6) scale(.93)");
}
function chipBoard(s: Sheet): string {
  const v = View.fit(42, 32, 2.6, [1.5, 4, 43, 39], TURN, TILT), pin = "#f4d27c";
  const track = path("M-19 -11h9l4 4M-19 -7h6l6 5M19 11h-9l-4 -4M19 7h-5l-6 -5M-19 9h8l4 -3M2 -8v-7M6 -8v-4h9", stroke("#8ede84", 0.9)), pins = [-4.8, -1.6, 1.6, 4.8].map((k) => path(`M${k} -9.6v19.2M-9.6 ${k}h19.2`, stroke(pin, 1.5))).join("");
  const parts = part(s, rect(-20.6, 1.5, 6.4, 9.5, 0.6), "#eef1f6", { width: 0.7 }) + path("M-18.6 3.6v5.4M-16.4 3.6v5.4", stroke("#7a859a", 0.9)) + part(s, rect(14.4, -12.6, 6.4, 6.4, 0.6), STEEL, { width: 0.7 }) + path(rect(12.6, 9.4, 3, 2.6), fill("#ff5e4a")) + path(rect(16.8, 9.4, 3, 2.6), fill("#ffe25a")) + path(rect(-6, 11.4, 4, 2), fill("#c9a66a")) + path(rect(0, 11.4, 4, 2), fill("#c9a66a"));
  return box(s, v, { w: 42, h: 32, d: 2.6, r: 1.8, c: "#35a14a", front: track + parts + pins + part(s, rect(-7.6, -7.6, 15.2, 15.2, 0.9), "#474c5c", { edge: "#14161e" }) + path(oval(-4.8, -4.8, 1), fill("#aeb6c8")) + path("M-3 1.4h7M-3 3.9h5", stroke("#a2abc0", 0.9)) });
}
const beetle = (s: Sheet, w: number) => { const legs = "M-7 -5L-12.4 -8.6M-8.4 1H-14M-7 6.6L-12 11M7 -5L12.4 -8.6M8.4 1H14M7 6.6L12 11M-2.6 -13.4L-5.6 -18M2.6 -13.4L5.6 -18"; return path(legs, stroke("#23262f", w * 1.7, cap)) + part(s, oval(0, -9.6, 5.6, 5), "#3c414e", { width: w, edge: "#14161c" }) + part(s, oval(0, 1.4, 9.4, 11), "#e8412c", { width: w }) + path("M0 -9.4V12.2", stroke("#5c120a", w * 1.1)) + [[-4.6, -3.4, 2.2], [4.6, -3.4, 2.2], [-5, 4.2, 2.3], [5, 4.2, 2.3]].map(([x, y, r]) => path(oval(x!, y!, r!), fill("#2a1a1c"))).join("") + path("M-6.4 -3.6C-5.6 -6.4 -3.6 -8 -1.6 -8.4", stroke("#ffffffb0", w * 1.5, cap)); };
function terminal(s: Sheet): string {
  const v = View.fit(42, 33, 3, [1.5, 4, 43, 39], TURN, TILT);
  return box(s, v, { w: 42, h: 33, d: 3, r: 2, c: "#2f6fe4", front: path(rect(-19, -10, 38, 24.4, 0.5), `fill="${s.slant("#4a5068", "#14161f", "#05060a")}"`) + path(rect(-19, -10, 38, 24.4, 0.5), stroke("#0c2460", 0.8)) + path(rect(9.6, -14.4, 3, 2.8, 0.4), fill("#dfe9ff")) + path(rect(14.4, -14.4, 3.6, 2.8, 0.4), fill("#ff7a5a")) + path("M-14.6 -5L-7.6 0L-14.6 5", stroke("#7dff6a", 3, cap)) + path("M-4 6h10", stroke("#ffffff", 3, cap)) });
}
function panel(s: Sheet): string {
  const v = View.fit(42, 39, 1.8, [1.5, 3, 43, 42], TURN, TILT), at = (x: number, y: number, z = 0) => v.at(x, y, z), tail = "#f09a34";
  const flex = part(s, soft([at(-8, 8, -1), at(8, 8, -1), at(8, 17, 1), at(6, 19.4, 5), at(-6, 19.4, 5), at(-8, 17, 1)], 1.2), tail) + path([-4, -1.4, 1.4, 4].map((x) => `M${at(x, 15.6, 1.4).join(" ")}L${at(x, 18.8, 4.6).join(" ")}`).join(""), stroke("#fff0b4", 1.2));
  const w = 42, h = 30, y = -4.5;
  return flex + box(s, v, { w, h, d: 1.8, r: 1, y, c: "#cdd4e0", front: path(rect(-19, y - 13, 38, 25, 0.6), fill("#161824")) + landscape(s, -17, y - 11, 34, 21) + path(poly([[-17, y - 11], [4, y - 11], [-8, y + 10], [-17, y + 10]]), fill("#ffffff38")) });
}
function brush(s: Sheet): string { return group(part(s, "M0 -1.4H17C19.6 -1.4 21 -.6 21 0S19.6 1.4 17 1.4H0Z", "#3b7ae0", { width: 0.8 }) + part(s, rect(-5.4, -2.1, 6.2, 4.2, 0.4), STEEL, { width: 0.8 }) + part(s, "M-5.4 -2.6C-9 -3.4 -12 -1.6 -14.4 1.2C-11.4 2.8 -8 3.2 -5.4 2.6Z", "#e83a34", { width: 0.8 }), "translate(29.4 20.6) rotate(-47) scale(1.04)"); }
function bin(s: Sheet): string {
  const side = "M7.4 13L12 41C12.6 45 35.4 45 36 41L40.6 13Z", ribs = [-0.72, -0.36, 0, 0.36, 0.72].map((k) => `M${24 + k * 15.6} ${16.6 - Math.abs(k) * 1.6}L${24 + k * 11.4} ${42.4 - Math.abs(k) * 1.6}`).join(""), ball = (x: number, y: number, r: number, a: number) => { const p = soft([0, 1, 2, 3, 4, 5, 6].map((i) => { const t = a + (i * Math.PI * 2) / 7, q = r * (i % 2 ? 0.86 : 1.06); return [x + q * Math.cos(t), y + q * Math.sin(t)] as Point; }), 1.6); return part(s, p, "#f4f7fd", { edge: "#7384a6", rim: 0, paint: s.slant("#ffffff", "#e6edf9", "#b2c0da"), width: 0.8 }) + path(`M${x - r * 0.5} ${y - r * 0.1}L${x} ${y - r * 0.5}L${x + r * 0.2} ${y + r * 0.1}M${x} ${y - r * 0.5}L${x + r * 0.6} ${y - r * 0.4}`, stroke("#8b9bbb", 0.7)); };
  const mouth = oval(24, 13, 16.8, 5.2), loop = [0, 120, 240].map((a) => S.around(24, 29.4, 6, 2.5, a - 48, a + 28, 2.8, 4)).join("");
  return path(mouth, `fill="${s.down("#5c7fb4", "#a9c6ea")}"`) + ball(17.6, 10, 6.6, 0.3) + ball(29.6, 8.8, 7, 1.1) + path(side, `fill="${s.across([0, "#f4faffd8"], [0.28, "#cfe3faE8".toLowerCase()], [0.6, "#93b8e6e8"], [1, "#5a86c4f0"])}"`) + path(ribs, stroke("#ffffff90", 1.3)) + path(side, stroke("#35588c", 0.9)) + path(loop, fill("#2f9e2c")) + path(loop, stroke("#ffffffd0", 0.6)) + path("M7.2 13C7.2 20 40.8 20 40.8 13", stroke("#35588c", 3.2)) + path("M7.2 13C7.2 20 40.8 20 40.8 13", `fill="none" stroke="${s.across("#ffffff", "#dcebff", "#7da4d8")}" stroke-width="1.7"`) + path("M7.2 13C7.2 6.2 40.8 6.2 40.8 13", stroke("#35588c70", 0.9));
}
/** Wheels have a thickness: the same shape, darker, down along the light. */
const wheel = (s: Sheet, d: string, c: string, deep: number, width: number) => [1, 0.66, 0.33].map((k) => group(path(d, `${fill(darker(c, 0.42))} stroke="${darker(c, 0.6)}" stroke-width="${width}"`), `translate(${deep * k * 0.8} ${deep * k})`)).join("") + part(s, d, c, { width });
function board(s: Sheet, id: BoardId, area: readonly [number, number, number, number], small = false): string {
  const b = SHELLS[id], v = View.fit(b.w, b.h, b.depth, area, TURN, TILT), g = b.glass, k = 1 / v.scale, y = g.y ?? 0, pane = rect(-g.w / 2, y - g.h / 2, g.w, g.h, g.r);
  const glare = `<g ${s.clip(pane)}>${path(poly([[-g.w / 2, y - g.h / 2], [g.w * 0.12, y - g.h / 2], [-g.w * 0.22, y + g.h / 2], [-g.w / 2, y + g.h / 2]]), `fill="${s.down("#ffffff48", "#ffffff10")}"`)}</g>`;
  const front = path(pane, fill("#0b0b12")) + lit(s, b, "", small) + glare + path(pane, stroke(alpha(darker(b.rim, 0.7), 0.8), 0.6 * k)) + (b.extras?.(s) ?? "");
  const knob = (a: number, c: string) => { const [x, yy] = v.at(27.4 * Math.sin((a * Math.PI) / 180), -27.4 * Math.cos((a * Math.PI) / 180), -b.depth * 0.3); return group(part(s, rect(-5 * v.scale, -2.4 * v.scale, 10 * v.scale, 6 * v.scale, 0.8), c, { width: 0.8 }), `translate(${x} ${yy}) rotate(${a})`); };
  return (id === "stopwatch" ? knob(-52, "#f5a417") + knob(-128, "#e0342a") : "") + box(s, v, { w: b.w, h: b.h, d: b.depth, r: b.r, c: b.rim, body: b.body, front, edge: darker(b.body, 0.62) });
}
/** Real boards are 24 to 175 mm wide; here they keep an order of size but the same weight. */
const AREA: Record<BoardId, readonly [number, number, number, number]> = { tab5: [1.8, 6, 42.6, 34], stopwatch: [4, 3, 39, 41], sticks3: [9, 1.5, 28, 43], atoms3: [6, 6, 34, 36], atoms3r: [6, 6, 34, 36], corep4x: [3, 3, 40, 41], mosaicox: [3, 3, 40, 41], d125: [1.8, 6, 42.6, 34] };

function plug(s: Sheet): string {
  const P = S.PLUG, sign = (c: string, w: number) => path(P.sign, stroke(c, w, cap)) + P.ends.map(([x, y, r]) => path(oval(x, y, r), fill(c))).join("") + path(rect(P.square[0], P.square[1], P.square[2], P.square[2]), fill(c)) + path(P.arrow, fill(c));
  const wire = path(P.cable, stroke("#1c2436", 4.6, cap)) + path(P.cable, stroke("#5a6884", 3, cap)) + group(path(P.cable, stroke("#a9b6d0", 0.9, cap)), "translate(-.6 -.7)");
  return group(wire + part(s, P.sleeve, "#4a5672", { rim: 0.4 }) + part(s, P.tip, STEEL, { edge: "#4a566c" }) + path("M-2.6 -16.8H2.6", stroke("#4a566c", 1.1, cap)) + part(s, P.body, BLUE, { edge: "#143a86" }) + group(sign("#10336f", 1.3), "translate(.5 .7)") + sign("#ffffff", 1.3), "translate(24.5 20.6) rotate(24) scale(.8)");
}
const big: Partial<Record<IconName, Draw>> = {
  usb: plug,
  computer, devices: chipBoard, console: terminal, screen: panel, trash: bin,
  folder: (s) => folder(s, false), "folder-open": (s) => folder(s, true),
  "file-code": (s) => sheetOf(s, codeLines(-11, -11.6, 4.1, 1, 1.7) + group(path("M-3.6 -4.4L-8 0L-3.6 4.4M3.6 -4.4L8 0L3.6 4.4", stroke("#ffffff", 5, cap)) + path("M-3.6 -4.4L-8 0L-3.6 4.4M3.6 -4.4L8 0L3.6 4.4", stroke("#1f5fd0", 2.7, cap)), "translate(3 11)")),
  "file-image": (s) => sheetOf(s, landscape(s, -11.4, -8, 22.8, 20) + path(rect(-11.4, -8, 22.8, 20), stroke("#4b5f88", 0.9))),
  "file-text": (s) => sheetOf(s, path("M-11 -13.6h11M-11 -9.4h11M-11 -4h22M-11 .2h22M-11 4.4h22M-11 8.6h22M-11 12.8h13", stroke("#7186b4", 1.6))),
  editor: (s) => sheetOf(s, path(rect(-15, -19, 5, 38), fill("#ffd9d9")) + path("M-9.6 -19v38", stroke("#ee8f8f", 0.8)) + codeLines(-7.4, -12.6, 5, 1, 2), 2.6) + pencil(s, [41.4, 9.4], [15.4, 40.4], 7),
  devtools: (s) => group(beetle(s, 0.9), "translate(18.8 20.8) rotate(-24) scale(1)") + glass(s, 28.4, 27.4, 8.8, 13, 0.8),
  appearance: (s) => part(s, S.PALETTE + S.THUMB, "#e2b070", { edge: "#7c4f1c" }) + S.BLOBS.map(([c, x, y, r]) => part(s, oval(x, y, r, r * 0.9), c, { width: 0.7 })).join("") + brush(s),
  help: (s) => ball(s, 23.5, 23, 20.5, BLUE, 0.9) + mark(S.QUESTION, 5.2, BLUE) + group(path(S.QUESTION_DOT, fill(alpha(darker(BLUE, 0.6), 0.6))), "translate(.7 1)") + path(S.QUESTION_DOT, fill("#ffffff")),
  globe: (s) => { const o = oval(23.5, 23, 20.5); return path(o, `fill="${s.glow(0.36, 0.28, 0.85, "#c4ecff", [0.45, "#3f97ee"], [1, "#1748a4"])}"`) + `<g ${s.clip(o)}>${group(path(S.LAND, `fill="${s.slant("#c8f07a", "#58b83a", "#1f7a2a")}"`) + path(S.LAND, stroke("#2a6e2ea0", 0.7)), "translate(-1.6 -1.6) scale(1.03)")}${path(oval(17, 13, 13, 8), `fill="${s.down("#ffffff80", "#ffffff06")}" transform="rotate(-24 17 13)"`)}</g>` + path(oval(23.5, 23, 19.3), `fill="none" stroke="${s.slant("#ffffffd0", "#ffffff30", [0.7, "#ffffff00"])}" stroke-width="1.1"`) + path(o, stroke("#123a80", 0.9)); },
  settings: (s) => wheel(s, gear(18.4, 18.2, 16.6, 12.8, 9, 5.4, 6), "#a9b9d6", 2.2, 0.9) + wheel(s, gear(33.6, 32.8, 10.4, 7.9, 8, 3.2, 10), AMBER, 1.8, 0.9),
};
for (const { id } of BOARDS) big[`board-${id}`] = (s) => board(s, id, AREA[id]);

// ---- the same things for 16 pixels: seen from the front, fewer and bolder parts
const W = 0.5, small16 = (s: Sheet, d: string, c: string, o: Parameters<typeof part>[3] = {}) => part(s, d, c, { width: W, ...o });
const leaf = (s: Sheet, art: string) => group(path(S.LEAF.sheet(11, 13.5, 3.5), `fill="${s.slant("#ffffff", "#ffffff", "#d3def2")}"`) + art + path(S.LEAF.sheet(11, 13.5, 3.5), stroke("#5a6e98", W)) + path(S.LEAF.fold(11, 13.5, 3.5), `fill="${s.slant("#ffffff", "#a9bad8")}"`) + path(S.LEAF.fold(11, 13.5, 3.5), stroke("#5a6e98", W)), "translate(7.75 7.5)");
function folder16(s: Sheet, open: boolean): string {
  const c = "#f8cf57", e = { edge: "#a8761a" }, warm = s.slant([0, "#fff3bd"], [0.45, "#fbdc74"], [1, "#efb63e"]);
  return small16(s, soft([[0.75, 4], [1.25, 2.25], [5.6, 2.25], [6.6, 3.75], [13.75, 3.75], [13.75, 13.25], [0.75, 13.25]], 0.6), darker(c, 0.1), e) + (open ? small16(s, rect(2.25, 4.75, 9.5, 7), PAPER, { edge: "#7487ac", rim: 0 }) + small16(s, soft([[2.9, 7.25], [14.9, 7.25], [12.9, 13.25], [0.75, 13.25]], 0.5), c, { ...e, paint: warm }) : small16(s, rect(0.75, 5.75, 13.5, 7.5, 0.6), c, { ...e, paint: warm }));
}
function board16(s: Sheet, id: BoardId): string {
  const b = SHELLS[id], wide = b.w / b.h, k = wide > 1.05 ? 14 / b.w : 13.5 / b.h, tight = id.startsWith("atom") ? 0.9 : 1, z = k * tight, u = W / z;
  const slim = id === "sticks3" ? 1.24 : 1, g = b.glass, y = g.y ?? 0, frame = 1.15 / z, gw = slim > 1 ? g.w * 1.12 : Math.min(b.w - 2 * frame, id === "mosaicox" ? 99 : g.w), gh = slim > 1 ? g.h : Math.min(b.h - 2 * frame, g.h), pane = rect(-gw / 2, y - gh / 2, gw, gh, id === "stopwatch" ? gw / 2 : id === "mosaicox" ? 6.6 : g.r);
  const fit = { ...b, glass: g, screen: { ...b.screen, w: gw - u * 1.2, h: gh - u * 1.2, r: id === "stopwatch" ? gw / 2 : id === "mosaicox" ? 5.6 : 0 } }, knobs = id === "stopwatch" ? [[-52, "#f5a417"], [-128, "#e0342a"]].map(([a, c]) => group(small16(s, rect(-6, -28.8, 12, 7, 1), c as string, { width: u }), `rotate(${a})`)).join("") : "";
  return group(knobs + part(s, rect(-b.w / 2, -b.h / 2, b.w, b.h, b.r), b.rim, { width: u, edge: darker(b.body, 0.6) }) + path(pane, fill("#0b0b12")) + lit(s, fit, "", true) + (b.extras && id === "sticks3" ? path(rect(-6.4, 12.4, 12.8, 4.6, 2), fill("#3f9cff")) : ""), `translate(7.75 7.5) scale(${z * slim} ${z})`);
}
const small: Partial<Record<IconName, Draw>> = {
  usb: (s) => { const w = "M7 11.4C7 13.8 8.4 14.2 10 14.2C12.4 14.2 12 11.6 14.4 11.4"; return group(path(w, stroke("#1c2436", 2.1, cap)) + path(w, stroke("#8291b0", 1, cap)) + small16(s, rect(4.75, 0.75, 4.5, 4, 1), STEEL, { edge: "#4a566c" }) + small16(s, rect(3, 3.75, 8, 7.75, 1.6), BLUE, { edge: "#143a86" }) + path("M7 9.8V5.4M7 8.6L5 7.2V6.4M7 7.9L9 6.6V5.8", stroke("#ffffff", 0.9, cap)), "translate(-1.1 .1) scale(.96)"); },
  computer: (s) => small16(s, soft([[4, 12.25], [11, 12.25], [12.25, 14.25], [2.75, 14.25]], 0.5), STEEL) + small16(s, rect(5.75, 10.75, 3.5, 2), STEEL, { rim: 0 }) + small16(s, rect(0.75, 0.75, 13.5, 10.5, 1), "#ccd3e0") + path(rect(2.25, 2.25, 10.5, 7.5, 0.4), `fill="${s.slant("#b4e2ff", "#2f86ea", "#1048b4")}"`) + path(rect(2.25, 2.25, 10.5, 7.5, 0.4), stroke("#3a4866", 0.5)),
  folder: (s) => folder16(s, false), "folder-open": (s) => folder16(s, true),
  "file-code": (s) => leaf(s, path("M-1.2 -1.8L-3.6 .8L-1.2 3.4M1.2 -1.8L3.6 .8L1.2 3.4", stroke("#1f5fd0", 1.5))),
  "file-image": (s) => leaf(s, landscape(s, -4, -2.75, 8, 7.5) + path(rect(-4, -2.75, 8, 7.5), stroke("#4b5f88", 0.5))),
  "file-text": (s) => leaf(s, path("M-3.75 -4h3.5M-3.75 -2h7.5M-3.75 0h7.5M-3.75 2h7.5M-3.75 4h5", stroke("#7f93be", 1))),
  editor: (s) => leaf(s, path("M-3.75 -4h3M-3.75 -2h5M-3.75 0h3", stroke("#2a66c8", 1)) + path("M-3.75 2h2", stroke("#d2691e", 1))) + pencil(s, [13.9, 3.2], [5.8, 12.9], 3),
  devices: (s) => [4, 7.5, 11].map((k) => path(`M${k} .75v13.5M.75 ${k}h13.5`, stroke("#8a6a1c", 1.7)) + path(`M${k} 1.1v12.8M1.1 ${k}h12.8`, stroke("#f6d67e", 0.9))).join("") + small16(s, rect(2.75, 2.75, 9.5, 9.5, 0.8), "#4d5364", { edge: "#14161e" }) + path(oval(5, 5, 0.8), fill("#c6cee0")) + path("M5.6 9.8h4.4", stroke("#a2abc0", 0.9)),
  devtools: (s) => group(beetle(s, 1.9), "translate(7.4 8.2) scale(.395)"),
  console: (s) => small16(s, rect(0.75, 1.25, 13.5, 12, 1), "#2f6fe4") + path(rect(2, 4, 11, 8), `fill="${s.slant("#434960", "#0c0d14")}"`) + path("M3.4 5.8L5.6 7.9L3.4 10", stroke("#7dff6a", 1.3)) + path("M7 10.5h3.5", stroke("#ffffff", 1)),
  screen: (s) => small16(s, rect(4.75, 10.25, 5.5, 4), "#f09a34") + path("M6.25 12v1.8M7.5 12v1.8M8.75 12v1.8", stroke("#fff0b4", 0.6)) + small16(s, rect(0.75, 0.75, 13.5, 10.5, 0.7), "#d5dbe6") + landscape(s, 2.25, 2.25, 10.5, 7.5) + path(rect(2.25, 2.25, 10.5, 7.5), stroke("#161824", 0.6)),
  appearance: (s) => group(part(s, S.PALETTE + S.THUMB, "#e2b070", { edge: "#7c4f1c", width: 1.7 }) + S.BLOBS.map(([c, x, y]) => path(oval(x, y, 4.3), fill(c))).join(""), "translate(0 .2) scale(.325)") + group(brush(s), "translate(-.6 .4) scale(.34)"),
  help: (s) => ball(s, 7.5, 7.5, 6.75, BLUE, W) + group(mark(S.QUESTION, 5.8, BLUE) + path(oval(24.2, 37, 3.4), fill("#ffffff")), "translate(-.45 -.45) scale(.328)"),
  globe: (s) => group(big.globe!(s), "translate(-.1 .05) scale(.323)") + path(oval(7.49, 7.48, 6.62), stroke("#123a80", W)),
  trash: (s) => group(path(oval(24, 10, 19, 6), fill("#5c7fb4")) + path(soft([[10, 9], [16, 1], [24, 6], [31, 0.5], [39, 9], [30, 14], [16, 14]], 1.5), "fill=\"#ffffff\" stroke=\"#7384a6\" stroke-width=\"1.7\"") + path("M5 11L10.4 42C11 46 37 46 37.6 42L43 11C38 17 10 17 5 11Z", `fill="${s.across("#eef6ff", "#a9c9f0", "#5a86c4")}" stroke="#35588c" stroke-width="1.8" stroke-linejoin="round"`) + path("M16 19l2.4 21M24 20v21M32 19l-2.4 21", stroke("#4a74b0", 2)) + path("M5 11C8 17.6 40 17.6 43 11", stroke("#ffffff", 1.5)), "translate(.3 .55) scale(.295)"),
  settings: (s) => wheel(s, gear(7.25, 6.9, 6.3, 4.5, 8, 2, 0), "#a9b9d6", 0.6, W),
};
for (const { id } of BOARDS) small[`board-${id}`] = (s) => board16(s, id);

// ---- tools and states, in a square of 16, for every size
const E = 0.5, tint = (s: Sheet, d: string | readonly string[], c: string) => (typeof d === "string" ? [d] : d).map((x) => part(s, x, c, { width: E })).join("");
const tools: Partial<Record<IconName, Draw>> = {
  run: (s) => tint(s, S.PLAY, GREEN), pause: (s) => tint(s, S.PAUSE, BLUE), step: (s) => tint(s, S.STEP, BLUE), stop: (s) => tint(s, S.STOP, RED), rewind: (s) => tint(s, S.REWIND, BLUE), reboot: (s) => tint(s, S.REBOOT, GREEN), revert: (s) => tint(s, S.REVERT, BLUE),
  power: (s) => ball(s, 7.5, 7.5, 6.75, RED, E) + group(mark(S.POWER.ring + S.POWER.bar, 1.7, RED), "translate(-.5 -.5)"),
  save: (s) => tint(s, S.FLOPPY.body, "#4a63cc") + path(S.FLOPPY.label, `fill="${s.slant("#ffffff", "#d3def2")}"`) + path("M4.5 9.25h6M4.5 11.25h6", stroke("#8b9bbb", 0.5)) + path(S.FLOPPY.shutter, `fill="${s.slant("#ffffff", "#a4aec2")}"`) + path(S.FLOPPY.slot, fill("#2a3670")),
  inspect: (s) => path(rect(1.5, 1.5, 10.5, 9.5), `${fill("#d3e5fc")} stroke="#1f5fd0" stroke-width="1" stroke-dasharray="2 1"`) + group(path(S.ARROW, `fill="${s.slant("#ffffff", "#ffffff", "#cfd9ea")}" stroke="#16203a" stroke-width=".9" stroke-linejoin="round"`), "translate(6.8 4.7) scale(.95)"),
  camera: (s) => tint(s, S.CAMERA.body, "#7f8ba6") + path(rect(1, 6.5, 13, 4), fill("#3a425a")) + path(oval(...S.CAMERA.lens, 3.7), `fill="${s.slant("#ffffff", "#98a4bc")}" stroke="#2a3148" stroke-width=".6"`) + path(oval(...S.CAMERA.lens, 2.5), `fill="${s.glow(0.35, 0.3, 0.8, "#d4f0ff", "#3f8ae4", "#0c2a6c")}"`) + path(rect(11.5, 5, 1.5, 1), fill("#fff3a0")),
  search: (s) => glass(s, 5.9, 5.9, 4.4, 6.9, 0.5, true),
  info: (s) => ball(s, 7.5, 7.5, 6.75, BLUE, E) + mark("M7.5 7V11", 2, BLUE) + path(oval(7.5, 4.2, 1.2), fill("#ffffff")),
  warning: (s) => tint(s, S.TRIANGLE, "#ffcf26") + path("M7.75 5.2V9", stroke("#2a2208", 1.9, cap)) + path(oval(7.75, 11.5, 1.1), fill("#2a2208")),
  error: (s) => ball(s, 7.5, 7.5, 6.75, RED, E) + mark("M4.9 4.9L10.1 10.1M10.1 4.9L4.9 10.1", 2, RED),
  check: (s) => ball(s, 7.5, 7.5, 6.75, GREEN, E) + mark("M4.1 7.8L6.6 10.3L11 5", 2, GREEN),
};
export const luna = { big, small, tools, shadow: (s: Sheet, art: string, size: number) => { const k = size / 48; return s.shadow(art, size === 16 ? { x: 0.45, y: 0.5, blur: 0.35, opacity: 0.42 } : { x: 1.1 * k + 0.2, y: 1.4 * k + 0.2, blur: 0.9 * k + 0.12, opacity: 0.42 }); } };
