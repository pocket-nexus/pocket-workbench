// Key plan of the laptop, shared by the model and the picture with the legends. Millimetres, y up towards the hinge.
export type Key = { x: number; y: number; w: number; h: number; t: string };
const W = 273, rows: [number, [string, number][]][] = [
  [0.62, [["esc", 1.5], ..."F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12".split(" ").map((t) => [t, 1] as [string, number]), ["", 1]]],
  [1, [..."` 1 2 3 4 5 6 7 8 9 0 - =".split(" ").map((t) => [t, 1] as [string, number]), ["delete", 1.5]]],
  [1, [["tab", 1.5], ..."Q W E R T Y U I O P [ ] \\".split(" ").map((t) => [t, 1] as [string, number])]],
  [1, [["caps", 1.75], ..."A S D F G H J K L ; '".split(" ").map((t) => [t, 1] as [string, number]), ["return", 1.75]]],
  [1, [["shift", 2.25], ..."Z X C V B N M , . /".split(" ").map((t) => [t, 1] as [string, number]), ["shift", 2.25]]],
  [1, [["fn", 1], ["ctrl", 1], ["opt", 1], ["cmd", 1.25], ["", 5], ["cmd", 1.25], ["opt", 1], ["←", 1], ["↑↓", 1], ["→", 1]]],
];
const U = W / 14.5, V = 18.2, H = V * 5.62, cy = 46, gap = 2.6;
const keys: Key[] = []; let y = H / 2;
for (const [rh, row] of rows) { let x = -W / 2; for (const [t, u] of row) { keys.push({ x: x + (u * U) / 2, y: cy + y - (rh * V) / 2, w: u * U - gap, h: rh * V - gap, t }); x += u * U; } y -= rh * V; }
export const KEYS14 = { w: W, h: H, cy, keys };
