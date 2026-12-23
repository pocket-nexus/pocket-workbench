// The browser's compiler makes the same program as PocketJS's own build: the same pictures, frame by frame.
import { describe, expect, test } from "bun:test";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BIT, board } from "../src/boards.ts";
import type { BoardId } from "../src/contract.ts";
import { APPS, compile, loadProject } from "../tools/assets.ts";
import { ROOT } from "../tools/paths.ts";
import { play, type Play } from "./play.ts";

function official(project: string, { density, hz }: { density: number; hz: number }) {
  const out = join(ROOT, ".build/official", project); mkdirSync(out, { recursive: true });
  const run = Bun.spawnSync(["bun", join(ROOT, "node_modules/@pocketjs/framework/tools/build.ts"), join(APPS, project, "main.tsx"), `--outdir=${out}`, `--density=${density}`, `--hz=${hz}`], { cwd: ROOT, stderr: "pipe", stdout: "pipe" });
  if (!run.success) throw new Error(run.stderr.toString() + run.stdout.toString()); return { js: readFileSync(join(out, "main.js"), "utf8"), pak: new Uint8Array(readFileSync(join(out, "main.pak"))) };
}
const cases: [string, BoardId, Play][] = [
  ["dice", "atoms3", { frames: 90, input: { 10: (d) => d.click(BIT.a, BIT.b, true), 14: (d) => d.click(BIT.a, BIT.b, false), 50: (d) => d.click(BIT.a, BIT.b, true) } }],
  ["pet", "atoms3r", { frames: 60, input: { 5: (d) => d.click(BIT.a, BIT.b, true), 30: (d) => d.click(BIT.a, BIT.b, false) } }],
  ["panel", "d125", { frames: 60, input: { 10: (d) => d.touch(1, "down", 440, 22), 14: (d) => d.touch(1, "up", 440, 22) } }],
  ["player", "corep4x", { frames: 60, input: { 10: (d) => d.touch(1, "down", 300, 150), 14: (d) => d.touch(1, "move", 240, 150), 18: (d) => d.touch(1, "up", 160, 150) } }],
];
describe("same pictures as the official build", () => {
  test.each(cases)("%s", async (project, id, script) => {
    const ours = await compile(loadProject(project), board(id)); expect(ours.diagnostics).toEqual([]);
    const [a, b] = await Promise.all([play(id, ours.program!, script), play(id, official(project, board(id)), script)]);
    expect(a.error ?? b.error).toBeUndefined(); expect(a.pictures.length).toBeGreaterThan(10); expect(a.pictures).toEqual(b.pictures);
  }, 20000);
});
describe("errors", () => {
  const broken = (change: (s: string) => string) => { const p = loadProject("dice"); return compile({ ...p, files: { ...p.files, "App.tsx": change(p.files["App.tsx"]!) } }, board("atoms3")); };
  test("a syntax error names its line", async () => { const r = await broken((s) => s.replace("const [two, setTwo] = createSignal(false);", "const [two, setTwo] = ;")); expect(r.program).toBeUndefined(); expect(r.diagnostics[0]).toMatchObject({ file: "App.tsx", severity: "error", line: 15 }); });
  test("an unknown module is named", async () => { const r = await broken((s) => `import x from "left-pad";\n${s}`); expect(r.program).toBeUndefined(); expect(r.diagnostics[0]!.message).toContain("left-pad"); });
  test("an unknown class is a warning", async () => { const r = await broken((s) => s.replace("text-center text-xs", "text-center text-xxs")); expect(r.program).toBeDefined(); expect(r.diagnostics[0]).toMatchObject({ severity: "warning" }); });
});
