// The eight boards as all sets draw them: real sizes in millimetres and real colours, and a sign of the app each one runs.
import type { BoardId } from "../../src/contract.ts";
import { arc, fill, group, oval, path, rect, type Sheet, stroke } from "./kit.ts";

export interface Shell {
  w: number; h: number; r: number; depth: number;
  /** walls and front rim */ body: string; rim: string;
  /** cover glass */ glass: { w: number; h: number; r: number; y?: number };
  /** lit area */ screen: { w: number; h: number; r: number; y?: number };
  /** parts on the front, in millimetres */ extras?: (s: Sheet) => string;
  /** the picture on the screen, 100 units wide */ app: (s: Sheet) => string;
  /** ... for 16 pixels: one bold sign */ tiny: (s: Sheet) => string;
}
const CYAN = "#2fd0e0", PINK = "#ff4f9a", YELLOW = "#ffd23c", TRACK = "#34345a";
const line = (d: string, c: string, w: number) => path(d, stroke(c, w, 'stroke-linecap="round"'));
const TWO = "M0 2.2Q0 0 2.6 0Q5.2 0 5.2 2.4Q5.2 4.2 0 9.6H5.4";
const BRICKS = ["#ffd060", "#ffa850", "#ff6a6a", "#d050a0"], INK = "#1c1208";
/** The pet of the Pocket pet app, 60 units wide. */
const PET = "M4 24V6L16 14H44L56 6V24Q60 30 60 38Q60 54 46 54H14Q0 54 0 38Q0 30 4 24Z";

