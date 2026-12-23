#!/usr/bin/env bun
// Draws every picture of the desktop: bun tools/icons/build.ts
// Writes src/desktop/art/, src/desktop/images.json and the lookups src/desktop/icons.ts, cursors.ts and wallpapers.ts.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import type { ThemeId } from "../../src/contract.ts";
import { ICON_NAMES } from "../../src/desktop/icon-names.ts";
import { ROOT } from "../paths.ts";
import { drawCursor, KINDS } from "./cursors.ts";
import { encode, type Pixels } from "./kit.ts";
import { drawLogo, LOGO_SIZES } from "./logo.ts";
import { canvasOf, draw, sizesOf } from "./set.ts";
import { clouds, hill, waves } from "./wallpapers.ts";

const DESKTOP = join(ROOT, "src/desktop"), THEMES: readonly ThemeId[] = ["classic", "luna", "aqua"];
const meta: Record<string, { linear?: true; format?: string }> = {}; const written = new Set<string>(); let disk = 0, memory = 0;
function write(name: string, data: Uint8Array) { const file = join(DESKTOP, name); mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, data); written.add(name); disk += data.length; }
const half = async (p: Pixels): Promise<Pixels> => ({ width: p.width / 2, height: p.height / 2, rgba: new Uint8Array(await sharp(p.rgba, { raw: { width: p.width, height: p.height, channels: 4 } }).resize(p.width / 2, p.height / 2, { kernel: "lanczos3" }).raw().toBuffer()) });
/** A picture in one byte a pixel, or four where the palette would cost more than it saves. */
async function picture(name: string, p: Pixels, o: { double?: boolean; linear?: boolean; edge?: boolean }): Promise<string> {
  if (o.double) write(name.replace(".png", "@2x.png"), await encode(p, o.edge)); write(name, await encode(o.double ? await half(p) : p));
  const area = p.width * p.height, small = area * 4 <= area + 1024; meta[name] = { ...(o.linear && { linear: true as const }), ...(!small && { format: "indexed8" }) }; memory += small ? area * 4 : area + 1024;
  return name;
}

const tables: string[] = [], logos: string[] = [];
for (const theme of THEMES) {
  const rows: string[] = [];
  for (const name of ICON_NAMES) {
    const cells: string[] = [];
    for (const size of sizesOf(theme, name)) { const src = await picture(`art/${theme}/${name}-${size}.png`, await draw(theme, name, size), theme === "classic" ? {} : { double: true, linear: true, edge: theme === "aqua" && size > 32 }); cells.push(`${size}: "${src}"`); }
    rows.push(`    ${JSON.stringify(name)}: { ${cells.join(", ")} },`);
  }
  const mark = async (which: "menu" | "large") => { const size = LOGO_SIZES[theme][which], p = await drawLogo(theme, which), box = canvasOf(size); return `${which}: { src: "${await picture(`art/${theme}/logo-${which}.png`, p, theme === "classic" ? {} : { double: true, linear: true })}", box: ${box}, size: ${size} }`; };
  logos.push(`  ${theme}: { ${await mark("menu")}, ${await mark("large")} },`);
  tables.push(`  ${theme}: {\n${rows.join("\n")}\n  },`);
}
writeFileSync(join(DESKTOP, "icons.ts"), `// Written by tools/icons/build.ts: do not edit.
import type { ThemeId } from "../contract.ts";
import type { IconName } from "./icon-names.ts";

/** \`box\` is the logical side of the square to draw \`src\` in, centred on the icon's place, so that the icon has the asked size. */
export interface Icon { src: string; box: number }
type Sizes = Readonly<Record<number, string>>;
const ICONS: Readonly<Record<ThemeId, Readonly<Record<IconName, Sizes>>>> = {
${tables.join("\n")}
};
/** Textures have sides that are powers of two; a picture sits in the middle of the next larger one. */
const side = (size: number) => (size > 32 ? 64 : size > 16 ? 32 : 16);
/** Drawn sizes: 16, 32 and 48 for things (aqua also 64), 16 and 24 for tools, 16 and 32 for states. Any other size is scaled. */
export function icon(theme: ThemeId, name: IconName, size: number): Icon {
  const sizes = ICONS[theme][name], drawn = Object.keys(sizes).map(Number), best = drawn.includes(size) ? size : theme === "classic" ? drawn.find((d) => (size * 2) % d === 0 && d >= size) ?? drawn.findLast((d) => size % d === 0) ?? drawn.at(-1)! : drawn.find((d) => d > size) ?? drawn.at(-1)!;
  return { src: sizes[best]!, box: (side(best) * size) / best };
}

/** The PocketJS mark: \`menu\` for the Start button or the menu bar, \`large\` for an About window. \`size\` is the width of the mark. */
export const LOGOS: Readonly<Record<ThemeId, Readonly<Record<"menu" | "large", Icon & { size: number }>>>> = {
${logos.join("\n")}
};
`);

