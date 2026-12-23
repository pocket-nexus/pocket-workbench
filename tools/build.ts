#!/usr/bin/env bun
// Builds the site into dist/: the page, its workers, the bench, and every board's app compiled ahead of time by the same
// compiler the page uses.   bun tools/build.ts [--dev]
import { cpSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { BunPlugin } from "bun";
import { Script } from "node:vm";
import { gzipSync } from "fflate";
import { BOARDS } from "../src/boards.ts";
import { LAPTOP, type BoardShape, type Project } from "../src/contract.ts";
import { APPS, assets, compile, FACES, fontFile, loadProject, picture, projectIds, variant } from "./assets.ts";
import { lockedFirmware } from "./firmware.ts";
import { ROOT } from "./paths.ts";
import { FRAMEWORK } from "./runtime.ts";

const dev = Bun.argv.includes("--dev"), OUT = join(ROOT, "dist"), t0 = performance.now(), say = (...x: unknown[]) => console.log(`${((performance.now() - t0) / 1000).toFixed(1)} s`, ...x);
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
// The page is index.html; all it loads goes to assets/ and gets its last name at the end.
const write = (path: string, data: string | Uint8Array | ArrayBuffer) => Bun.write(join(OUT, /^(index\.html|icon\.svg)$/.test(path) ? path : `assets/${path}`), data as string), gz = (b: Uint8Array) => gzipSync(b, { level: 9, mtime: 0 });

// Babel and the font code were written for Node: these stand in for what they never call in a browser.
const EMPTY = `const f=()=>{};module.exports=new Proxy({inspect:String,format:(...a)=>a.join(" "),deprecate:(x)=>x,promisify:(x)=>x,debuglog:()=>f,createRequire:()=>()=>{throw new Error("no require here")},fileURLToPath:(u)=>String(u).replace(/^file:\\/\\//,""),pathToFileURL:(x)=>({href:"file://"+x}),existsSync:()=>false,cwd:()=>"/"},{get:(t,p)=>p in t?t[p]:p==="default"?t:f});`;
const PATH = `const n=(p)=>{const a=p[0]==="/",o=[];for(const s of p.split("/"))if(s===".."){if(o.length)o.pop()}else if(s&&s!==".")o.push(s);return(a?"/":"")+o.join("/")||(a?"/":".")};const j=(...a)=>n(a.filter(Boolean).join("/")),b=(p,e="")=>{const s=p.slice(p.lastIndexOf("/")+1);return e&&s.endsWith(e)?s.slice(0,-e.length):s};const P={normalize:n,join:j,resolve:(...a)=>{let r="";for(const x of a)r=x[0]==="/"?x:r+"/"+x;return n("/"+r)},dirname:(p)=>p.slice(0,Math.max(1,p.lastIndexOf("/")))||".",basename:b,extname:(p)=>{const s=b(p),i=s.lastIndexOf(".");return i>0?s.slice(i):""},isAbsolute:(p)=>p[0]==="/",relative:(a,x)=>x,sep:"/",delimiter:":"};P.posix=P;module.exports=P;`;
const node: BunPlugin = { name: "node", setup(b) {
  b.onResolve({ filter: /^(node:)?(assert|path|fs|fs\/promises|os|module|url|util|zlib|stream|tty|crypto|v8|process|buffer)$/ }, (a) => ({ path: a.path.replace("node:", ""), namespace: "node" }));
  // Its ES module has no default export, which the font baker imports.
  b.onResolve({ filter: /^opentype\.js$/ }, () => ({ path: join(ROOT, "node_modules/opentype.js/dist/opentype.js") }));
  b.onLoad({ filter: /.*/, namespace: "node" }, (a) => ({ loader: "js", contents: a.path === "path" ? PATH : a.path === "assert" ? `const a=(v,m)=>{if(!v)throw new Error(m||"assertion failed")};a.ok=a;module.exports=a;` : EMPTY }));
} };
const PROCESS = `globalThis.process||={env:{NODE_ENV:"production"},platform:"browser",versions:{node:"20.0.0"},version:"v20.0.0",argv:[],cwd:()=>"/",nextTick:(f,...a)=>queueMicrotask(()=>f(...a)),on(){},emitWarning(){}};globalThis.global||=globalThis;\n`;
async function bundle(entry: string, out: string, format: "esm" | "iife", before = "", plugins: BunPlugin[] = []) {
  const r = await Bun.build({ entrypoints: [join(ROOT, entry)], target: "browser", format, minify: !dev, sourcemap: "none", conditions: ["browser"], define: { "process.env.NODE_ENV": '"production"', ...(format === "iife" && { "import.meta.url": '"file:///app/a/b/c.js"' }) }, plugins, throw: false }); if (!r.success) throw new Error(`${entry}: ${r.logs.map(String).join("\n")}`);
  const js = before + await r.outputs[0]!.text(); if (format === "iife") new Script(js, { filename: out }); await write(out, js); say(out, js.length);
}
await Promise.all([bundle("src/page/main.ts", "app.js", "esm"), bundle("src/runtime/device.worker.ts", "device.js", "iife", "", [node]), bundle("src/compiler/worker.ts", "compiler.js", "iife", PROCESS, [node])]);

const runtime = await assets.runtime(); await write("framework.js", runtime.js); await write("framework.json", JSON.stringify(runtime.literals)); await write("pocketjs.wasm", await Bun.file(join(FRAMEWORK, "platforms/web/pocketjs.wasm")).arrayBuffer());
for (const face of Object.keys(FACES)) await write(`fonts/${face}`, await Bun.file(fontFile(face)).arrayBuffer());
const page = (f: string) => readFileSync(join(ROOT, "src/page", f), "utf8"); await write("index.html", page("index.html").replace('<link rel="stylesheet" href="page.css">', () => `<style>\n${page("page.css")}</style>`)); await write("icon.svg", page("icon.svg"));
for (const f of readdirSync(join(ROOT, "assets"))) if (statSync(join(ROOT, "assets", f)).isFile()) cpSync(join(ROOT, "assets", f), join(OUT, "assets", f));

const projects = projectIds().map(loadProject); await write("projects.json", JSON.stringify(projects));
async function build(project: Project, name: string, board: BoardShape) {
  const r = await compile(project, board); for (const d of r.diagnostics) console.error(`${d.severity}: ${project.id}/${d.file}:${d.line}:${d.column} ${d.message}`); if (!r.program || !r.guest) throw new Error(`${name} does not compile`);
  const pak = gz(r.program.pak); await write(`built/${name}.json`, JSON.stringify(r.guest)); await write(`built/${name}.pak.gz`, pak); say(`built ${name}`, r.program.pak.length, "->", pak.length);
}
await build(loadProject("desktop"), "desktop.laptop", LAPTOP); for (const b of BOARDS) { const p = projects.find((x) => x.id === b.project); if (!p) { console.warn(`no app ${b.project} yet`); continue; } await build(p, `${p.id}.${b.id}`, b); }
// What the page's compiler needs to build them again after an edit.
for (const p of projects) {
  for (const density of new Set(BOARDS.map((b) => b.density))) {
    for (const name of p.images ?? []) { const i = await picture(variant(join(APPS, p.id, name), density)), b = new Uint8Array(4 + i.rgba.length); new DataView(b.buffer).setUint16(0, i.width, true); new DataView(b.buffer).setUint16(2, i.height, true); b.set(i.rgba, 4); await write(`images/${p.id}/${name}.${density}x.rgba.gz`, gz(b)); }
    for (const file of Object.values(p.raw ?? {})) await write(`raw/${p.id}/${file.replace(/[^\w.-]/g, "_")}.${density}x.gz`, gz(await assets.raw(p.id, file, density)));
  }
}
// Real boards: the flasher, and the runtimes that `bun tools/firmware.ts` built.
await bundle("src/device/index.ts", "flash.js", "esm"); for (const f of await lockedFirmware((why) => console.warn(`firmware left out: ${why}`))) await write(f.path, f.data);
// A folder named after all that is in it: while a new version spreads over the site's servers, a page gets one or the other whole.
const all = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(join(d, e.name)) : [join(d, e.name)])), sum = new Bun.CryptoHasher("sha256"); for (const f of all(join(OUT, "assets")).sort()) sum.update(`${f.slice(OUT.length)}\n`).update(readFileSync(f));
const folder = `v/${sum.digest("hex").slice(0, 12)}/`; mkdirSync(join(OUT, "v")); renameSync(join(OUT, "assets"), join(OUT, folder)); const html = join(OUT, "index.html");
writeFileSync(html, readFileSync(html, "utf8").replace("<html", `<html data-files="${folder}"`).replace('src="app.js"', `src="${folder}app.js"`)); say(folder);
let files = 0, bytes = 0; const count = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) count(join(d, e.name)); else { files++; bytes += statSync(join(d, e.name)).size; } }; count(OUT); say("dist", files, "files", bytes, "bytes");
