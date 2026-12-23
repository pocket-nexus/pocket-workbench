// What Windows XP painted from bitmaps, as shaders: the caption, its buttons, the taskbar, the Start button.
import type { SkinArt } from "../kit/Skin.tsx";
import { box, boxDistance, faded, line, mix, over, ramp, rgb, CLEAR, type Rgba, type Shader } from "../kit/pixels.ts";

export const CAPTION_H = 29, BUTTON = 21;
const WHITE = rgb("#ffffff"), BLACK = rgb("#000000");

const captionOn = ramp([0, "#0058ee"], [0.04, "#3593ff"], [0.06, "#288eff"], [0.08, "#127dff"], [0.1, "#036ffc"], [0.14, "#0262ee"], [0.2, "#0057e5"], [0.24, "#0054e3"], [0.56, "#0055eb"], [0.66, "#005bf5"], [0.76, "#026afe"], [0.86, "#0062ef"], [0.92, "#0052d6"], [0.94, "#0040ab"], [1, "#003092"]);
const captionOff = ramp([0, "#7697e7"], [0.03, "#7e9ee3"], [0.06, "#94afe8"], [0.08, "#97b4e9"], [0.14, "#82a5e4"], [0.17, "#7c9fe2"], [0.25, "#7996de"], [0.56, "#7b99e1"], [0.81, "#82a9e9"], [0.89, "#80a5e7"], [0.94, "#7b96e1"], [0.97, "#7a93df"], [1, "#abbae3"]);
const SIDES = { on: { near: ["#0831d9", "#166aee", "#0855dd", "#0855dd"], far: ["#00138c", "#001ea0", "#003bda", "#0855dd"] }, off: { near: ["#758bda", "#7d9ae4", "#7b99e1", "#7b99e1"], far: ["#6375c4", "#6e86d2", "#7b99e1", "#7b99e1"] } } as const;

/** The whole frame: caption with round top corners, and four pixels of blue around the content. */
export function windowSkin(active: boolean): SkinArt {
  const w = 120, h = 120, bar = active ? captionOn : captionOff, ends = SIDES[active ? "on" : "off"], near = ends.near.map(rgb), far = ends.far.map(rgb);
  return {
    key: `luna-window-${active}`, w, h, cut: [32, CAPTION_H, 32, 4], hollow: true,
    paint(x, y) {
      const cover = box(x, y, w, h, [8, 8, 0, 0]); if (!cover) return CLEAR;
      const left = Math.floor(x), right = Math.floor(w - x), bottom = Math.floor(h - y);
      if (y >= CAPTION_H) return bottom < 4 && bottom <= left && bottom <= right ? far[bottom]! : left < 4 ? near[left]! : right < 4 ? far[right]! : CLEAR;
      // The sides begin in the caption, under its light upper edge.
      const edge = Math.floor(Math.max(0, -boxDistance(x, y, w, h, [8, 8, 0, 0]))), side = edge < 3 && (left < 8 || right < 8) ? 0.75 * Math.min(1, y / 8) : 0, c = mix(bar(y / CAPTION_H), (left < 8 ? near : far)[Math.min(3, edge)]!, side);
      return faded(c, cover);
    },
  };
}

