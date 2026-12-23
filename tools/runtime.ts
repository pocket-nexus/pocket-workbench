// The framework as one script that every guest starts with: `globalThis.__pocketModules["@pocketjs/framework/ui"]` and so on.
// Facts a build normally writes into the bundle (tick rate, density, styles) are read from `globalThis.__board` instead,
// so one bundle serves every board. Also lists the class strings and characters each module brings along.
import type { BunPlugin } from "bun";
import { dirname, join, resolve } from "node:path";
import { transformAsync } from "@babel/core";
import tsPreset from "@babel/preset-typescript";
import solidPreset from "babel-preset-solid";
import { ROOT } from "./paths.ts";

export const FRAMEWORK = join(ROOT, "node_modules/@pocketjs/framework");
const SOLID = dirname(Bun.resolveSync("solid-js/package.json", FRAMEWORK));
const NAMES = ["ui", "solid", "solid/components", "solid/lifecycle", "solid/renderer", "solid/std", "solid/reactive", ".", "animation", "classic", "clock", "components", "display", "effects", "gesture", "host", "input", "kinetics", "lifecycle", "modality", "actions",
  "model/tasks", "model/animation", "native-tree", "osk", "pak", "physics", "platform", "game2d", "renderer", "text", "text-layout", "text-view", "ime", "fonts", "virtual-list", "devtools", "hot", "prelude"];
const DEFINES: Record<string, string> = {
  "process.env.NODE_ENV": '"production"', __POCKET_TARGET__: "globalThis.__board.target", __POCKET_HOST_ABI__: "globalThis.__board.hostAbi", __POCKET_FEATURES__: "globalThis.__board.features", __POCKET_DOMAIN__: '"ui"', __POCKET_WORKER_DECLARATION__: "null",
  __POCKET_MODALITY__: "null", __POCKET_PRESENTATION__: '"default"', __POCKET_ANIMATION__: '"composited"', __POCKET_PIXEL_RATIO__: "globalThis.__board.pixelRatio", __POCKET_HTTP_RESPONSE_BYTES__: "0", __POCKET_TICK_HZ__: "globalThis.__board.tickHz",
};

export async function buildRuntime(): Promise<{ js: string; literals: Record<string, { classes: string[]; chars: string }> }> {
  const exports = (await Bun.file(join(FRAMEWORK, "package.json")).json()).exports as Record<string, string | { default: string }>;
  const files: Record<string, string> = {};
  for (const n of NAMES) { const e = exports[n === "." ? "." : `./${n}`]; if (!e) throw new Error(`the framework has no ${n}`); files[n === "." ? "@pocketjs/framework" : `@pocketjs/framework/${n}`] = join(FRAMEWORK, typeof e === "string" ? e : e.default); }
  const framework: BunPlugin = {
    name: "framework", setup(b) {
      b.onResolve({ filter: /^solid-js$/ }, () => ({ path: join(SOLID, "dist/solid.js") }));
      b.onResolve({ filter: /^solid-js\/universal$/ }, () => ({ path: join(SOLID, "universal/dist/universal.js") }));
      b.onResolve({ filter: /^@pocketjs\/framework(\/.*)?$/ }, (a) => files[a.path] ? { path: files[a.path]! } : undefined);
      b.onResolve({ filter: /styles\.generated(\.ts)?$/ }, () => ({ path: "styles", namespace: "board" }));
      b.onLoad({ filter: /.*/, namespace: "board" }, () => ({ contents: "export const STYLE_IDS = globalThis.__board.styles;", loader: "js" }));
      b.onLoad({ filter: /framework[\\/]src[\\/].*\.tsx$/ }, async (a) => ({ loader: "js", contents: (await transformAsync(await Bun.file(a.path).text(), { filename: a.path, babelrc: false, configFile: false, presets: [[solidPreset, { generate: "universal", moduleName: "@pocketjs/framework/solid/renderer" }], [tsPreset, {}]], parserOpts: { plugins: ["jsx"] } }))!.code! }));
    },
  };
  const names = ["solid-js", ...Object.keys(files)], entry = join(ROOT, `src/compiler/.runtime-entry-${process.pid}.js`);
  await Bun.write(entry, names.map((n, i) => `import * as m${i} from ${JSON.stringify(n)};`).join("\n") + `\nglobalThis.__pocketModules={${names.map((n, i) => `${JSON.stringify(n)}:m${i}`).join(",")}};\n`);
  // Bun turns a syntax error in a dependency into a rejected build: the messages are the useful part.
  const built = await Bun.build({ entrypoints: [entry], format: "iife", target: "browser", conditions: ["browser"], define: DEFINES, minify: true, plugins: [framework], sourcemap: "none", throw: false });
  await Bun.file(entry).delete();
  if (!built.success) throw new Error(`framework bundle: ${built.logs.map(String).join("\n")}`);
  const js = await built.outputs[0]!.text(), literals: Record<string, { classes: string[]; chars: string }> = { "solid-js": { classes: [], chars: "" } };
  const own = new Map<string, Promise<{ strings: string[]; deps: string[] }>>(), scan = (file: string) => { let s = own.get(file); if (!s) own.set(file, (s = strings(file, files))); return s; };
  for (const [name, file] of Object.entries(files)) {
    const seen = new Set<string>(), all = new Set<string>(), todo = [file];
    while (todo.length) { const f = todo.pop()!; if (seen.has(f) || f.endsWith("styles.generated.ts")) continue; seen.add(f); const s = await scan(f); for (const t of s.strings) all.add(t); todo.push(...s.deps); }
    // Of the strings only those that compile as classes matter, and of the characters only those outside ASCII.
    literals[name] = { classes: [...all].filter((s) => /^[a-z][\w:[\]#%./-]*( +[\w:[\]#%./-]+)*$/.test(s.trim()) && /[-\s[]/.test(s)), chars: [...new Set([...all].join(""))].filter((c) => c.codePointAt(0)! > 126).sort().join("") };
  }
  return { js, literals };
}
/** String literals and imports of a framework module, from Babel's own parser. */
async function strings(file: string, files: Record<string, string>) {
  const strings: string[] = [], deps: string[] = [], skip = new Set<object>();
  await transformAsync(await Bun.file(file).text(), { filename: file, babelrc: false, configFile: false, code: false, parserOpts: { plugins: ["typescript", ...(file.endsWith("x") ? ["jsx"] : [])] }, plugins: [{ visitor: {
    "ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration"(p: any) { const s = p.node.source; if (!s) return; skip.add(s); if (p.node.importKind === "type" || p.node.exportKind === "type") return;
      if (files[s.value]) deps.push(files[s.value]!); else if (s.value.startsWith(".")) { const at = resolve(dirname(file), s.value); try { const r = Bun.resolveSync(at, dirname(file)); if (/\.tsx?$/.test(r)) deps.push(r); } catch { /* a type */ } } },
    StringLiteral(p: any) { if (!skip.has(p.node)) strings.push(p.node.value); },
    TemplateElement(p: any) { strings.push(p.node.value.cooked ?? p.node.value.raw); },
    JSXText(p: any) { strings.push(p.node.value); },
  } }] });
  return { strings, deps };
}
if (import.meta.main) { const t = performance.now(), r = await buildRuntime(); console.log("runtime", r.js.length, "chars", Math.round(performance.now() - t), "ms"); for (const [k, v] of Object.entries(r.literals)) if (v.classes.length || v.chars) console.log(" ", k, v.classes.length, "class strings", v.chars.slice(0, 60)); }
