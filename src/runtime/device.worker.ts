// One board: the PocketJS wasm runtime and one guest, in a realm of their own. No DOM, one classic script, so it also runs
// from a Blob in ThreeRT's app. A new program means a new worker, as flashing a board restarts it.
import { createWasmUi } from "pocketjs/platforms/web/wasm-ops.js";
import { canvasRasterizer, installRuntimeGlyphs } from "pocketjs/platforms/web/runtime-glyphs.js";
import { levels, reduce, total, type Level } from "./levels.ts";
import type { BenchBridge, BenchToDesktop, FromDevice, ToDevice } from "../contract.ts";

const realm = globalThis as unknown as Record<string, unknown>;
const post = (message: FromDevice, transfer: Transferable[] = []) => (globalThis as unknown as Worker).postMessage(message, transfer);
const text = (e: unknown) => { const { stack, message } = (e ?? {}) as Error; return (stack && message && !stack.includes(message) ? `${message}\n${stack}` : String(stack ?? e)).slice(0, 6000); }; // Safari leaves the message out of the stack

type Host = Awaited<ReturnType<typeof createWasmUi>>;
let host: Host | undefined, glyphs: { flush(): void } | null = null, hash: bigint | undefined, frames = 0, listening = false, bytes = 0, sizes: Level[] = [];
const lines: string[] = [], inbox: BenchToDesktop[] = [], spare: ArrayBuffer[] = [];
let preview: ReturnType<BenchBridge["takePreview"]>;

// The guest's console goes to the page (the hub drops the copy DevTools sends).
for (const level of ["log", "warn", "error"] as const) {
  const own = console[level].bind(console);
  console[level] = (...args: unknown[]) => { own(...args); post({ t: "log", level, text: args.map((a) => (typeof a === "string" ? a : a instanceof Error ? text(a) : JSON.stringify(a))).join(" ").slice(0, 4000), frame: frames }); };
}
globalThis.addEventListener?.("unhandledrejection", (e) => post({ t: "log", level: "error", text: text((e as PromiseRejectionEvent).reason), frame: frames }));

async function boot(m: Extract<ToDevice, { t: "boot" }>) {
  const t0 = performance.now(), ui = await createWasmUi(m.wasm, { width: m.width, height: m.height, rasterDensity: m.density });
  realm.frame = undefined; realm.__simHz = m.hz;
  realm.__pocketDevtoolsTransport = { send: (line: string) => post({ t: "dev", line }), recv: () => lines.shift() ?? null, listening: () => listening };
  if (m.bench) {
    const bench: BenchBridge = { send: (message) => post({ t: "bench", message }), receive: () => inbox.shift(), takePreview: () => { const p = preview; preview = undefined; return p; } };
    realm.__bench = bench;
  }
  if (m.replay) lines.push(JSON.stringify({ t: "replay", tape: m.replay.tape }));
  ui.boot(m.program.js, {
    pak: m.program.pak, sourceName: "app.js", host: m.host, evaluate: realm.__evaluate, tickHz: m.hz, renderScale: m.density,
    beforeEvaluate(ops: unknown) { glyphs = typeof OffscreenCanvas === "function" ? installRuntimeGlyphs(ops, { rasterize: canvasRasterizer({}) }) : null; },
    afterFrame() { glyphs?.flush(); },
  });
  if (m.replay) { for (let i = 0; i < m.replay.pauseAt; i++) { ui.advance({ buttons: 0 }); frames++; } if (m.replay.pauseAt) lines.push(JSON.stringify({ t: "pause" })); }
  sizes = levels(m.width * m.density, m.height * m.density); bytes = total(sizes); host = ui; post({ t: "ready", ms: performance.now() - t0 });
}
function turn(m: Extract<ToDevice, { t: "turn" }>) {
  if (!host) return;
  const t0 = performance.now();
  for (let i = 0; i < m.turns; i++) { host.advance(i ? { buttons: m.facts.buttons, contacts: m.facts.contacts, pointer: m.facts.pointer } : m.facts); frames++; }
  const now = host.drawHash() as bigint, memory = (host.exports as { memory: WebAssembly.Memory }).memory.buffer.byteLength, cursor = ["auto", "default", "pointer", "text", "not-allowed"][host.hoverCursor()] ?? "default";
  if (now === hash) { post({ t: "turn", ms: performance.now() - t0, frame: frames, cursor, memory }); return; }
  hash = now; const px = host.present() as Uint8Array, out = spare.pop() ?? new ArrayBuffer(bytes); new Uint8Array(out).set(px); reduce(out, sizes);
  post({ t: "turn", pixels: out, ms: performance.now() - t0, frame: frames, cursor, memory }, [out]);
}
let phase: "boot" | "frame" = "boot";
globalThis.addEventListener("message", async (e) => {
  const m = (e as MessageEvent<ToDevice>).data;
  try {
    if (m.t === "boot") { phase = "boot"; await boot(m); phase = "frame"; }
    else if (m.t === "turn") turn(m);
    else if (m.t === "buffer") { if (m.buffer.byteLength === bytes && spare.length < 3) spare.push(m.buffer); }
    else if (m.t === "dev") lines.push(m.line);
    else if (m.t === "listen") listening = m.on;
    else if (m.t === "bench") inbox.push(m.message);
    else if (m.t === "preview") { const w = pot(m.width), h = pot(m.height), rgba = new Uint8Array(w * h * 4), src = new Uint8Array(m.rgba); for (let y = 0; y < m.height; y++) rgba.set(src.subarray(y * m.width * 4, (y + 1) * m.width * 4), y * w * 4); preview = { id: m.id, width: m.width, height: m.height, textureWidth: w, textureHeight: h, rgba }; }
  } catch (error) { host = undefined; post({ t: "failed", phase, message: text(error) }); }
});
const pot = (n: number) => { let p = 8; while (p < n) p *= 2; return p; };
