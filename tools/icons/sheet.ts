#!/usr/bin/env bun
// Contact sheets of the sets: bun tools/icons/sheet.ts <folder> [theme] [zoom]
import { join } from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import type { ThemeId } from "../../src/contract.ts";
import { ICON_NAMES } from "../../src/desktop/icon-names.ts";
import { canvasOf, draw, DENSITY, sizesOf } from "./set.ts";

const [folder = ".build/icons", only, zoom = "1"] = Bun.argv.slice(2);
const GROUNDS: Record<ThemeId, [string, string]> = { classic: ["#008080", "#c0c0c0"], luna: ["#5a8be0", "#ece9d8"], aqua: ["#4a7fc4", "#f2f2f2"] };
for (const theme of ["classic", "luna", "aqua"] as ThemeId[]) {
  if (only && theme !== only) continue;
  for (const [part, names, columns] of [["things", ICON_NAMES.slice(0, 24), 8], ["tools", ICON_NAMES.slice(24), 8]] as const) {
    const sizes = [...new Set(names.flatMap((n) => sizesOf(theme, n)))].sort((a, b) => b - a), W = (sizes.reduce((a, b) => a + b + 4, 0) + 6) * DENSITY, H = (sizes[0]! + 8) * DENSITY, rows = Math.ceil(names.length / columns);
    for (const [g, ground] of [...GROUNDS[theme], "#ffffff"].entries()) {
      const art: OverlayOptions[] = [];
      for (const [i, name] of names.entries()) { let x = (i % columns) * W + 8; for (const size of sizes) { if (!sizesOf(theme, name).includes(size)) { x += (size + 4) * DENSITY; continue; } const p = await draw(theme, name, size), k = p.width / canvasOf(size), m = ((canvasOf(size) - size) / 2) * k, px = size * DENSITY; art.push({ input: await sharp(p.rgba, { raw: { width: p.width, height: p.height, channels: 4 } }).extract({ left: m, top: m, width: size * k, height: size * k }).resize(px, px, { kernel: "nearest" }).png().toBuffer(), left: x, top: ((i / columns) | 0) * H + (H - px) / 2 }); x += (size + 4) * DENSITY; } }
      const flat = await sharp({ create: { width: W * columns, height: H * rows, channels: 4, background: ground } }).composite(art).png().toBuffer(), z = Number(zoom);
      await sharp(flat).resize(W * columns * z, H * rows * z, { kernel: "nearest" }).png().toFile(join(folder, `${theme}-${part}-${g}.png`));
    }
  }
}
