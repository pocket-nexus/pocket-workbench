// Projects, fonts and pictures from the checkout, for the tools that run in Bun.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import type { DecodedImage } from "pocketjs/framework/compiler/pak.ts";
import { createCompiler, type Assets } from "../src/compiler/compile.ts";
import type { Project } from "../src/contract.ts";
import { ROOT } from "./paths.ts";
import { buildRuntime, FRAMEWORK } from "./runtime.ts";

export const FACES: Record<string, string> = { regular: "Inter-Regular.ttf", bold: "Inter-Bold.ttf", mono: "JetBrainsMono-Regular.ttf", display: "InterDisplay-Regular.ttf", "display-bold": "InterDisplay-Bold.ttf", pixel: "W95FA.otf" };
export const fontFile = (face: string) => { const f = FACES[face]; if (!f) throw new Error(`no font face ${face}`); return join(FRAMEWORK, "assets/fonts", f); };
export const APPS = join(ROOT, "apps");
const folder = (id: string) => (id === "desktop" ? join(ROOT, "src/desktop") : join(APPS, id));

export function loadProject(id: string): Project {
  const dir = folder(id), facts = JSON.parse(readFileSync(join(dir, "project.json"), "utf8")), files: Record<string, string> = {}, images: string[] = [];
  const walk = (sub: string) => { for (const e of readdirSync(join(dir, sub), { withFileTypes: true })) { const path = sub ? `${sub}/${e.name}` : e.name; if (e.isDirectory()) walk(path); else if (/\.(tsx?|svg)$/.test(e.name)) files[path] = readFileSync(join(dir, path), "utf8"); else if (/\.png$/.test(e.name) && !/@2x\.png$/.test(e.name)) images.push(path); } };
  walk(""); const meta = join(dir, "images.json"), imageMeta = existsSync(meta) ? JSON.parse(readFileSync(meta, "utf8")) : undefined; const { title, boards = [], fonts, raw } = facts; return { id, title, boards, files, ...(fonts && { fonts }), ...(images.length && { images }), ...(imageMeta && { imageMeta }), ...(raw && { raw }) };
}
export const projectIds = () => (existsSync(APPS) ? readdirSync(APPS, { withFileTypes: true }).filter((e) => e.isDirectory() && existsSync(join(APPS, e.name, "project.json"))).map((e) => e.name).sort() : []);

/** `cover@2x.png` on a density-2 board when there is one. */
export const variant = (path: string, density: number) => { const v = path.replace(/(\.\w+)$/, `@${density}x$1`); return density > 1 && existsSync(v) ? v : path; };
export async function picture(path: string): Promise<DecodedImage> { const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { width: info.width, height: info.height, rgba: new Uint8Array(data) }; }
export const assets: Assets = {
  font: (face) => Bun.file(fontFile(face)).arrayBuffer(),
  async image(project, name, density) { const p = variant(join(folder(project), name), density); return existsSync(p) ? picture(p) : undefined; },
  raw: async (project, file, density) => new Uint8Array(await Bun.file(variant(file.startsWith("framework:") ? join(FRAMEWORK, file.slice(10)) : join(folder(project), file), density)).arrayBuffer()),
  runtime: () => buildRuntime(),
};
export const compile = createCompiler(assets);
export const wasm = () => Bun.file(join(FRAMEWORK, "platforms/web/pocketjs.wasm")).arrayBuffer();
export const spawnDevice = () => new Worker(new URL("../src/runtime/device.worker.ts", import.meta.url).href);