export type CaptionButton = "minimize" | "maximize" | "restore" | "close";
type ButtonState = "rest" | "hover" | "pressed" | "off";
const BLUE = ramp([0, "#0054e9"], [0.5, "#2263d5"], [0.68, "#4479e4"], [0.88, "#a3bbec"], [1, "#ffffff"]), RED = ramp([0, "#cc4600"], [0.5, "#dc6527"], [0.68, "#cd7546"], [0.88, "#ffccb2"], [1, "#ffffff"]);
const BLUE_OFF = ramp([0, "#5a80dc"], [0.6, "#6f91e2"], [0.88, "#a9bdf0"], [1, "#dfe7fb"]), RED_OFF = ramp([0, "#b9705c"], [0.6, "#c58673"], [0.88, "#dcb3a6"], [1, "#f3e2dc"]);
function mark(kind: CaptionButton, x: number, y: number): number {
  const ring = (l: number, t: number, w: number, h: number) => { const out = box(x - l, y - t, w, h, 0); return out * (1 - box(x - l - 1, y - t - 3, w - 2, h - 4, 0)); };
  if (kind === "minimize") return box(x - 5, y - 13, 7, 3, 0);
  if (kind === "maximize") return ring(5, 5, 11, 11);
  if (kind === "restore") return Math.max(ring(5, 8, 8, 8), ring(8, 5, 8, 8) * (1 - box(x - 4.5, y - 7.5, 9, 9, 0)));
  return Math.max(line(x, y, 6.4, 6.4, 14.6, 14.6, 2.3), line(x, y, 14.6, 6.4, 6.4, 14.6, 2.3));
}
export const captionButton = (kind: CaptionButton, state: ButtonState): { key: string; shader: Shader } => ({
  key: `luna-button-${kind}-${state}`,
  shader(x, y) {
    const cover = box(x, y, BUTTON, BUTTON, 3.5); if (!cover) return CLEAR;
    const far = Math.hypot(0.9 * BUTTON, 0.9 * BUTTON), t = Math.hypot(x - 0.9 * BUTTON, y - 0.9 * BUTTON) / far, red = kind === "close";
    let body = state === "off" ? (red ? RED_OFF : BLUE_OFF)(t) : (red ? RED : BLUE)(state === "pressed" ? Math.min(0.62, 1 - t * 0.9) : t);
    if (state === "pressed") body = mix(body, BLACK, 0.22); else if (state === "hover") body = mix(body, WHITE, 0.2);
    const inner = box(x - 1, y - 1, BUTTON - 2, BUTTON - 2, 2.5); let c = mix(state === "off" ? rgb("#c9d5f6") : WHITE, body, inner);
    const shade = mark(kind, x - 0.8, y - 0.9) * 0.25; if (shade) c = over([0, 0, 0, shade], c);
    const k = mark(kind, x, y); if (k) c = over([255, 255, 255, k * (state === "off" ? 0.85 : 1)], c);
    return faded(c, cover);
  },
});

const bar = ramp([0, "#1f2f86"], [0.03, "#3165c4"], [0.06, "#3682e5"], [0.1, "#4490e6"], [0.12, "#3883e5"], [0.15, "#2b71e0"], [0.18, "#2663da"], [0.2, "#235bd6"], [0.23, "#2258d5"], [0.38, "#2157d6"], [0.54, "#245ddb"], [0.86, "#2562df"], [0.89, "#245fdc"], [0.92, "#2158d4"], [0.95, "#1d4ec0"], [0.98, "#1941a5"], [1, "#1941a5"]);
export const TASKBAR: SkinArt = { key: "luna-taskbar", w: 40, h: 30, cut: [0, 30, 0, 0], paint: (_x, y) => bar(y / 30) };

const tray = ramp([0, "#0c59b9"], [0.03, "#139ee9"], [0.1, "#18b5f2"], [0.14, "#139beb"], [0.19, "#1290e8"], [0.63, "#0d8dea"], [0.81, "#0d9ff1"], [0.88, "#0f9eed"], [0.91, "#119be9"], [0.94, "#1392e2"], [0.97, "#137ed7"], [1, "#095bc9"]);
export const TRAY: SkinArt = { key: "luna-tray", w: 40, h: 30, cut: [8, 30, 0, 0], paint: (x, y) => (x < 1 ? mix(tray(y / 30), rgb("#0a3a94"), 0.75) : x < 2 ? mix(tray(y / 30), rgb("#7fdcff"), 0.45) : tray(y / 30)) };

