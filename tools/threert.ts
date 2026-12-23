#!/usr/bin/env bun
// Packages the built site for the ThreeRT app:   bun tools/threert.ts <checkout of ThreeRT>
// Run tools/build.ts first. The package goes to dist/threert/, which threert.json names as its address. ThreeRT brings its
// own three.js, so the page's script is bundled again without it.
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { ROOT } from "./paths.ts";
const threert = Bun.argv[2]; if (!threert) { console.error("usage: bun tools/threert.ts <checkout of ThreeRT>"); process.exit(2); }
const stage = join(ROOT, ".build/threert"), dist = join(ROOT, "dist"); rmSync(stage, { recursive: true, force: true }); mkdirSync(stage, { recursive: true });
const r = await Bun.build({ entrypoints: [join(ROOT, "src/page/main.ts")], outdir: stage, naming: "page.js", target: "browser", format: "esm", external: ["three", "three/*"], conditions: ["browser"], define: { "process.env.NODE_ENV": '"production"' } }); if (!r.success) throw new Error(r.logs.map(String).join("\n"));
const html = await Bun.file(join(dist, "index.html")).text(), files = join(dist, / data-files="([^"]+)"/.exec(html)![1]!); const own = html.replace(/ data-files="[^"]+"/, "").replace(/<script\b[\s\S]*?<\/script>\s*|<link rel="icon"[^>]*>\s*/g, ""); if (/<script|data-files/.test(own)) throw new Error("the page's own script is still in the package's index.html");
await Bun.write(join(stage, "index.html"), own); 
// ThreeRT has no Web Serial: what writes to real boards stays out.
cpSync(files, join(stage, "assets"), { recursive: true, filter: (from) => !/^(firmware|flash\.js|app\.js)/.test(relative(files, from)) });
if (!Bun.argv.includes("--stage")) {
  const run = Bun.spawnSync(["node", join(resolve(threert), "cli/threert.ts"), "package", "--project", ROOT], { stdout: "inherit", stderr: "inherit" }); if (!run.success) process.exit(1);
  rmSync(join(dist, "threert"), { recursive: true, force: true }); cpSync(join(ROOT, ".threert/package"), join(dist, "threert"), { recursive: true });
}
