// What the bench promises: every board runs, a broken edit leaves the old program running, a hung one is stopped.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { BOARDS } from "../src/boards.ts";
import type { BoardId } from "../src/contract.ts";
import { Hub } from "../src/runtime/hub.ts";
import { spawner } from "../src/runtime/inline.ts";
import { ROOT } from "../tools/paths.ts";
import { compile, loadProject, projectIds, spawnDevice, wasm } from "../tools/assets.ts";

const store = new Map<string, string>(), lit = new Set<string>(); let hub: Hub, clock: ReturnType<typeof setInterval>;
beforeAll(async () => {
  hub = new Hub({
    boards: BOARDS, projects: projectIds().map(loadProject), wasm: await wasm(), spawn: spawnDevice, language: "en", desktop: { js: "globalThis.frame=()=>{}", pak: new Uint8Array() }, prebuilt: async () => undefined,
    compile: (p, b) => compile(p, b), store: { get: (k) => store.get(k) ?? null, set: (k, v) => void (v === null ? store.delete(k) : store.set(k, v)) },
    picture: (id, px) => { if (px && px.some((x, i) => i % 4 !== 3 && x > 40)) lit.add(id); else if (!px) lit.delete(id); }, look() {}, copy() {}, link() {}, changed() {},
  });
  clock = setInterval(() => hub.tick(performance.now()), 8); await hub.start();
}, 60000);
afterAll(() => { clearInterval(clock); for (const s of hub.slots.values()) s.device?.stop(); hub.laptop?.stop(); });
const until = async (what: () => boolean, ms = 8000) => { const t = performance.now(); while (!what() && performance.now() - t < ms) await Bun.sleep(10); return what(); };
const state = (id: BoardId) => hub.slots.get(id)!.status.state, edit = (id: string, file: string, text: string) => hub.fromDesktop({ t: "save", project: id, path: file, text });

describe("the bench", () => {
  test("all eight boards run and show a picture", async () => { expect(await until(() => BOARDS.every((b) => state(b.id) === "running" && lit.has(b.id)))).toBe(true); }, 20000);
  test("a syntax error keeps the old program running", async () => {
    const dice = loadProject("dice").files["App.tsx"]!, before = hub.slots.get("atoms3")!.device; await edit("dice", "App.tsx", `${dice}\n<<`); await hub.fromDesktop({ t: "run", id: "atoms3", project: "dice" });
    expect(state("atoms3")).toBe("running"); expect(hub.slots.get("atoms3")!.device).toBe(before); expect(hub.slots.get("atoms3")!.status.error).toBeTruthy();
  }, 10000);
  test("an app that throws stops only its own board", async () => {
    await edit("dice", "App.tsx", 'import { onFrame } from "@pocketjs/framework/solid/lifecycle";\nimport { View } from "@pocketjs/framework/solid/components";\nexport default function App() { let n = 0; onFrame(() => { if (++n > 5) throw new Error("on purpose"); }); return <View class="w-full h-full bg-white" />; }'); await hub.fromDesktop({ t: "run", id: "atoms3", project: "dice" });
    expect(await until(() => state("atoms3") === "failed")).toBe(true); expect(hub.slots.get("atoms3")!.status.error).toContain("on purpose"); expect(state("tab5")).toBe("running");
  }, 10000);
  test("an endless loop is stopped, and the next run works", async () => {
    await edit("dice", "App.tsx", 'import { onFrame } from "@pocketjs/framework/solid/lifecycle";\nimport { View } from "@pocketjs/framework/solid/components";\nexport default function App() { onFrame(() => { for (;;); }); return <View class="w-full h-full bg-white" />; }'); await hub.fromDesktop({ t: "run", id: "atoms3", project: "dice" });
    expect(await until(() => state("atoms3") === "hung")).toBe(true); await edit("dice", "App.tsx", loadProject("dice").files["App.tsx"]!); await hub.fromDesktop({ t: "run", id: "atoms3", project: "dice" }); expect(await until(() => state("atoms3") === "running")).toBe(true);
  }, 15000);
  test("power off and on", async () => { hub.power("stopwatch", false); expect(state("stopwatch")).toBe("off"); expect(lit.has("stopwatch")).toBe(false); hub.power("stopwatch", true); expect(await until(() => state("stopwatch") === "running" && lit.has("stopwatch"))).toBe(true); }, 10000);
});

describe("without workers", () => {
  test("boards share the page's thread, each with its own globals", async () => {
    const script = await Bun.build({ entrypoints: [join(ROOT, "src/runtime/device.worker.ts")], target: "browser", format: "iife" }).then((r) => r.outputs[0]!.text()), seen = new Set<string>(), before = Object.keys(globalThis).length;
    const inline = new Hub({ boards: BOARDS, projects: projectIds().map(loadProject), wasm: await wasm(), spawn: spawner(script, true), budget: 7, language: "en", desktop: { js: "globalThis.frame=()=>{}", pak: new Uint8Array() }, prebuilt: async () => undefined, compile: (p, b) => compile(p, b), store: { get: () => null, set() {} }, picture: (id, px) => { if (px?.some((x, i) => i % 4 !== 3 && x > 40)) seen.add(id); } });
    const t = setInterval(() => inline.tick(performance.now()), 8); await inline.start();
    expect(await until(() => BOARDS.every((b) => inline.slots.get(b.id)!.status.state === "running" && seen.has(b.id)))).toBe(true); expect(Object.keys(globalThis).length).toBe(before); expect((globalThis as { __pocketModules?: unknown }).__pocketModules).toBeUndefined(); clearInterval(t);
  }, 30000);
});
