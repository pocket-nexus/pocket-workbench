// The mouse cursors: classic on the pixel grid in black and white, luna the same shapes smooth with a shadow, aqua black in a white rim.
import type { ThemeId } from "../../src/contract.ts";
import { fill, group, oval, path, type Pixels, type Point, poly, rasterise, Sheet, soft, stroke } from "./kit.ts";
import { Grid, P } from "./pixel.ts";

export const KINDS = ["default", "text", "pointer", "ew-resize", "ns-resize", "nwse-resize", "nesw-resize", "wait"] as const;
export type Kind = (typeof KINDS)[number];
export interface Drawn { pixels: Pixels; hot: Point }
const SIDE = 32;

// ---- classic
const ARROW = `
K
KK
KWK
KWWK
KWWWK
KWWWWK
KWWWWWK
KWWWWWWK
KWWWWWWWK
KWWWWWWWWK
KWWWWWWWWWK
KWWWWWWKKKKK
KWWWKWWK
KWWKKWWK
KWK..KWWK
KK...KWWK
K.....KWWK
......KWWK
.......KK`;
const HAND = `
.....KK
....KWWK
....KWWK
....KWWK
....KWWK
....KWWKKK
....KWWKWWKKK
....KWWKWWKWWKK
.KK.KWWKWWKWWKWK
KWWKKWWWWWWWWKWWK
KWWWKWWWWWWWWWWWK
.KWWKWWWWWWWWWWWK
..KWKWWWWWWWWWWWK
..KWWWWWWWWWWWWWK
...KWWWWWWWWWWWK
...KWWWWWWWWWWWK
....KWWWWWWWWWK
....KWWWWWWWWWK
.....KKKKKKKKK`;
const BEAM = `
KKK.KKK
...K
...K
...K
...K
...K
...K
...K
...K
...K
...K
...K
...K
...K
...K
...K
KKK.KKK`;
const WIDE = `
....K.............K
...KK.............KK
..KWK.............KWK
.KWWKKKKKKKKKKKKKKKWWK
KWWWWWWWWWWWWWWWWWWWWWK
.KWWKKKKKKKKKKKKKKKWWK
..KWK.............KWK
...KK.............KK
....K.............K`;
const SLANT = `
KKKKKKKK
KWWWWWK
KWWWWK
KWWWK
KWWWWK
KWWKWWK....K
KWK.KWWK..KK
KK...KWWKKWK
K.....KWWWWK
.......KWWWK
......KWWWWK
.....KWWWWWK
....KKKKKKKK`;
const GLASS = `
KKKKKKKKKKKKK
KWgWWWWWWWgdK
KKKKKKKKKKKKK
.KWgWWWWWgdK
.KWgWWWWWgdK
.KWgKWKWKgdK
.KWWgKWKgddK
..KWWgKgddK
...KWWgddK
....KWKdK
....KWWdK
...KWWKWdK
..KWWWWWWdK
.KWWWWKWWWdK
.KWWWKWKWWdK
.KWWKWKWKWdK
.KWKWKWKWKdK
KKKKKKKKKKKKK
KWgWWWWWWWgdK
KKKKKKKKKKKKK`;
const turned = (rows: string) => { const r = rows.trim().split("\n"), w = Math.max(...r.map((x) => x.length)); return Array.from({ length: w }, (_, x) => r.map((row) => row[x] ?? ".").join("")).join("\n"); };
const mirrored = (rows: string) => { const r = rows.trim().split("\n"), w = Math.max(...r.map((x) => x.length)); return r.map((row) => [...row.padEnd(w, ".")].reverse().join("")).join("\n"); };
function classic(kind: Kind): Drawn {
  const [rows, hot] = ({ default: [ARROW, [0, 0]], text: [BEAM, [3, 8]], pointer: [HAND, [5, 0]], "ew-resize": [WIDE, [11, 4]], "ns-resize": [turned(WIDE), [4, 11]], "nwse-resize": [SLANT, [6, 6]], "nesw-resize": [mirrored(SLANT), [6, 6]], wait: [GLASS, [6, 9]] } as const)[kind];
  const g = new Grid(SIDE), r = rows.trim().split("\n"), x = (SIDE - Math.max(...r.map((v) => v.length))) >> 1, y = (SIDE - r.length) >> 1;
  return { pixels: g.art(x, y, r.join("\n"), P).pixels(SIDE), hot: [x + hot[0], y + hot[1]] };
}

