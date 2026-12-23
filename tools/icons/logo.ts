// The PocketJS mark for the Start buttons and the aqua menu: a yellow shell, a dark face, a round pink key and two bars.
import type { ThemeId } from "../../src/contract.ts";
import { alpha, darker, lighter, oval, path, type Pixels, rasterise, rect, Sheet, stroke } from "./kit.ts";
import { Grid, P } from "./pixel.ts";

export const LOGO_SIZES = { classic: { menu: 16, large: 48 }, luna: { menu: 24, large: 64 }, aqua: { menu: 20, large: 64 } } as const;
const COLOURS = { ...P, a: "#ffd040", A: "#ffe890", q: "#c08000", u: "#302048", U: "#584078", k: "#ff80b0", z: "#40d0e0" };
const SMALL = `
..aaaaaaaaaaaa..
.aAAAAAAAAAAAaq.
aAAuuuuuuuuuuaqK
aAuuuuuuuuuuuuqK
aAuukkuuuuuuuuqK
aAukkkkuzzzzuuqK
aAukkkkuuuuuuuqK
aAuukkuukkkuuuqK
aAuuuuuuuuuuuuqK
aaauuuuuuuuuuaqK
.qaaaaaaaaaaaqqK
..qqqqqqqqqqqqK.
...KKKKKKKKKKK..`;
function classic(large: boolean): Grid {
  if (!large) return new Grid(16).art(0, 2, SMALL, COLOURS);
  const g = new Grid(48), y = "#ffd040"; const shell = (x: number, y0: number, w: number, h: number, c: string) => g.fill(x + 4, y0, w - 8, h, c).fill(x + 2, y0 + 1, w - 4, h - 2, c).fill(x + 1, y0 + 2, w - 2, h - 4, c).fill(x, y0 + 4, w, h - 8, c);
  shell(3, 9, 45, 33, "#000000"); shell(1, 7, 46, 33, "#c08000"); shell(1, 7, 45, 32, "#ffe890"); shell(2, 8, 44, 31, y); shell(5, 11, 38, 25, "#c08000"); shell(6, 12, 37, 24, "#302048"); g.weave(8, 13, 33, 4, "#584078", "#302048");
  g.oval(11, 18, 12, 12, "#ff80b0").fill(13, 20, 3, 2, "#ffc0d8").fill(27, 19, 12, 3, "#40d0e0").fill(27, 26, 8, 3, "#ff80b0"); return g;
}
function smooth(s: Sheet, theme: "luna" | "aqua", size: number): string {
  // In a square of 32, as the brand's own drawing has it.
  const luna = theme === "luna", shell = rect(0.9, 4.6, 30.2, 22.4, 7), face = rect(4.1, 7.8, 23.8, 16, 4), tiny = size < 32, w = luna ? 0.9 : 0.7;
  const key = (d: string, c: string) => path(d, `fill="${luna ? s.slant(lighter(c, 0.45), c, darker(c, 0.15)) : s.down(lighter(c, 0.55), c, lighter(c, 0.2))}"`), keys = key(oval(10.4, 15.8, tiny ? 3.7 : 3.3), "#f27aa8") + key(rect(16.2, 11.8, 9.4, tiny ? 3 : 2.5, 1.3), "#6fd4e2") + key(rect(16.2, 17, 6.2, tiny ? 3 : 2.5, 1.3), "#f27aa8");
  if (!luna) return path(shell, `fill="${s.down([0, "#fff3b8"], [0.46, "#f7c93c"], [0.5, "#eeb21e"], [1, "#ffe48a"])}"`) + path(face, `fill="${s.down("#160f28", "#3a2c5c")}"`) + path(face, stroke("#7a5208", w)) + keys + `<g ${s.clip(shell)}>${path(rect(3, 5.4, 26, 8.4, 4.2), `fill="${s.down("#ffffffd0", "#ffffff18")}"`)}</g>` + path(shell, stroke("#8a6010", w));
  return path(shell, `fill="${s.slant("#fff2b4", "#fbd03e", "#e09a12")}"`) + `<g ${s.clip(shell)}>${path(shell, `fill="none" stroke="${s.slant("#ffffffe0", "#ffffff40", "#ffffff00")}" stroke-width="3"`)}</g>` + path(shell, stroke("#7c4c08", w)) + path(face, `fill="${s.slant("#4a3a70", "#1b1330")}"`) + path(face, stroke(alpha("#5a3a08", 0.9), w)) + keys;
}
export async function drawLogo(theme: ThemeId, which: "menu" | "large"): Promise<Pixels> {
  const size = LOGO_SIZES[theme][which]; if (theme === "classic") return classic(which === "large").pixels(which === "large" ? 64 : 16);
  const s = new Sheet(), canvas = size > 32 ? 64 : 32, k = size / 32, shadow = theme === "luna" ? { x: 0.9 * k, y: 1.1 * k, blur: 0.8 * k, opacity: 0.45 } : { x: 0, y: 1 * k, blur: 0.8 * k, opacity: 0.4 };
  return rasterise(s.svg(size, canvas, s.shadow(`<g transform="scale(${k}) translate(1 .7) scale(.93)">${smooth(s, theme, size)}</g>`, shadow)), canvas * 2);
}
