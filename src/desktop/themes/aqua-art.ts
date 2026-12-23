// What Mac OS X painted from bitmaps, as shaders: pinstripes, the lights of a title bar, soft shadows, the Dock's glass.
import type { SkinArt } from "../kit/Skin.tsx";
import { box, boxDistance, CLEAR, disc, faded, line, mix, over, polygon, rgb, shadowOf, type Rgba, type Shader } from "../kit/pixels.ts";

export const TITLE_H = 22, LIGHT = 14;
const WHITE = rgb("#ffffff"), BLACK = rgb("#000000");
/** Two light lines, two darker ones. */
const stripe = (y: number, light: Rgba, dark: Rgba): Rgba => (Math.floor(y) % 4 < 2 ? light : dark);

/** Shadow, hairline and title bar. The shadow reaches `REACH` outside the window. */
export const REACH = { on: [28, 16, 28, 38], off: [18, 10, 18, 24] } as const;
export function windowSkin(active: boolean): SkinArt {
  const [l, t, r, b] = REACH[active ? "on" : "off"], w = 160, h = 160, W = w + l + r, H = h + t + b, blur = active ? 19 : 12, drop = active ? 12 : 7, dark = active ? 0.42 : 0.26;
  return {
    key: `aqua-window-${active}`, w: W, h: H, cut: [l + 26, t + TITLE_H, r + 26, b + 26], hollow: true,
    paint(px, py) {
      const x = px - l, y = py - t, shape: readonly [number, number, number, number] = [7, 7, 0, 0], away = boxDistance(x, y, w, h, shape);
      const shade: Rgba = [0, 0, 0, shadowOf(x, y - drop, w, h, blur) * dark], rim: Rgba = [0, 0, 0, away > 0 && away < 0.75 ? 0.32 : 0];
      const under = over(rim, shade);
      if (y >= TITLE_H) return away < 0 ? CLEAR : under;
      const top = active ? mix(rgb("#ffffff"), rgb("#d8d8d8"), (y / TITLE_H) ** 1.2) : mix(rgb("#fbfbfb"), rgb("#ececec"), y / TITLE_H);
      let c = Math.floor(y) % 4 < 2 ? top : mix(top, rgb("#b4b4b4"), active ? 0.2 : 0.1);
      if (y < 1) c = WHITE; else if (y >= TITLE_H - 1) c = rgb(active ? "#9a9a9a" : "#c4c4c4");
      return over(faded(c, box(x, y, w, h, shape)), under);
    },
  };
}

export type Light = "close" | "minimize" | "zoom" | "gray";
const GEL: Record<Light, readonly [string, string, string]> = { close: ["#7d0f0a", "#e8382c", "#ffb1a6"], minimize: ["#7c4a02", "#f0a21c", "#fff0a0"], zoom: ["#175c0a", "#46b32b", "#d2ffb0"], gray: ["#6f6f6f", "#b9b9b9", "#ffffff"] };
/** A drop of coloured glass: dark at the rim, bright at the foot where light leaves it, a highlight on the crown. */
export const light = (kind: Light, mark: Light | null, pressed: boolean): { key: string; shader: Shader } => ({
  key: `aqua-light-${kind}-${mark}-${pressed}`,
  shader(x, y) {
    const c = LIGHT / 2, r = 5.9, d = Math.hypot(x - c, y - c), [rim, body, glow] = GEL[kind].map(rgb) as [Rgba, Rgba, Rgba];
    const ground: Rgba = [255, 255, 255, 0.75 * disc(x, y, c, c + 0.9, r + 0.4)], cover = disc(x, y, c, c, r + 0.2); if (!cover) return ground;
    const down = (y - (c - r)) / (2 * r);
    let col = mix(mix(body, rim, 0.28 * (1 - down)), glow, Math.max(0, down - 0.42) ** 1.15 * 1.5 * (1 - (d / r) ** 4 * 0.45));
    col = mix(col, rim, Math.min(1, Math.max(0, (d - r + 1.35) / 1.5)) * 0.85);
    const crown = 1 - Math.hypot((x - c) / (r * 0.66), (y - (c - r * 0.52)) / (r * 0.36)); if (crown > 0) col = mix(col, WHITE, Math.min(0.92, crown * 2.4) * (1 - down * 0.7));
    if (mark) {
      const s = 2.5, k = mark === "close" ? Math.max(line(x, y, c - s, c - s, c + s, c + s, 1.35), line(x, y, c + s, c - s, c - s, c + s, 1.35)) : mark === "minimize" ? line(x, y, c - s - 0.6, c, c + s + 0.6, c, 1.5) : Math.max(line(x, y, c - s - 0.6, c, c + s + 0.6, c, 1.5), line(x, y, c, c - s - 0.6, c, c + s + 0.6, 1.5));
      col = mix(col, mix(rim, BLACK, 0.45), k * 0.88);
    }
    if (pressed) col = mix(col, BLACK, 0.28);
    return over(faded(col, cover), ground);
  },
});

/** Three lines at a window's bottom right corner. */
export const growBox: Shader = (x, y) => {
  let c: Rgba = CLEAR;
  for (const d of [3, 7, 11]) { const dark = line(x, y, 14, d, d, 14, 0.9), pale = line(x, y, 14, d + 1, d + 1, 14, 0.9); c = over([110, 110, 110, dark * 0.75], over([255, 255, 255, pale], c)); }
  return c;
};

export const MENU_BAR: SkinArt = {
  key: "aqua-menu-bar", w: 60, h: 26, cut: [16, 26, 16, 0],
  paint(_x, y) {
    // The screen has round corners at the top, and the bar a soft shadow below.
    if (y >= 22) return [0, 0, 0, 0.26 * (1 - (y - 22) / 4) ** 2];
    const c = y >= 21 ? rgb("#a8a8a8") : mix(stripe(y, rgb("#ffffff"), rgb("#f0f0f0")), rgb("#e4e4e4"), (y / 22) ** 3 * 0.5);
    return over([c[0], c[1], c[2], 0.97], [0, 0, 0, 0.4]);
  },
};
export const screenCorner: Shader = (x, y) => [0, 0, 0, 1 - box(x, y, 40, 40, [6, 0, 0, 0])];

/** A sheet of glass at the foot of the screen. */
export const DOCK: SkinArt = {
  key: "aqua-dock", w: 60, h: 66, cut: [4, 62, 4, 4],
  paint(x, y) {
    if (y < 1 || x < 1 || x >= 59) return [255, 255, 255, 0.62];
    return over([255, 255, 255, Math.floor(y) % 4 < 2 ? 0.36 : 0.24], [40, 60, 100, 0.12]);
  },
};
export const runningMark: Shader = (x, y) => [20, 24, 34, polygon(x, y, [4, 0.6, 8, 5, 0, 5]) * 0.92];

/** A panel with round corners and a shadow: menus, tooltips over the Dock, the drop-down of a pop-up button. */
export const MENU_REACH = [14, 8, 14, 20] as const;
export const MENU: SkinArt = {
  key: "aqua-menu", w: 100 + 28, h: 100 + 28, cut: [14 + 8, 8 + 8, 14 + 8, 20 + 8],
  paint(px, py) {
    const [l, t] = MENU_REACH, x = px - l, y = py - t, r = 5, cover = box(x, y, 100, 100, r), away = boxDistance(x, y, 100, 100, r);
    const under = over([0, 0, 0, away > 0 && away < 0.7 ? 0.2 : 0], [0, 0, 0, shadowOf(x, y - 6, 100, 100, 11) * 0.36]);
    return over([250, 250, 250, 0.965 * cover], under);
  },
};
