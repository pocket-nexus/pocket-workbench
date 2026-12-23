// Runs small projects in the real worker, with a clock of its own.
import { readdirSync, readFileSync } from "node:fs";
import { BOARDS } from "../../src/boards.ts";
import { LAPTOP, type BenchToDesktop, type BoardId, type Project } from "../../src/contract.ts";
import { Device } from "../../src/runtime/device.ts";
import { Hub } from "../../src/runtime/hub.ts";
import { compile, spawnDevice, wasm } from "../../tools/assets.ts";

export const project = (id: string, files: Record<string, string>): Project => ({ id, title: id, boards: [], files });
const busy = (d: Device | undefined) => !!d && d.state !== "stopped" && (d as unknown as { asked: number }).asked > 0;

/** A project as the laptop's desktop: gets keys and the mouse, answers through its console. */
export async function laptop(files: Record<string, string>) {
  const built = await compile(project("laptop", files), LAPTOP), logs: string[] = []; if (!built.program || built.diagnostics.length) throw new Error(JSON.stringify(built.diagnostics));
  const device = new Device({ spawn: spawnDevice, wasm: await wasm(), program: built.program, board: LAPTOP }, { picture: () => { pictures++; }, failed: (phase, message) => logs.push(`${phase} ${message}`), log: (_, text) => logs.push(text) }); let now = 0, pictures = 0;
  const frames = async (n = 1) => { for (let i = 0; i < n; i++) { device.tick((now += 1000 / 60)); while (busy(device)) await Bun.sleep(0); } }; while (device.state === "booting") await Bun.sleep(1); await frames(2);
  return { device, logs, frames, pictures: () => pictures, async key(key: string) { device.type({ kind: "key", key, pressed: true, repeat: false }); await frames(); device.type({ kind: "key", key, pressed: false, repeat: false }); await frames(); } };
}

/** A bench of one board, and a desktop that is only this function's caller. */
export async function bench(id: BoardId, app: Project) {
  const board = { ...BOARDS.find((b) => b.id === id)!, project: app.id }, heard: BenchToDesktop[] = []; let now = 0, listener: ((m: BenchToDesktop) => void) | undefined;
  const hub = new Hub({ boards: [board], projects: [app], prebuilt: async () => undefined, compile, spawn: spawnDevice, wasm: await wasm(), desktop: { js: "globalThis.frame=()=>{}", pak: new Uint8Array() }, language: "en", store: { get: () => null, set: () => {} }, picture: () => {} });
  await hub.start(); hub.laptop!.bench = (m) => { heard.push(m); listener?.(m); };
  const device = () => hub.slots.get(id)!.device, frames = async (n = 1) => { for (let i = 0; i < n; i++) { hub.tick((now += 1000 / 60)); while (busy(device()) || busy(hub.laptop)) await Bun.sleep(0); await Bun.sleep(0); } };
  await frames(2); return { hub, heard, frames, device, listen: (f: typeof listener) => { listener = f; } };
}

const read = (path: string) => readFileSync(new URL(`../../src/${path}`, import.meta.url), "utf8");
const parts = () => Object.fromEntries(["code", "debug"].flatMap((d) => readdirSync(new URL(`../../src/desktop/${d}`, import.meta.url)).map((f) => `desktop/${d}/${f}`)).concat("desktop/parts.ts", "contract.ts").map((path) => [path, read(path)]));
/** One part of the desktop's windows in the top left corner. `use`: its imports and signals; `jsx`: the part, which takes `{...host}`. */
export async function part(use: string, jsx: string, size = { width: 500, height: 300 }) {
  const app = await laptop({ ...parts(), "main.tsx": `
import { mount } from "@pocketjs/framework/solid"; import { onFrame } from "@pocketjs/framework/solid/lifecycle"; import { onScroll, onTextEvent, pointer } from "@pocketjs/framework/input";
import type { PartHandle } from "./desktop/parts.ts";
${use}
const c = "#808080", colors = { ground: "#ffffff", text: "#000000", muted: c, line: c, accent: "#0000ff", onAccent: c, selection: "#c0d0ff", currentLine: "#f0f0f0", caret: "#000000", gutter: c, gutterText: c, error: "#ff0000", warning: c, good: c, syntax: { keyword: c, string: c, number: c, comment: c, tag: c, attribute: c, type: c, call: c, punctuation: c } };
let part: PartHandle, down = 0, clicks = 0, turn = 0, at = -99, shift = false, last = { x: 0, y: 0 };
const host = { width: ${size.width}, height: ${size.height}, colors, handle: (h: PartHandle) => { part = h; h.focus?.(true); } };
function App() {
  onTextEvent((e) => { if (e.kind === "key" && e.key.endsWith("Shift")) shift = e.pressed; part.key!(e); return true; }); onScroll((e) => { part.wheel!(e.dx, e.dy); return true; });
  onFrame(() => {
    turn++; const p = pointer(); if (!p) return; const moved = p.x !== last.x || p.y !== last.y; last = { x: p.x, y: p.y };
    if (p.buttons && !down) { clicks = turn - at < 20 ? clicks + 1 : 1; at = turn; } const kind = p.buttons ? (down ? "move" : "down") : down ? "up" : "hover"; down = p.buttons;
    if (moved || kind === "down" || kind === "up") part.pointer!(kind, p.x, p.y, { clicks, shift, right: false });
  });
  return ${jsx};
}
mount(() => <App />);` });
  const { device, frames } = app, mouse = async (x: number, y: number, buttons: number) => { device.pointer(x, y, buttons); await frames(); };
  return {
    ...app, heard: () => app.logs.splice(0),
    async type(text: string) { for (const character of text) { device.type({ kind: "commit", text: character }); await frames(); } },
    async click(x: number, y: number, times = 1) { await frames(25); for (let i = 0; i < times; i++) { await mouse(x, y, 1); await mouse(x, y, 0); } },
    async hover(x: number, y: number) { await mouse(x, y, 0); },
    async drag(x: number, y: number, toX: number, toY: number) { await frames(25); await mouse(x, y, 1); await mouse((x + toX) / 2, (y + toY) / 2, 1); await mouse(toX, toY, 1); await mouse(toX, toY, 0); },
  };
}