const pointers: string[] = [];
for (const theme of THEMES) {
  const rows: string[] = [];
  for (const kind of KINDS) { const { pixels, hot } = await drawCursor(theme, kind); rows.push(`    ${JSON.stringify(kind)}: { src: "${await picture(`art/${theme}/cursor-${kind}.png`, pixels, theme === "classic" ? {} : { double: true, linear: true })}", box: 32, x: ${hot[0]}, y: ${hot[1]} },`); }
  pointers.push(`  ${theme}: {\n${rows.join("\n")}\n  },`);
}
writeFileSync(join(DESKTOP, "cursors.ts"), `// Written by tools/icons/build.ts: do not edit.
import type { ThemeId } from "../contract.ts";

export type CursorKind = ${KINDS.map((k) => JSON.stringify(k)).join(" | ")};
/** A square of \`box\` logical pixels, drawn so that the point (x, y) of it lies under the mouse. */
export interface Cursor { src: string; box: number; x: number; y: number }
/** aqua's \`wait\` is a disc round its hot spot without a shadow: turn it. */
export const CURSORS: Readonly<Record<ThemeId, Readonly<Record<CursorKind, Cursor>>>> = {
${pointers.join("\n")}
};
`);

const TILE = 512;
/** Cuts a picture into textures; the last ones may be lower. */
async function tiles(name: string, p: Pixels): Promise<string> {
  const out: string[] = [];
  for (let y = 0; y < p.height; y += TILE) for (let x = 0; x < p.width; x += TILE) {
    const w = Math.min(TILE, p.width - x), h = Math.min(TILE, p.height - y), rgba = new Uint8Array(await sharp(p.rgba, { raw: { width: p.width, height: p.height, channels: 4 } }).extract({ left: x, top: y, width: w, height: h }).raw().toBuffer());
    out.push(`{ src: "${await picture(`art/wallpaper/${name}-${x / TILE}${y / TILE}.png`, { width: w, height: h, rgba }, { linear: true })}", x: ${x}, y: ${y}, width: ${w}, height: ${h} }`);
  }
  return `[${out.join(", ")}]`;
}
const sky = await picture("art/wallpaper/clouds.png", await clouds(), {}), repeat = [[0, 0], [512, 0], [0, 512], [512, 512]].map(([x, y]) => `{ src: "${sky}", x: ${x}, y: ${y}, width: 512, height: 512 }`).join(", ");
writeFileSync(join(DESKTOP, "wallpapers.ts"), `// Written by tools/icons/build.ts: do not edit.
import type { ThemeId } from "../contract.ts";

/** Pictures in logical pixels of the 1024 x 640 desktop; what lies outside of it is cut off. */
export interface Tile { src: string; x: number; y: number; width: number; height: number }
/** \`color\` fills the desktop where no picture lies, and before it is there. */
export interface Wallpaper { id: string; name: string; color: string; tiles: readonly Tile[] }
/** The first of each theme is its default. */
export const WALLPAPERS: Readonly<Record<ThemeId, readonly Wallpaper[]>> = {
  classic: [{ id: "teal", name: "None", color: "#008080", tiles: [] }, { id: "clouds", name: "Clouds", color: "#4488cc", tiles: [${repeat}] }],
  luna: [{ id: "hill", name: "Summer hill", color: "#4f8fe0", tiles: ${await tiles("hill", await hill())} }, { id: "blue", name: "None", color: "#004e98", tiles: [] }],
  aqua: [{ id: "waves", name: "Light waves", color: "#3f7fcb", tiles: ${await tiles("waves", await waves())} }, { id: "graphite", name: "None", color: "#5d6f8c", tiles: [] }],
};
`);
for (const f of readdirSync(join(DESKTOP, "art"), { recursive: true, encoding: "utf8" })) if (f.endsWith(".png") && !written.has(`art/${f}`)) rmSync(join(DESKTOP, "art", f));
writeFileSync(join(DESKTOP, "images.json"), `{\n${Object.entries(meta).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n")}\n}\n`);
console.log(`${written.size} files, ${(disk / 1024).toFixed(0)} KB on disk, ${(memory / 1024).toFixed(0)} KB in memory`);
