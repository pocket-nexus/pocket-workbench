import { AQUA_THEME, REST, withFaces, type Theme } from "@pocketjs/framework/ui";
import { LARGE, ROOMY } from "./fonts.ts";
import type { Look } from "./look.ts";

const FACED = withFaces(AQUA_THEME, ROOMY);
/** The bars lie on the window's stripes: only their edge is drawn. */
const STRIPED: Theme = {
  ...FACED,
  paint: (part, state) => (part === "bar" ? { under: [{ b: 0, h: 1, fill: "#a0a0a0" }] } : part === "status" ? { under: [{ t: 0, h: 1, fill: "#a0a0a0" }], ink: { text: "#333333" } } : FACED.paint(part, state)),
};

export const AQUA: Look = {
  id: "aqua", label: "Mac OS X", ui: STRIPED,
  frame: { l: 0, t: 22, r: 0, b: 0 }, top: 22, bottom: 0, shell: "dock",
  font: { caption: LARGE, menu: LARGE, icon: ROOMY.body },
  code: {
    ground: "#ffffff", text: "#000000", muted: "#6e6e6e", line: "#d4d4d4", accent: "#3875d7", onAccent: "#ffffff",
    selection: "#b5d5ff", currentLine: "#f3f7fd", caret: "#000000", gutter: "#f0f0f0", gutterText: "#8a8a8a",
    error: "#c8281c", warning: "#b06e00", good: "#2a8a2a",
    syntax: { keyword: "#a90d91", string: "#c41a16", number: "#1c00cf", comment: "#007400", tag: "#643820", attribute: "#836c28", type: "#5c2699", call: "#26474b", punctuation: "#303030" },
  },
  menu: { row: 21, gutter: 22 }, ground: "#ececec",
  bar: 34,
  tool: (s) => AQUA_THEME.paint("bar.button", { ...REST, pressed: s.pressed, selected: s.on, disabled: s.disabled }),
  tab: (s) => (s.on ? { gradient: ["#fbfbfb", "#ececec"], border: "#8c8c8c", radius: 4 } : { gradient: s.pressed ? ["#a9a9a9", "#b9b9b9"] : s.hovered ? ["#dedede", "#cacaca"] : ["#d2d2d2", "#bcbcbc"], border: "#929292", radius: 4, ink: { text: "#3a3a3a" } }),
  tabs: { height: 22, strip: { gradient: ["#b4b4b4", "#c8c8c8"] }, line: "#8c8c8c" },
};
