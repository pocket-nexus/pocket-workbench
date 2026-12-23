// The rounds, drawn as text. "x" breaks at the first hit, "X" needs two, and a ball waits inside "o".
export const ROUNDS = [
  ["xxxxxxxx",
   "xxoxxoxx",
   "xxxxxxxx",
   "xxxxxxxx",
   ".xxxxxx."],
  ["...xx...",
   "..xXXx..",
   ".xXooXx.",
   "xxXXXXxx",
   ".xxxxxx.",
   "..xxxx.."],
  ["x.x.x.x.",
   ".X.X.X.X",
   "o.x.x.o.",
   ".x.x.x.x",
   "X.X.X.X.",
   ".x.x.x.x"],
  ["XXXXXXXX",
   "xx....xx",
   "xo.xx.ox",
   "xx.xx.xx",
   "xx....xx",
   "xxxxxxxx"],
];

/** Colours from the top row to the bottom row, one set a round. */
export const PALETTES = [
  ["#ffd166", "#ffae57", "#ff8560", "#f7617b", "#d2559f", "#8f5ad8"],
  ["#c8f560", "#7fe07a", "#3ccf9a", "#22b8b8", "#2e93d9", "#4a6be8"],
  ["#ffe3ec", "#ffb3cd", "#ff7fae", "#e95aa6", "#b54fc0", "#7650d8"],
];
