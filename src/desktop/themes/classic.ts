import { CLASSIC_THEME, withFaces } from "@pocketjs/framework/ui";
import { PIXEL } from "./fonts.ts";
import type { Look } from "./look.ts";

export const CLASSIC: Look = {
  id: "classic", label: "Windows 98", ui: withFaces(CLASSIC_THEME, PIXEL),
  frame: { l: 4, t: 23, r: 4, b: 4 }, top: 0, bottom: 28, shell: "taskbar",
  font: { caption: PIXEL.strong, menu: PIXEL.body, icon: PIXEL.body },
  code: {
    ground: "#ffffff", text: "#000000", muted: "#606060", line: "#c0c0c0", accent: "#000080", onAccent: "#ffffff",
    selection: "#a6caf0", currentLine: "#f4f4f0", caret: "#000000", gutter: "#c0c0c0", gutterText: "#505050",
    error: "#c00000", warning: "#8a6400", good: "#006400",
    syntax: { keyword: "#0000ff", string: "#a31515", number: "#800080", comment: "#008000", tag: "#800000", attribute: "#c00000", type: "#007878", call: "#000080", punctuation: "#404040" },
  },
  menu: { row: 20, gutter: 22 }, ground: "#c0c0c0",
  bar: 28,
  // Flat until the pointer is on it.
  tool: (s) => ({ bevel: s.disabled ? undefined : s.pressed || s.on ? { outerLight: "#808080", outerDark: "#ffffff" } : s.hovered ? { outerLight: "#ffffff", outerDark: "#808080" } : undefined, fill: s.on && !s.pressed ? "#dcdcdc" : undefined, nudge: s.pressed ? [1, 1] : undefined, ink: s.disabled ? { text: "#808080" } : undefined }),
  tab: (s) => ({ fill: "#c0c0c0", bevel: { outerLight: "#ffffff", outerDark: "#000000", innerLight: "#dfdfdf", innerDark: "#808080" }, text: s.on ? "strong" : "body" }),
  tabs: { height: 21, strip: { fill: "#c0c0c0" }, line: "#ffffff" },
};
