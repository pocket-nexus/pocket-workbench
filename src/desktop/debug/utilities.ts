// What a class says, in words: "left-[20]" is "left 20 px". Utilities as in PocketJS's styling guide; one step is 4 px.
const LENGTHS: Record<string, string> = {
  w: "width", h: "height", "min-w": "least width", "min-h": "least height", "max-w": "most width", "max-h": "most height", left: "left", right: "right", top: "top", bottom: "bottom", inset: "every side", basis: "basis", gap: "gap", leading: "line height",
  p: "padding", px: "padding left, right", py: "padding top, bottom", pt: "padding top", pr: "padding right", pb: "padding bottom", pl: "padding left", m: "margin", mx: "margin left, right", my: "margin top, bottom", mt: "margin top", mr: "margin right", mb: "margin bottom", ml: "margin left",
  "translate-x": "moved right", "translate-y": "moved down", "translate-z": "moved closer", border: "border", "arc-width": "arc width", perspective: "perspective", "bevel-w": "bevel width",
};
const DEGREES: Record<string, string> = { rotate: "turned", "rotate-x": "turned about x", "rotate-y": "turned about y", "skew-x": "slanted", "arc-start": "arc from", "arc-sweep": "arc over" };
const SHARES: Record<string, string> = { opacity: "opacity", scale: "size", "scale-x": "width", "scale-y": "height" }, COLORS: Record<string, string> = { bg: "background", text: "text", border: "border", from: "gradient from", via: "gradient over", to: "gradient to" };
const SIZES: Record<string, number> = { "2xs": 10, xs: 12, sm: 14, base: 16, lg: 18, xl: 20, "2xl": 24, "4xl": 36, "5xl": 54 }, CORNERS: Record<string, number> = { "": 4, sm: 2, md: 6, lg: 8, xl: 12 };
// One text and not an object: the compiler takes a string that is a class for one this app uses.
const WORDS = new Map(`
absolute: placed by its sides
relative: in the flow
flex: flexbox
flex-row: children side by side
flex-col: children in a column
flex-wrap: children wrap
flex-1: takes the free room
grow: takes the free room
grow-0: does not grow
shrink-0: does not shrink
hidden: not shown
overflow-hidden: cuts off its children
justify-start: along: at the start
justify-center: along: middle
justify-end: along: at the end
justify-between: along: room between
justify-around: along: room around
items-start: across: at the start
items-center: across: middle
items-end: across: at the end
items-stretch: across: stretched
w-full: width of the parent
h-full: height of the parent
font-bold: bold
font-normal: regular
font-mono: fixed width
text-left: text at the left
text-center: text in the middle
text-right: text at the right
text-wrap: text wraps
text-nowrap: text stays on its line
tracking-wide: wider letters
contain-strict: lays out on its own
layout-baked: laid out at build time
shadow: small shadow
shadow-md: shadow
shadow-lg: large shadow
rounded-full: round
bg-gradient-to-t: gradient upwards
bg-gradient-to-b: gradient downwards
bg-gradient-to-l: gradient to the left
bg-gradient-to-r: gradient to the right
`.trim().split("\n").map((line) => { const at = line.indexOf(": "); return [line.slice(0, at), line.slice(at + 2)] as const; }));
const STATES: Record<string, string> = { active: "pressed: ", focus: "focused: ", hover: "under the pointer: " };
const short = (n: number) => String(Math.round(n * 100) / 100);

export interface Meaning { text: string; /** a colour to show */ hex?: string }
export function explain(utility: string): Meaning {
  const state = /^(active|focus|hover):/.exec(utility); if (state) { const inner = explain(utility.slice(state[0].length)); return { ...inner, text: inner.text && STATES[state[1]!] + inner.text }; }
  const word = WORDS.get(utility); if (word) return { text: word };
  const m = /^([a-z-]+?)-(\[[^\]]+\]|[\w.]+(?:-\d+)?)$/.exec(utility) ?? /^(rounded|border)()$/.exec(utility), name = m?.[1] ?? "", raw = m?.[2] ?? "", inner = raw.replace(/^\[|\]$/g, ""), free = raw !== inner, number = parseFloat(inner);
  if (free && inner.startsWith("#") && name in COLORS) return { text: `${COLORS[name]} ${inner}`, hex: inner };
  if (name === "rounded") { const r = free ? number : CORNERS[raw]; return { text: r === undefined ? "" : `corners ${r} px` }; }
  if (utility === "border") return { text: "border 1 px" };
  if (name === "text" && (raw in SIZES || (free && !Number.isNaN(number)))) return { text: `text ${free ? number : SIZES[raw]} px` };
  if (name === "border" && /^\d+$/.test(raw)) return { text: `border ${raw} px` };
  if (name in LENGTHS && !Number.isNaN(number) && (free || /^[\d.]+$/.test(raw))) return { text: `${LENGTHS[name]} ${short(free ? number : number * 4)} px` };
  if (name in DEGREES && !Number.isNaN(number)) return { text: `${DEGREES[name]} ${short(number)}°` };
  if (name in SHARES && !Number.isNaN(number)) return { text: `${SHARES[name]} ${short(number)}%` };
  if (name === "z") return { text: `layer ${raw}` };
  if (name === "duration" || name === "delay") return { text: `${name === "delay" ? "after" : "over"} ${raw} ms` };
  if (name in COLORS && /^[a-z]+(-\d+)?$/.test(raw)) return { text: `${COLORS[name]} ${raw.replace("-", " ")}` };
  if (name === "font") return { text: `face ${raw}` }; if (name === "ease") return { text: `eases ${raw}` };
  if (/^(transition|animate)/.test(utility)) return { text: utility.startsWith("t") ? "changes are animated" : "animated" };
  return { text: "" };
}
