import { LUNA_THEME, withFaces } from "@pocketjs/framework/ui";
import { COMPACT, LARGE_BOLD } from "./fonts.ts";
import type { Look } from "./look.ts";

export const LUNA: Look = {
  id: "luna", label: "Windows XP", ui: withFaces(LUNA_THEME, COMPACT),
  frame: { l: 4, t: 29, r: 4, b: 4 }, top: 0, bottom: 30, shell: "taskbar",
  font: { caption: LARGE_BOLD, menu: COMPACT.body, icon: COMPACT.body },
  code: {
    ground: "#ffffff", text: "#000000", muted: "#6b685c", line: "#d6d2bf", accent: "#316ac5", onAccent: "#ffffff",
    selection: "#c1d2ee", currentLine: "#f5f8fe", caret: "#000000", gutter: "#f4f2e8", gutterText: "#8f8c7c",
    error: "#c8281c", warning: "#a35f00", good: "#2a7a22",
    syntax: { keyword: "#0000ff", string: "#a31515", number: "#a0402a", comment: "#008000", tag: "#800000", attribute: "#d01010", type: "#1f7f9c", call: "#1c3f94", punctuation: "#4a4a4a" },
  },
  menu: { row: 20, gutter: 24 }, ground: "#ece9d8",
  bar: 32,
  tool: (s) => (s.disabled ? { ink: { text: "#a09d8c" } } : s.pressed ? { gradient: ["#d8d6c8", "#e6e4d8"], border: "#9b988a", radius: 3 } : s.on ? { fill: "#ffffff", border: "#a7b6d6", radius: 3 } : s.hovered ? { gradient: ["#ffffff", "#f0eee3"], border: "#cecbba", radius: 3 } : { radius: 3 }),
  tab: (s) => (s.on
    ? { fill: "#fcfcfe", border: "#919b9c", radius: 3, under: [{ t: 0, l: 0, r: 0, h: 3, radius: 1, fill: "#e68b2c" }, { t: 1, l: 1, r: 1, h: 2, fill: "#ffc73c" }] }
    : { gradient: ["#ffffff", "#ebe8d9"], border: "#919b9c", radius: 3, ...(s.hovered ? { under: [{ t: 0, l: 0, r: 0, h: 3, radius: 1, fill: "#e68b2c" }, { t: 1, l: 1, r: 1, h: 2, fill: "#ffc73c" }] } : {}) }),
  tabs: { height: 22, strip: { fill: "#ece9d8" }, line: "#919b9c" },
};
