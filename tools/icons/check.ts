#!/usr/bin/env bun
// Looks for faults a contact sheet hides: a picture or a shadow cut off by its canvas, a picture off centre, a size out of line.
//   bun tools/icons/check.ts [theme]
import type { ThemeId } from "../../src/contract.ts";
import { ICON_NAMES } from "../../src/desktop/icon-names.ts";
import { canvasOf, draw, sizesOf } from "./set.ts";

let faults = 0;
for (const theme of ["classic", "luna", "aqua"] as ThemeId[]) {
  if (Bun.argv[2] && Bun.argv[2] !== theme) continue;
  for (const name of ICON_NAMES) for (const size of sizesOf(theme, name)) {
    const p = await draw(theme, name, size), k = p.width / canvasOf(size), at = (x: number, y: number) => p.rgba[(y * p.width + x) * 4 + 3]!; let cut = 0, x0 = p.width, x1 = 0, y0 = p.height, y1 = 0;
    for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) { const a = at(x, y); if (theme !== "classic" && (x === 0 || y === 0 || x === p.width - 1 || y === p.height - 1)) cut = Math.max(cut, a); if (a > 150) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } }
    const m = (canvasOf(size) - size) / 2, box = [x0 / k - m, y0 / k - m, x1 / k - m, y1 / k - m].map((v) => (v * 48) / size), wide = box[2]! - box[0]!, tall = box[3]! - box[1]!, said: string[] = [];
    if (cut > 24) said.push(`cut off (alpha ${cut} at the edge)`); if (box.some((v, i) => (i < 2 ? v < -0.1 : v > 48.1))) said.push("leaves its square"); if (Math.abs(box[0]! + box[2]! - 48) > 5 || Math.abs(box[1]! + box[3]! - 48) > 6) said.push("off centre"); if (Math.max(wide, tall) < 36) said.push("small");
    if (said.length) { faults++; console.log(`${theme} ${name} ${size}: ${said.join(", ")}; ${box.map((v) => v.toFixed(1)).join(" ")} of 48`); }
  }
}
console.log(`${faults} faults`);