const green = ramp([0, "#1f5a24"], [0.03, "#4ea351"], [0.07, "#86cd85"], [0.12, "#6fbf6c"], [0.2, "#4aa748"], [0.34, "#3b9739"], [0.6, "#379736"], [0.8, "#3fa53e"], [0.9, "#348f34"], [0.96, "#27772a"], [1, "#1a5a1f"]);
export const START_W = 97;
export const startSkin = (state: "rest" | "hover" | "pressed"): SkinArt => ({
  key: `luna-start-${state}`, w: START_W, h: 30, cut: [32, 30, 32, 0],
  paint(x, y) {
    const r: readonly [number, number, number, number] = [0, 13, 13, 0], cover = box(x, y, START_W - 2, 30, r), away = -boxDistance(x, y, START_W - 2, 30, r);
    // The shadow it throws on the bar.
    const under: Rgba = [8, 26, 96, x > START_W - 16 ? Math.max(0, 0.55 * (1 - Math.max(0, -away) / 2.6)) * (away < 0.5 ? 1 : 0) : 0];
    let c = green(y / 30);
    const round = Math.min(1, Math.max(0, (x - START_W + 26) / 14)); if (round && away < 7) c = mix(c, rgb("#12591a"), 0.62 * round * (1 - away / 7) ** 1.6);
    if (x < 3) c = mix(c, WHITE, 0.16 * (1 - x / 3));
    if (state === "hover") c = mix(c, WHITE, 0.13); else if (state === "pressed") c = mix(c, rgb("#0a3a10"), 0.36);
    return over(faded(c, cover), under);
  },
});

/** A window's button in the taskbar. */
export const taskSkin = (state: "rest" | "hover" | "active" | "flash"): SkinArt => ({
  key: `luna-task-${state}`, w: 60, h: 23, cut: [6, 23, 6, 0],
  paint(x, y) {
    const cover = box(x, y, 60, 23, 3), away = -boxDistance(x, y, 60, 23, 3); if (!cover) return CLEAR;
    if (state === "active") { let c = mix(rgb("#1a49a6"), rgb("#2359c4"), Math.min(1, y / 20)); if (away < 2.4) c = mix(c, rgb("#0d2f7c"), (y < 6 || x < 4 ? 0.8 : 0.25) * (1 - away / 2.4)); return faded(c, cover); }
    let c = ramp([0, "#5c9bff"], [0.12, "#5795fc"], [0.24, "#3f84f4"], [0.7, "#3a7ef1"], [0.92, "#3576e6"], [1, "#2a66cf"])(y / 23);
    if (away < 1.2) c = mix(c, y < 11 && x < 58 ? WHITE : rgb("#163f9b"), y < 11 && x < 58 ? 0.22 : 0.45);
    if (state === "hover") c = mix(c, WHITE, 0.17);
    return faded(c, cover);
  },
});

const head = ramp([0, "#1868ce"], [0.12, "#0e60cb"], [0.32, "#1164cf"], [0.6, "#2476dc"], [0.79, "#3786e5"], [1, "#4791eb"]), foot = ramp([0, "#4282d6"], [0.05, "#418ae3"], [0.3, "#3482e3"], [0.6, "#196edb"], [1, "#0f61cb"]);
export const HEAD_H = 54, FOOT_H = 36;
/** The Start menu around its two columns: a round-topped blue head, two blue pixels at the sides, a blue foot. */
export const START_MENU: SkinArt = {
  key: "luna-start-menu", w: 100, h: 160, cut: [8, HEAD_H, 8, FOOT_H], hollow: true,
  paint(x, y) {
    const cover = box(x, y, 100, 160, [7, 7, 0, 0]), away = -boxDistance(x, y, 100, 160, [7, 7, 0, 0]);
    let c = y < HEAD_H ? head(y / HEAD_H) : y >= 160 - FOOT_H ? foot((y - 160 + FOOT_H) / FOOT_H) : x < 2 || x >= 98 ? rgb("#2f75da") : CLEAR;
    if (y < HEAD_H && y > 1 && y < 3 && away > 0.9) c = mix(c, WHITE, 0.45 * (1 - (y - 1) / 2));
    if (y >= HEAD_H - 2 && y < HEAD_H) c = mix(rgb("#e08a26"), rgb("#ffb54e"), 1 - (y - HEAD_H + 2) / 2);
    if (away < 1 && c[3]) c = mix(c, rgb("#0a3fa0"), 0.7);
    return faded(c, cover);
  },
};