// ---- luna and aqua: one set of outlines round the hot spot
const HANDS = "M-1.9 -.4C-1.9 -2.2 1.7 -2.2 1.7 -.4V6.2C2 5 5 5 5 6.9C5.4 5.9 8.2 6 8.2 7.9C8.7 7.1 11.1 7.3 11.1 9.2V13.4C11.1 15.6 9.6 17 9.4 19.4H0C-.2 17.2 -3.4 14 -5.6 10.6C-6.8 8.6 -4.6 7.2 -3.2 8.8L-1.9 10.4Z";
const double = (l: number, h: number, t: number) => soft([[-l, 0], [-l + h, -h], [-l + h, -t], [l - h, -t], [l - h, -h], [l, 0], [l - h, h], [l - h, t], [-l + h, t], [-l + h, h]], 0.3);
const SHAPES: Record<Exclude<Kind, "wait" | "text">, [string, number]> = {
  default: [poly([[0, 0], [0, 16.2], [3.8, 12.7], [6.3, 18.4], [9, 17.2], [6.5, 11.7], [11.7, 11.5]]), 0], pointer: [HANDS, 0], "ew-resize": [double(10.5, 4.4, 1.2), 0], "ns-resize": [double(10.5, 4.4, 1.2), 90], "nwse-resize": [double(9.5, 4.2, 1.2), 45], "nesw-resize": [double(9.5, 4.2, 1.2), -45],
};
const HOT: Record<Kind, Point> = { default: [9, 6], text: [16, 16], pointer: [13, 7], "ew-resize": [16, 16], "ns-resize": [16, 16], "nwse-resize": [16, 16], "nesw-resize": [16, 16], wait: [16, 16] };
const I_BEAM = "M-3.4 -8.4C-1.6 -8.4 0 -8 0 -6.6C0 -8 1.6 -8.4 3.4 -8.4M0 -6.8V6.8M-3.4 8.4C-1.6 8.4 0 8 0 6.6C0 8 1.6 8.4 3.4 8.4";
function hourglass(s: Sheet): string {
  const bulb = "M-6 -8.4H6C6 -4 1.2 -2.6 1.2 0S6 4 6 8.4H-6C-6 4 -1.2 2.6 -1.2 0S-6 -4 -6 -8.4Z", sand = "M-3.8 -4.6H3.8C2.8 -2.8 .5 -1.8 .4 0V4C2.6 4.6 4.8 6 5.2 8.4H-5.2C-4.8 6 -2.6 4.6 -.4 4V0C-.5 -1.8 -2.8 -2.8 -3.8 -4.6Z", cap = (y: number) => path(`M-7.6 ${y - 1.4}H7.6V${y + 1.4}H-7.6Z`, `fill="${s.across("#ffffff", "#5a94ec", "#1c4aa6")}" stroke="#12306e" stroke-width=".9" stroke-linejoin="round"`);
  return path(bulb, `fill="${s.across("#ffffff", "#e2f0ff", "#a8c8f0")}" stroke="#34548c" stroke-width=".9"`) + path(sand, `fill="${s.across("#ffe9a0", "#f0b430")}"`) + path("M-3.6 -7C-3.4 -4.8 -2 -3.4 -1 -2.2", stroke("#ffffff", 0.9)) + cap(-9.4) + cap(9.4);
}
/** A glass disc of coloured blades. */
function disc(s: Sheet): string {
  const hues = ["#f8d62e", "#f59a22", "#ec4430", "#d83c9c", "#8a4cd8", "#3c6ee8", "#2cb4e4", "#4cc83c"], blade = (i: number) => { const a = (i * Math.PI) / 4, b = a + Math.PI / 4 + 0.02, r = 8.6, p = (t: number, q: number) => `${(q * Math.sin(t)).toFixed(3)} ${(-q * Math.cos(t)).toFixed(3)}`; return path(`M0 0Q${p(a + 0.45, r * 0.55)} ${p(a, r)}A${r} ${r} 0 0 1 ${p(b, r)}Q${p(b + 0.45, r * 0.55)} 0 0Z`, fill(hues[i]!)); };
  return hues.map((_, i) => blade(i)).join("") + path(oval(0, 0, 8.6), `fill="${s.glow(0.5, 0.5, 0.5, [0, "#ffffff70"], [0.55, "#ffffff10"], [0.86, "#00000010"], [1, "#00000060"])}"`);
}
function smooth(theme: "luna" | "aqua", kind: Kind): Promise<Drawn> {
  const s = new Sheet(), [x, y] = HOT[kind], [ink, line] = theme === "luna" ? ["#ffffff", "#000000"] : ["#000000", "#ffffff"]; let art: string;
  if (kind === "wait") art = theme === "luna" ? hourglass(s) : disc(s);
  else if (kind === "text") art = theme === "luna" ? path(I_BEAM, stroke("#ffffffc0", 2.4)) + path(I_BEAM, stroke("#000000", 1)) : path(I_BEAM, stroke("#ffffffe0", 2.6)) + path(I_BEAM, stroke("#000000", 1.1));
  else { const [d, turn] = SHAPES[kind]; art = group(theme === "luna" ? path(d, `${fill(kind === "default" || kind === "pointer" ? ink! : "#ffffff")} stroke="${line}" stroke-width="1.1" stroke-linejoin="round"`) + (kind === "pointer" ? path("M1.7 6V9.6M5 7V10M8.2 8V10.6", stroke("#000000", 0.9)) : "") : path(d, stroke(line!, 2.6)) + path(d, fill(ink!)) + (kind === "pointer" ? path(d, fill("#ffffff")) + path(d, stroke("#000000", 1.1)) + path("M1.7 6V10M5 7V10.4M8.2 8V11", stroke("#000000", 0.8)) : ""), `rotate(${turn})`); }
  const still = kind === "wait" && theme === "aqua";
  return rasterise(s.svg(SIDE, SIDE, group(still ? art : s.shadow(art, theme === "luna" ? { x: 1.4, y: 1.4, blur: 0.8, opacity: 0.4 } : { x: 0, y: 1.1, blur: 0.9, opacity: 0.45 }), `translate(${x} ${y})`)), SIDE * 2).then((pixels) => ({ pixels, hot: HOT[kind] }));
}
export const drawCursor = async (theme: ThemeId, kind: Kind): Promise<Drawn> => (theme === "classic" ? classic(kind) : smooth(theme, kind));
