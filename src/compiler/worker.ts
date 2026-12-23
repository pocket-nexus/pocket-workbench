// The compiler in the page: a worker that keeps the framework, the fonts and the glyphs it has drawn.
import { gunzipSync } from "fflate";
import type { CompileRequest, CompileResult } from "../contract.ts";
import { createCompiler } from "./compile.ts";

let base = ""; const get = async (path: string) => { const r = await fetch(base + path); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.arrayBuffer(); };
const compile = createCompiler({
  font: (face) => get(`fonts/${face}`),
  // Pictures come as width, height and rgba, so that no canvas changes them.
  async image(project, name, density) { let b: ArrayBuffer; try { b = await get(`images/${project}/${name}.${density}x.rgba.gz`); } catch { return undefined; } const x = gunzipSync(new Uint8Array(b)), v = new DataView(x.buffer, x.byteOffset); return { width: v.getUint16(0, true), height: v.getUint16(2, true), rgba: x.slice(4) }; },
  async raw(project, file, density) { return gunzipSync(new Uint8Array(await get(`raw/${project}/${file.replace(/[^\w.-]/g, "_")}.${density}x.gz`))); },
  async runtime() { const [js, literals] = await Promise.all([get("framework.js"), get("framework.json")]); return { js: new TextDecoder().decode(js), literals: JSON.parse(new TextDecoder().decode(literals)) }; },
});
globalThis.addEventListener("message", async (e) => {
  const m = (e as MessageEvent<{ base: string } | CompileRequest>).data; if ("base" in m) { base = m.base; return; }
  const { guest: _, ...result } = await compile(m.project, m.board), out: CompileResult = { id: m.id, ...result };
  (globalThis as unknown as Worker).postMessage(out, out.program ? [out.program.pak.buffer as ArrayBuffer] : []);
});
