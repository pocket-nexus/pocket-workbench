// The pictures are text: change a letter and the pet changes. One letter is one pixel of the pet, 4 x 4 on the screen.
export const COLORS: Record<string, string> = {
  "#": "#4a2545", // outline
  o: "#ffd23f", // body
  s: "#f5a623", // shade
  b: "#fff1b8", // belly
  c: "#ff8a7a", // cheeks and petals
  y: "#fff1b8", // middle of the flower
  g: "#1f9d61", // leaves
  w: "#ffffff",
  h: "#ff4f79", // heart
};

/** Head and hips overlap in the full-width rows, so the pet squashes and stretches by moving its head. */
export const HEAD = [
  "...##........##...",
  "..#oo#......#oo#..",
  "..#ooo######ooo#..",
  "..#oooooooooooo#..",
  ".#oooooooooooooo#.",
  ".#oooooooooooooo#.",
  "#oooooooooooooooo#",
  "#oooooooooooooooo#",
  "#oooooooooooooooo#",
  "#oooooooooooooooo#",
];
export const HIPS = [
  "#oooooooooooooooo#",
  "#oooooooooooooooo#",
  "#ooooobbbbbbooooo#",
  "#oooobbbbbbbbooos#",
  ".#ooobbbbbbbboos#.",
  ".#sooobbbbbbooss#.",
  "..##sss####sss##..",
  "....###....###....",
];

export const EYES = {
  open: ["##....##", "#w....#w", "##....##"],
  shut: ["........", "##....##", "........"],
  happy: [".#....#.", "#.#..#.#", "........"],
};
export const MOUTHS = {
  smile: ["cc.#..#.cc", "cc..##..cc"],
  open: ["cc.####.cc", "cc..hh..cc"],
  sleep: ["cc......cc", "cc..##..cc"],
};

/** What grows on its head, from the first sprout to the flower. */
export const PLANTS = [
  [".........", "...gg....", "....g...."],
  [".gg...gg.", "..gg.gg..", "....g....", "....g...."],
  ["....c....", "...ccc...", "...ccc...", ".gg.g.gg.", "..ggggg..", "....g...."],
  ["..cc.cc..", ".ccccccc.", ".ccyyycc.", "..cyyyc..", ".ccyyycc.", ".ccccccc.", ".gccgccg.", "..ggggg..", "....g...."],
];

export const HEART = [".h.h.", "hhhhh", ".hhh.", "..h.."];
export const CLOUD = [
  ".......wwwww........",
  "...wwwwwwwwwwwww....",
  "..wwwwwwwwwwwwwwww..",
  ".wwwwwwwwwwwwwwwwww.",
  "wwwwwwwwwwwwwwwwwwww",
  ".wwwwwwwwwwwwwwwwww.",
];
export const SUN = ["..yyy..", ".yyyyy.", "yyyyyyy", "yyyyyyy", "yyyyyyy", ".yyyyy.", "..yyy.."];
export const NIGHT = [
  "...................yyy.",
  ".w................yyy..",
  "..................yy...",
  "............w.....yyy..",
  "...................yyy.",
  ".....w.................",
  "w......................",
  "......................w",
];
export const SNORE = ["www", "..w", ".w.", "w..", "www"];
/** "Hold for rain", drawn at half the size. */
export const HINT = [
  "w.w.www.w...ww....www.www.ww....ww...w..w.w..w",
  "w.w.w.w.w...w.w...w...w.w.w.w...w.w.w.w.w.ww.w",
  "www.w.w.w...w.w...ww..w.w.ww....ww..www.w.w.ww",
  "w.w.w.w.w...w.w...w...w.w.w.w...w.w.w.w.w.w..w",
  "w.w.www.www.ww....w...www.w.w...w.w.w.w.w.w..w",
];
