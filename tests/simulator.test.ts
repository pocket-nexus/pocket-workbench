// What a simulator window relies on: pictures of every board that is shown, the finger, and a laptop that comes back.
import { afterAll, expect, test } from "bun:test";
import { BOARDS } from "../src/boards.ts";
import type { BoardId, BenchToDesktop } from "../src/contract.ts";
import { Hub, pictureFor, type HubOptions } from "../src/runtime/hub.ts";
import { levels, total } from "../src/runtime/levels.ts";
import { compile, loadProject, spawnDevice, wasm } from "../tools/assets.ts";

const hubs: Hub[] = [], TAP = { id: "tap", title: "Tap", boards: [], files: { "main.tsx": 'import { mount } from "@pocketjs/framework/solid"; import { Focusable, Text } from "@pocketjs/framework/solid/components";\nmount(() => <Focusable class="w-full h-full bg-[#204060]" onPress={() => console.log("tapped")}><Text class="text-white">Tap</Text></Focusable>);' } };
async function make(boards: BoardId[], more: Partial<HubOptions> = {}) {
  let now = 0; const heard: BenchToDesktop[] = [], shown: { id: string; width: number; height: number }[] = [];
  const hub = new Hub({ boards: BOARDS.filter((b) => boards.includes(b.id)).map((b) => ({ ...b, project: "tap" })), projects: [TAP], prebuilt: async () => undefined, compile, spawn: spawnDevice, wasm: await wasm(), desktop: { js: "globalThis.frame=()=>{}", pak: new Uint8Array() }, language: "en", store: { get: () => null, set() {} }, picture() {}, ...more }); hubs.push(hub);
  await hub.start(); const spy = () => { hub.laptop!.bench = (m) => void heard.push(m); hub.laptop!.preview = (id, width, height) => void shown.push({ id, width, height }); };
  const waits = (d: unknown) => !!d && (d as { state: string }).state !== "stopped" && (d as { asked: number }).asked > 0, all = () => [hub.laptop, ...[...hub.slots.values()].map((s) => s.device)];
  const frames = async (n: number) => { for (let i = 0; i < n; i++) { hub.tick((now += 1000 / 60)); while (all().some(waits)) await Bun.sleep(0); await Bun.sleep(0); } };
  const t = performance.now(); while (all().some((d) => d?.state === "booting") && performance.now() - t < 8000) await Bun.sleep(1); spy(); await frames(4); return { hub, heard, shown, frames };
}
afterAll(() => { for (const h of hubs) { for (const s of h.slots.values()) s.device?.stop(); h.laptop?.stop(); } });

test("a window that opens gets the picture that is there, as large as it is drawn", async () => {
  const { hub, shown, frames } = await make(["tab5", "stopwatch"]); await frames(20); expect(shown).toEqual([]);
  await hub.fromDesktop({ t: "watch", id: "tab5", on: true, pixels: 800 }); await hub.fromDesktop({ t: "watch", id: "stopwatch", on: true, pixels: 100 }); await frames(4);
  expect(shown).toContainEqual({ id: "tab5", width: 1280, height: 720 }); expect(shown.find((x) => x.id === "stopwatch")!.width).toBeLessThan(466);
  shown.length = 0; await frames(6); expect(shown).toEqual([]); // nothing moves, nothing is sent
  await hub.fromDesktop({ t: "watch", id: "tab5", on: false }); hub.power("tab5", false); hub.power("tab5", true); await frames(6); expect(shown).toEqual([]);
}, 20000);
test("the mouse on a window is a finger on the board", async () => {
  const { hub, heard, frames } = await make(["tab5"]); await hub.fromDesktop({ t: "touch", id: "tab5", phase: "down", x: 100, y: 100 }); await frames(3); await hub.fromDesktop({ t: "touch", id: "tab5", phase: "up", x: 100, y: 100 }); await frames(4);
  expect(heard.filter((m) => m.t === "log").map((m) => (m as { text: string }).text)).toEqual(["tapped"]);
}, 20000);
test("a round screen has nothing in its corners", () => {
  const b = BOARDS.find((x) => x.round)!, l = levels(b.width * b.density, b.height * b.density), all = new Uint8Array(total(l)).fill(255).buffer, p = pictureFor(b, all, 9999), px = new Uint32Array(p.rgba); expect(px[0]).toBe(0); expect(px[p.width * (p.height >> 1)]).not.toBe(0); expect(px[p.width >> 1]).not.toBe(0);
});
test("a laptop that stops comes back, but not for ever", async () => {
  const error = console.error; console.error = () => {}; let back = 0; try {
    const { hub, frames } = await make([], { desktop: { js: "let n=0;globalThis.frame=()=>{if(++n>6)throw new Error('on purpose')}", pak: new Uint8Array() }, restarted: () => { back++; } }), first = hub.laptop; expect(hub.laptopError ?? "").toBe("");
    for (let i = 0; i < 400 && !back; i++) { await frames(1); await Bun.sleep(1); } expect(back).toBe(1); expect(hub.laptop).not.toBe(first); for (let i = 0; i < 200 && !hub.laptopError; i++) { await frames(1); await Bun.sleep(1); } expect(hub.laptopError).toContain("on purpose"); expect(back).toBe(1);
  } finally { console.error = error; }
}, 20000);
test("the first run of every app is one plain change away", async () => { const { firstSetting } = await import("../src/desktop/lib/words.ts"); expect(BOARDS.map((b) => b.project).filter((id) => !firstSetting(loadProject(id).files["App.tsx"]!))).toEqual([]); });