export const SHELLS: Record<BoardId, Shell> = {
  tab5: { w: 128, h: 80, r: 5.5, depth: 13, body: "#e4e4e2", rim: "#f6f6f4", glass: { w: 119, h: 71, r: 3 }, screen: { w: 110, h: 62, r: 1 },
    app: () => line(arc(50, 28, 19, -140, 140), TRACK, 6.5) + line(arc(50, 28, 19, -140, 50), CYAN, 6.5) + group(line(TWO, "#ffffff", 2.4), "translate(42.5 23.4)") + group(line(TWO, "#ffffff", 2.4), "translate(51.8 23.4)") + path(oval(14, 28, 7.5), fill(TRACK)) + line("M10.8 28h6.4", "#ffffff", 2.2) + path(oval(86, 28, 7.5), fill(CYAN)) + line("M82.6 28h6.8M86 24.6v6.8", "#0d2230", 2.2),
    tiny: () => line(arc(50, 30, 17, -135, 135), TRACK, 11) + line(arc(50, 30, 17, -135, 60), CYAN, 11) },
  stopwatch: { w: 52, h: 52, r: 26, depth: 13, body: "#3a3b40", rim: "#4a4b51", glass: { w: 47, h: 47, r: 23.5 }, screen: { w: 45, h: 45, r: 22.5 },
    app: () => path(oval(50, 50, 38), stroke("#48203f", 9)) + path(oval(50, 50, 26.5), stroke("#453a2c", 9)) + path(oval(50, 50, 15), stroke("#1d3d50", 9)) + line(arc(50, 50, 38, 0, 290), PINK, 9) + line(arc(50, 50, 26.5, 0, 215), YELLOW, 9) + line(arc(50, 50, 15, 0, 140), CYAN, 9),
    tiny: () => line(arc(50, 50, 33, 0, 270), PINK, 14) + line(arc(50, 50, 12, 0, 180), CYAN, 14) },
  sticks3: { w: 24, h: 48, r: 3.6, depth: 12, body: "#3d3f44", rim: "#51535a", glass: { w: 16.8, h: 27, r: 0.8, y: -6.9 }, screen: { w: 15, h: 25, r: 0.4, y: -6.9 }, extras: (s) => path(rect(-5.6, 12.2, 11.2, 3, 1.5), `fill="${s.down("#58b6ff", "#0a6fe0")}"`),
    app: () => path(rect(0, 0, 100, 170, 0), fill("#ff7a20")) + path(oval(27, 52, 15, 25), stroke(INK, 12)) + line("M64 34L75 26V78", INK, 12) + path(oval(27, 118, 15, 25), stroke(INK, 12)) + path(oval(73, 118, 15, 25), stroke(INK, 12)),
    tiny: () => path(rect(0, 0, 100, 170, 0), fill("#ff7a20")) + path(oval(50, 84, 22, 42), stroke(INK, 19)) },
  atoms3: { w: 24, h: 24, r: 3.4, depth: 12.9, body: "#e6e6e3", rim: "#f7f7f5", glass: { w: 17.6, h: 17.6, r: 0.8 }, screen: { w: 16, h: 16, r: 0.4 },
    app: (s) => path(rect(15, 15, 70, 70, 15), `fill="${s.slant("#ffffff", "#ffd9d2")}"`) + [[32, 32], [68, 32], [50, 50], [32, 68], [68, 68]].map(([x, y]) => path(oval(x!, y!, 7.6), fill("#e0384a"))).join(""),
    tiny: () => path(rect(6, 6, 88, 88, 16), fill("#ffffff")) + [[30, 30], [50, 50], [70, 70]].map(([x, y]) => path(oval(x!, y!, 10), fill("#e0384a"))).join("") },
  atoms3r: { w: 24, h: 24, r: 3.4, depth: 12.9, body: "#8f9094", rim: "#a5a6aa", glass: { w: 17.6, h: 17.6, r: 0.8 }, screen: { w: 16, h: 16, r: 0.4 },
    app: () => path(rect(0, 0, 100, 100, 0), fill("#8fe3e2")) + path(rect(0, 76, 100, 24, 0), fill("#4fc27a")) + path(oval(80, 18, 11), fill("#fff0b8")) + group(path(PET, fill("#ffd23c") + ' stroke="#4a2440" stroke-width="5" stroke-linejoin="round"') + path(oval(18, 30, 3.6) + oval(42, 30, 3.6), fill("#4a2440")) + path(oval(10, 39, 4.6) + oval(50, 39, 4.6), fill("#ff8a80")) + line("M25 37Q30 42 35 37", "#4a2440", 3), "translate(15 32)"),
    tiny: () => path(rect(0, 0, 100, 100, 0), fill("#8fe3e2")) + path(rect(0, 80, 100, 20, 0), fill("#4fc27a")) + group(path(PET, fill("#ffd23c")) + path(oval(17, 32, 5.5) + oval(43, 32, 5.5), fill("#4a2440")), "translate(11 16) scale(1.3)") },
  corep4x: { w: 54, h: 54, r: 6, depth: 22, body: "#c9cacf", rim: "#7f828b", glass: { w: 49.6, h: 49.6, r: 4.2 }, screen: { w: 44, h: 44, r: 0.6 },
    app: (s) => path(rect(22, 8, 56, 56, 5), `fill="${s.down("#ffb23c", "#ff5c7c", "#7b3fd6")}"`) + path(oval(50, 34, 13), fill("#fff0b8")) + path("M22 52L38 42L52 54L64 46L78 56V59a5 5 0 0 1-5 5H27a5 5 0 0 1-5-5Z", fill("#3b1f7c")) + line("M14 78h72", TRACK, 6) + line("M14 78h40", "#ffffff", 6) + path(oval(54, 78, 6), fill("#ffffff")),
    tiny: (s) => path(rect(16, 6, 68, 60, 4), `fill="${s.down("#ffb23c", "#ff5c7c", "#7b3fd6")}"`) + line("M14 84h72", TRACK, 11) + line("M14 84h38", "#ffffff", 11) },
  mosaicox: { w: 47, h: 47, r: 8.3, depth: 19, body: "#8d9097", rim: "#5b5d64", glass: { w: 46, h: 46, r: 7.8 }, screen: { w: 39, h: 39, r: 5.2 },
    app: () => BRICKS.map((c, y) => [0, 1, 2, 3, 4].filter((x) => y < 3 || x % 2).map((x) => path(rect(5 + x * 18.4, 9 + y * 12.4, 16.4, 9.6, 2.4), fill(c))).join("")).join("") + path(oval(40, 70, 5.4), fill("#ffffff")) + line("M34 88h26", "#ffffff", 7),
    tiny: () => BRICKS.slice(0, 3).map((c, y) => [0, 1, 2].map((x) => path(rect(4 + x * 32, 4 + y * 17, 28, 13, 2), fill(c))).join("")).join("") + path(oval(46, 69, 9), fill("#ffffff")) + line("M30 91h40", "#ffffff", 12) },
  d125: { w: 175, h: 109, r: 4, depth: 9, body: "#0f6b3c", rim: "#1f9a58", glass: { w: 158, h: 92, r: 2 }, screen: { w: 150, h: 84, r: 1 }, extras: () => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => path(oval(a! * 82.5, b! * 49.5, 3.6), fill("#f2d38a")) + path(oval(a! * 82.5, b! * 49.5, 1.7), fill("#5d4a1c"))).join(""),
    app: () => line(arc(27, 24, 16, -130, 130), TRACK, 5.5) + line(arc(27, 24, 16, -130, 40), CYAN, 5.5) + line("M27 24L34 15", "#ffffff", 3) + line(arc(73, 24, 16, -130, 130), TRACK, 5.5) + line(arc(73, 24, 16, -130, 95), PINK, 5.5) + line("M73 24L83 28", "#ffffff", 3) + [3, 6, 8, 5, 4, 7, 9, 6, 3].map((v, i) => path(rect(26 + i * 5.6, 52 - v, 3.6, v, 0.8), fill(i % 2 ? "#ff9a4a" : YELLOW))).join(""),
    tiny: () => line(arc(27, 30, 15, -130, 130), CYAN, 10) + line(arc(73, 30, 15, -130, 130), PINK, 10) },
};
/** The lit screen, in millimetres round the middle of the front. `veil` lies over the picture. */
export function lit(s: Sheet, b: Shell, veil = "", tiny = false): string {
  const { w, h, r, y = 0 } = b.screen, shape = rect(-w / 2, y - h / 2, w, h, r);
  return path(shape, `fill="${s.down("#26244a", "#0c0b1c")}"`) + `<g ${s.clip(shape)}>${group((tiny ? b.tiny : b.app)(s), `translate(${-w / 2} ${y - h / 2}) scale(${w / 100})`)}</g>` + veil;
}
