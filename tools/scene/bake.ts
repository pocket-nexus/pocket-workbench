#!/usr/bin/env bun
// Builds what the page loads for the bench: assets/bench.glb (geometry the camera can see, merged by material, with a second
// set of UVs), assets/light-*.webp (daylight, the lamp and openness, path traced) and assets/room.hdr (what surfaces mirror).
//
//   bun tools/scene/bake.ts <folder with the original models and textures> [--samples 400] [--size 2048] [--draft]
//
// The originals are not in the repository (NOTICE.md lists them with their sources). Needs cargo for the path tracer.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { Document, NodeIO, type Material as GltfMaterial, type Node as GltfNode, type Texture } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { Matrix3, Matrix4, Vector3, type Mesh, type Object3D } from "three";
import * as watlas from "watlas";
import { DEVICE_IDS, FOCUS } from "../../src/scene/places.ts";
import { ROOT } from "../paths.ts";
import { readHdr, reduceHdr, writeHdr } from "./hdr.ts";
import { lampLight, model } from "./model.ts";
import type { Material } from "./materials.ts";

const args = Bun.argv.slice(2), from = args[0]!, flag = (f: string, d: number) => { const i = args.indexOf(f); return i < 0 ? d : Number(args[i + 1]); }, draft = args.includes("--draft");
const SAMPLES = flag("--samples", draft ? 36 : 400), SIZE = flag("--size", draft ? 1024 : 2048), OUT = join(ROOT, "assets"), WORK = join(ROOT, ".build/bake"); mkdirSync(WORK, { recursive: true });
/** Physical light times this is what the page shows as 1 (the film's exposure, EV 8.1). */
const EXPOSURE = 1 / 329, ROOM_TURN = flag("--turn", 30), RANGE = 6;
const t0 = performance.now(), say = (...x: unknown[]) => console.log(`${((performance.now() - t0) / 1000).toFixed(1)} s`, ...x);

// ---- pieces: triangles of one material that stay together ----
interface Piece { node: string; material: string; pos: number[]; nor: number[]; uv: number[]; idx: number[]; atlas: "table" | "things"; density: number; push?: number[]; keep?: boolean; uv2?: Float32Array }
const pieces = new Map<string, Piece>(), albedo = new Map<string, number[]>(), sources = new Map<string, Material | { gltf: GltfMaterial; file: string }>();
const piece = (node: string, material: string, atlas: Piece["atlas"], density: number, part = "") => { const key = `${node}|${material}|${atlas}|${density}|${part}`; let p = pieces.get(key); if (!p) pieces.set(key, (p = { node, material, pos: [], nor: [], uv: [], idx: [], atlas, density })); return p; };
const { root, table, props } = model(), v = new Vector3(), n = new Vector3(), e1 = new Vector3(), e2 = new Vector3();
/** The page shows small boards larger, so they get more texels a millimetre. */
const FINE: Record<string, number> = { atoms3: 2, atoms3r: 2, sticks3: 1.8, stopwatch: 1.5, mosaicox: 1.5, corep4x: 1.4 };
function take(object: Object3D, atlas: Piece["atlas"], density: (name: string, device: string) => number) {
  object.traverse((o) => {
    const mesh = o as Mesh; if (!mesh.isMesh) return; let up: Object3D | null = mesh; while (up && !(up.name in FINE)) up = up.parent; const m = mesh.material as Material, g = mesh.geometry, P = g.getAttribute("position"), N = g.getAttribute("normal"), U = g.getAttribute("uv"), I = g.index, count = I ? I.count : P.count, turn = new Matrix3().getNormalMatrix(mesh.matrixWorld);
    sources.set(m.name, m); albedo.set(m.name, (m as { average?: number[] }).average ?? (m.metalness ? m.color.toArray().map((x) => x * 0.8) : m.color.toArray()));
    const node = (mesh.userData.node as string | undefined) ?? "", p = piece(node, m.name, atlas, density(m.name, up?.name ?? "")), planar = m.userData.repeat, seen = new Map<string, number>();
    if (mesh.userData.push) p.push = new Vector3(...(mesh.userData.push as [number, number, number])).transformDirection(mesh.matrixWorld).toArray();
    for (let i = 0; i < count; i += 3) {
      const t = [0, 1, 2].map((k) => (I ? I.getX(i + k) : i + k)); let axis = 0;
      // Wood grain is laid on by the face's direction in the block's own frame.
      if (planar) { v.fromBufferAttribute(P, t[0]!); e1.fromBufferAttribute(P, t[1]!).sub(v); e2.fromBufferAttribute(P, t[2]!).sub(v); n.crossVectors(e1, e2); const a = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)]; axis = a.indexOf(Math.max(...a)); }
      for (const j of t) {
        const key = `${j}|${axis}`; let k = seen.get(key);
        if (k === undefined) {
          k = p.pos.length / 3; seen.set(key, k); v.fromBufferAttribute(P, j);
          if (planar) { let [a, b] = axis === 0 ? [v.z, v.y] : axis === 1 ? [v.x, v.z] : [v.x, v.y]; if (m.userData.turn) [a, b] = [b, a]; const off = mesh.matrixWorld.elements[12]! * 3.7; p.uv.push(a! / planar + off, b! / planar + off * 0.61); } else p.uv.push(U ? U.getX(j) : 0, U ? 1 - U.getY(j) : 0);
          p.pos.push(...v.applyMatrix4(mesh.matrixWorld).toArray()); p.nor.push(...n.fromBufferAttribute(N, j).applyMatrix3(turn).normalize().toArray());
        }
        p.idx.push(k);
      }
    }
  });
}
take(table, "table", () => 1); take(root, "things", (name, device) => (FINE[device] ?? 1) * (/^(alu|lt_|legends|cable)/.test(name) ? 0.5 : /^(inside|steel|pin|usba|tongue)/.test(name) ? 0.6 : 1));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS); await MeshoptDecoder.ready; await MeshoptEncoder.ready;
for (const prop of props) {
  const doc = await io.read(join(from, `${prop.file}.glb`));
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh || (prop.nodes && !prop.nodes.includes(node.getName()))) continue; const world = prop.matrix.clone().multiply(new Matrix4().fromArray(node.getWorldMatrix())), turn = new Matrix3().getNormalMatrix(world);
    for (const prim of mesh.listPrimitives()) {
      const m = prim.getMaterial()!; if (m.getAlphaMode() === "BLEND") continue; const name = m.getName(), P = prim.getAttribute("POSITION")!, N = prim.getAttribute("NORMAL")!, U = prim.getAttribute("TEXCOORD_0")!, I = prim.getIndices(), p = piece("", name, "things", 0.3, prop.file), base = p.pos.length / 3, e: [number, number, number] = [0, 0, 0], u: [number, number] = [0, 0]; p.keep = /plant/.test(name);
      sources.set(name, { gltf: m, file: prop.file }); if (!albedo.has(name)) { const s = await sharp(m.getBaseColorTexture()!.getImage()!).stats(); albedo.set(name, s.channels.slice(0, 3).map((c) => ((c.mean / 255) ** 2.2))); }
      for (let i = 0; i < P.getCount(); i++) { P.getElement(i, e); p.pos.push(...v.set(...e).applyMatrix4(world).toArray()); N.getElement(i, e); p.nor.push(...n.set(...e).applyMatrix3(turn).normalize().toArray()); U.getElement(i, u); p.uv.push(...u); }
      for (let i = 0; i < (I ? I.getCount() : P.getCount()); i++) p.idx.push(base + (I ? I.getScalar(i) : i));
    }
  }
}
const all = [...pieces.values()], tris = all.reduce((s, p) => s + p.idx.length / 3, 0); say(all.length, "pieces", tris, "triangles");

// ---- the path tracer ----
const soup = new Float32Array(tris * 9), soupN = new Float32Array(tris * 9), of = new Uint32Array(tris), names = [...albedo.keys()]; { let t = 0; for (const p of all) for (let i = 0; i < p.idx.length; i += 3, t++) { of[t] = names.indexOf(p.material); for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) { soup[t * 9 + k * 3 + c] = p.pos[p.idx[i + k]! * 3 + c]!; soupN[t * 9 + k * 3 + c] = p.nor[p.idx[i + k]! * 3 + c]!; } } }
const build = Bun.spawnSync(["cargo", "build", "--release", "--manifest-path", join(import.meta.dir, "light/Cargo.toml")]); if (!build.success) throw new Error(build.stderr.toString());
async function trace(task: "see" | "light", arrays: (Float32Array | Uint32Array)[]): Promise<ArrayBuffer> {
  const parts = arrays.flatMap((a) => [new Uint32Array([a.length]), a]); await Bun.write(join(WORK, `${task}.in`), new Blob(parts as BlobPart[]));
  const run = Bun.spawn([join(import.meta.dir, "light/target/release/bench-light"), task, join(WORK, `${task}.in`), join(WORK, `${task}.out`)], { stderr: "inherit" }); if (await run.exited) throw new Error(`bench-light ${task} failed`); return Bun.file(join(WORK, `${task}.out`)).arrayBuffer();
}
// ---- what no camera of the page can see goes ----
const eyes: number[] = [], look = (at: readonly number[], dist: number, steps: number) => { for (let a = -88; a <= 88; a += steps) for (let el = 4; el < 88; el += steps * 0.7) eyes.push(at[0]! / 1000 + (dist / 1000) * Math.sin((a * Math.PI) / 180) * Math.cos((el * Math.PI) / 180), at[1]! / 1000 + (dist / 1000) * Math.sin((el * Math.PI) / 180), at[2]! / 1000 + (dist / 1000) * Math.cos((a * Math.PI) / 180) * Math.cos((el * Math.PI) / 180)); };
look([0, 30, -40], 1150, 11); look([0, 30, -40], 700, 16); for (const id of [...DEVICE_IDS, "laptop"] as const) look(FOCUS[id].at, 190, 16);
const seen = new Uint8Array(await trace("see", [soup, new Float32Array(eyes)])); let kept = 0; { let t = 0; for (const p of all) { const idx: number[] = []; for (let i = 0; i < p.idx.length; i += 3, t++) if (seen[t] || p.keep) idx.push(p.idx[i]!, p.idx[i + 1]!, p.idx[i + 2]!); const map = new Map<number, number>(), pos: number[] = [], nor: number[] = [], uv: number[] = []; p.idx = idx.map((i) => { let k = map.get(i); if (k === undefined) { map.set(i, (k = map.size)); pos.push(p.pos[i * 3]!, p.pos[i * 3 + 1]!, p.pos[i * 3 + 2]!); nor.push(p.nor[i * 3]!, p.nor[i * 3 + 1]!, p.nor[i * 3 + 2]!); uv.push(p.uv[i * 2]!, p.uv[i * 2 + 1]!); } return k; }); Object.assign(p, { pos, nor, uv }); kept += idx.length / 3; } }
say("visible from", eyes.length / 3, "places:", kept, "triangles");

// ---- second UVs ----
await watlas.Initialize(); const things = all.filter((p) => p.atlas === "things" && p.idx.length && !/\.screen$/.test(p.node)), atlas = new (watlas.Atlas as unknown as { new (): watlas.Atlas })();
for (const p of things) atlas.addMesh({ vertexPositionData: new Float32Array(p.pos.map((x) => x * 1000 * p.density)), vertexCount: p.pos.length / 3, vertexPositionStride: 12, vertexNormalData: new Float32Array(p.nor), vertexNormalStride: 12, indexData: new Uint32Array(p.idx), indexCount: p.idx.length });
atlas.generate({ normalDeviationWeight: 2, normalSeamWeight: 4, maxIterations: 1, maxCost: 4 }, { resolution: SIZE, padding: 2, bilinear: true, bruteForce: false, rotateCharts: true, rotateChartsToAxis: true });
const [AW, AH] = [atlas.width, atlas.height], fill = new Float32Array(atlas.atlasCount); atlas.getUtilization(fill); say("atlas", AW, AH, "x", atlas.atlasCount, "charts", atlas.chartCount, "texels a mm", atlas.texelsPerUnit.toFixed(2), "used", fill[0]!.toFixed(2)); if (atlas.atlasCount !== 1) throw new Error("the light map does not fit one picture");
things.forEach((p, i) => { const m = atlas.getMesh(i), index = new Uint32Array(m.indexCount); m.getIndexArray(index); const pos: number[] = [], nor: number[] = [], uv: number[] = [], uv2 = new Float32Array(m.vertexCount * 2); for (let k = 0; k < m.vertexCount; k++) { const x = m.getVertex(k), r = x.xref; pos.push(p.pos[r * 3]!, p.pos[r * 3 + 1]!, p.pos[r * 3 + 2]!); nor.push(p.nor[r * 3]!, p.nor[r * 3 + 1]!, p.nor[r * 3 + 2]!); uv.push(p.uv[r * 2]!, p.uv[r * 2 + 1]!); uv2[k * 2] = x.uv[0] / AW; uv2[k * 2 + 1] = x.uv[1] / AH; } Object.assign(p, { pos, nor, uv, uv2, idx: [...index] }); });
// Densities no longer matter: what shares a node and a material becomes one draw.
{ const one = new Map<string, Piece>(); for (const p of things) { const key = `${p.node}|${p.material}`, q = one.get(key); if (!q) { one.set(key, p); continue; } const base = q.pos.length / 3; for (const k of ["pos", "nor", "uv"] as const) for (const x of p[k]) q[k].push(x); for (const i of p.idx) q.idx.push(base + i); const uv2 = new Float32Array(q.uv2!.length + p.uv2!.length); uv2.set(q.uv2!); uv2.set(p.uv2!, q.uv2!.length); q.uv2 = uv2; p.idx = []; } things.splice(0, things.length, ...one.values()); }
// The table seen from above; its edge walls share the rim's light.
const TW = SIZE, TH = SIZE / 2, X0 = -0.852, Z0 = -0.442, W = 1.704, H = 0.764; for (const p of all) if (p.atlas === "table") { p.uv2 = new Float32Array((p.pos.length / 3) * 2); for (let i = 0; i < p.pos.length / 3; i++) { p.uv2[i * 2] = (p.pos[i * 3]! - X0) / W; p.uv2[i * 2 + 1] = (p.pos[i * 3 + 2]! - Z0) / H; } }

// ---- points to light: the middle of every texel ----
interface Sheet { w: number; h: number; at: Int32Array; pieces: Piece[] }
const points: number[] = []; const sheets: Sheet[] = [{ w: TW, h: TH, at: new Int32Array(TW * TH).fill(-1), pieces: all.filter((p) => p.atlas === "table") }, { w: AW, h: AH, at: new Int32Array(AW * AH).fill(-1), pieces: things }];
for (const s of sheets) {
  const inside = new Float32Array(s.w * s.h).fill(-9);
  // The mat lies on the table and hides it: its texels come last and count from its edge on.
  for (const p of s.pieces.slice().sort((a, b) => +(a.material === "mat") - +(b.material === "mat"))) for (let i = 0, over = p.material === "mat" ? 1e6 : 0; i < p.idx.length; i += 3) {
    const t = [p.idx[i]!, p.idx[i + 1]!, p.idx[i + 2]!], x = t.map((k) => p.uv2![k * 2]! * s.w), y = t.map((k) => p.uv2![k * 2 + 1]! * s.h), a = (x[1]! - x[0]!) * (y[2]! - y[0]!) - (x[2]! - x[0]!) * (y[1]! - y[0]!); if (Math.abs(a) < 1e-9) continue;
    const P = t.map((k) => new Vector3(p.pos[k * 3]!, p.pos[k * 3 + 1]!, p.pos[k * 3 + 2]!)), g = e1.subVectors(P[1]!, P[0]!).clone().cross(e2.subVectors(P[2]!, P[0]!)).normalize(); if (p.atlas === "table" && g.y < 0.05) continue;
    const L = [Math.hypot(x[2]! - x[1]!, y[2]! - y[1]!), Math.hypot(x[0]! - x[2]!, y[0]! - y[2]!), Math.hypot(x[1]! - x[0]!, y[1]! - y[0]!)];
    for (let yy = Math.max(0, Math.floor(Math.min(...y) - 1)); yy <= Math.min(s.h - 1, Math.ceil(Math.max(...y) + 1)); yy++) for (let xx = Math.max(0, Math.floor(Math.min(...x) - 1)); xx <= Math.min(s.w - 1, Math.ceil(Math.max(...x) + 1)); xx++) {
      const qx = xx + 0.5, qy = yy + 0.5; let b = [((x[1]! - qx) * (y[2]! - qy) - (x[2]! - qx) * (y[1]! - qy)) / a, ((x[2]! - qx) * (y[0]! - qy) - (x[0]! - qx) * (y[2]! - qy)) / a, 0]; b[2] = 1 - b[0]! - b[1]!;
      // How far inside, in texels: a texel whose middle lies just outside still colours the edge.
      const d = Math.min(...b.map((w, k) => (w * Math.abs(a)) / (L[k]! || 1))), o = yy * s.w + xx, rank = d < 0 ? d : d + over; if (d < -0.95 || rank <= inside[o]!) continue; if (d < 0) { b = b.map((w) => Math.max(w, 0)); const sum = b[0]! + b[1]! + b[2]!; b = b.map((w) => w / sum); }
      const mix = (f: (k: number) => number) => b[0]! * f(0) + b[1]! * f(1) + b[2]! * f(2), N = t.map((k) => [p.nor[k * 3]!, p.nor[k * 3 + 1]!, p.nor[k * 3 + 2]!]); if (s.at[o]! < 0) { s.at[o] = points.length / 9; points.push(0, 0, 0, 0, 0, 0, 0, 0, 0); } inside[o] = rank; const at = s.at[o]! * 9;
      n.set(mix((k) => N[k]![0]!), mix((k) => N[k]![1]!), mix((k) => N[k]![2]!)).normalize(); [mix((k) => P[k]!.x), mix((k) => P[k]!.y), mix((k) => P[k]!.z), n.x, n.y, n.z, g.x, g.y, g.z].forEach((z, k) => (points[at + k] = z));
    }
  }
}
say(points.length / 9, "points,", SAMPLES, "samples each");
// ---- light: the room (HDRI), a tall window at the left, a large soft panel above, the desk lamp ----
const hdr = readHdr(new Uint8Array(await Bun.file(join(from, "carpentry_shop_02.hdr")).arrayBuffer())), sky = reduceHdr(hdr, 256, ROOM_TURN, 130 * EXPOSURE);
const panel = (at: number[], to: number[], w: number, h: number, glow: number[]) => { const A = new Vector3(...at), z = new Vector3(...to).sub(A).normalize(), x = new Vector3().crossVectors(new Vector3(0, 1, 0), z).normalize(), y = new Vector3().crossVectors(z, x); return [A, x.multiplyScalar(w / 2), y.multiplyScalar(h / 2)].flatMap((q) => q.toArray()).concat(glow.map((g) => g * EXPOSURE)); };
const panels = [panel([-1.25, 0.95, -0.35], [0, 0, 0.02], 0.85, 1.2, [0.8, 0.9, 1].map((c) => c * 3300)), panel([0.05, 1.5, 0.42], [0, 0, 0.05], 1.3, 0.7, [1, 0.97, 0.93].map((c) => c * 520))];
const l = lampLight(), DEG = Math.PI / 180, lamp = [...l.at.toArray(), ...l.dir.toArray(), ...[1, 0.74, 0.46].map((c) => c * 900 * EXPOSURE), Math.cos(58 * DEG), Math.cos(58 * 0.25 * DEG), 0.03];
const lit = new Float32Array(await trace("light", [soup, soupN, of, new Float32Array(names.flatMap((k) => albedo.get(k)!)), new Uint32Array([sky.width, sky.height, SAMPLES]), sky.rgb, new Float32Array(panels.flat()), new Float32Array(lamp), new Float32Array(points)])); say("lit");

// ---- pictures: square roots of the light over RANGE, smoothed where the surface is smooth ----
const files = ["table", "things"]; let above = new Float32Array();
for (const [i, s] of sheets.entries()) {
  let cur = new Float32Array(s.w * s.h * 7); for (let o = 0; o < s.at.length; o++) if (s.at[o]! >= 0) cur.set(lit.subarray(s.at[o]! * 7, s.at[o]! * 7 + 7), o * 7);
  const P = (o: number, k: number) => points[s.at[o]! * 9 + k]!;
  for (let pass = 0; pass < 2; pass++) { const next = cur.slice(), step = pass + 1, reach = (0.004 * 2048) / SIZE; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const o = y * s.w + x; if (s.at[o]! < 0) continue; const sum = new Float64Array(7); let ws = 0; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const X = x + k * step, Y = y + j * step; if (X < 0 || Y < 0 || X >= s.w || Y >= s.h) continue; const q = Y * s.w + X; if (s.at[q]! < 0) continue; const d = Math.hypot(P(o, 0) - P(q, 0), P(o, 1) - P(q, 1), P(o, 2) - P(q, 2)); if (d > reach * step) continue; const c = Math.max(0, P(o, 3) * P(q, 3) + P(o, 4) * P(q, 4) + P(o, 5) * P(q, 5)) ** 24, a = cur[o * 7 + 1]! + 0.02, w = (j ? 0.5 : 1) * (k ? 0.5 : 1) * c * Math.exp(-(((cur[q * 7 + 1]! - cur[o * 7 + 1]!) / a) ** 2) * 60); ws += w; for (let z = 0; z < 7; z++) sum[z]! += w * cur[q * 7 + z]!; } if (ws) for (let z = 0; z < 7; z++) next[o * 7 + z] = sum[z]! / ws; } cur = next; }
  // Colours run out over the gaps between charts, so that filtering and smaller mip levels stay clean.
  const known = Uint8Array.from(s.at, (x) => +(x >= 0)); let front = [...known.keys()].filter((o) => known[o]);
  while (front.length) { const add = new Map<number, number[]>(); for (const o of front) { const x = o % s.w; for (const q of [x > 0 ? o - 1 : -1, x < s.w - 1 ? o + 1 : -1, o - s.w, o + s.w]) if (q >= 0 && q < known.length && !known[q]) { const a = add.get(q); if (a) a.push(o); else add.set(q, [o]); } } for (const [q, near] of add) { for (let z = 0; z < 7; z++) cur[q * 7 + z] = near.reduce((t, o) => t + cur[o * 7 + z]!, 0) / near.length; known[q] = 1; } front = [...add.keys()]; }
  if (!i) above = cur; const day = new Uint8Array(s.w * s.h * 3), night = day.slice(), open = new Uint8Array(s.w * s.h), code = (x: number) => Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, x) / RANGE))); let top = 0; for (let o = 0; o < s.w * s.h; o++) { for (let c = 0; c < 3; c++) { day[o * 3 + c] = code(cur[o * 7 + c]!); night[o * 3 + c] = code(cur[o * 7 + 3 + c]!); top = Math.max(top, cur[o * 7 + c]!, cur[o * 7 + 3 + c]!); } open[o] = Math.round(255 * Math.min(1, cur[o * 7 + 6]!)); }
  const save = (d: Uint8Array, channels: 1 | 3, name: string, quality: number) => sharp(d, { raw: { width: s.w, height: s.h, channels } }).webp({ quality, smartSubsample: true, effort: 6 }).toFile(join(OUT, name)); const sizes = [await save(day, 3, `light-${files[i]}-day.webp`, 90), await save(night, 3, `light-${files[i]}-lamp.webp`, 86), await sharp(open, { raw: { width: s.w, height: s.h, channels: 1 } }).resize(s.w >> 1, s.h >> 1).webp({ quality: 80, effort: 6 }).toFile(join(OUT, `light-${files[i]}-open.webp`))].map((r) => r.size); say(files[i], "brightest", top.toFixed(2), "bytes", sizes.join(" "));
}
// What surfaces mirror: the room with both panels in it and the lit table below, as seen from where most of the metal stands.
const room = reduceHdr(hdr, 1024, ROOM_TURN, 130 * EXPOSURE), back = reduceHdr(hdr, hdr.width, ROOM_TURN, 130 * EXPOSURE), eye = new Vector3(-0.08, 0.06, -0.33), shown = (name: string) => albedo.get(name)!;
for (let y = 0; y < room.height; y++) for (let x = 0; x < room.width; x++) {
  const th = ((y + 0.5) / room.height) * Math.PI, ph = ((x + 0.5) / room.width - 0.5) * 2 * Math.PI, d = new Vector3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)), o = (y * room.width + x) * 3;
  for (const q of panels) { const [A, U, V] = [0, 3, 6].map((k) => new Vector3(q[k], q[k + 1], q[k + 2])) as [Vector3, Vector3, Vector3], N = new Vector3().crossVectors(U, V).normalize(), c = d.dot(N); if (c >= 0) continue; const at = d.clone().multiplyScalar(A.clone().sub(eye).dot(N) / c).add(eye).sub(A), a = Math.abs(at.dot(U) / U.lengthSq()), b = Math.abs(at.dot(V) / V.lengthSq()); const edge = (t: number) => Math.min(1, Math.max(0, (1.02 - t) / 0.05)); for (let k = 0; k < 3; k++) room.rgb[o + k]! += q[9 + k]! * edge(a) * edge(b); }
  if (d.y > -0.02) continue; const t = -eye.y / d.y, X = eye.x + d.x * t, Z = eye.z + d.z * t, u = Math.floor(((X - X0) / W) * TW), w = Math.floor(((Z - Z0) / H) * TH); if (u < 0 || w < 0 || u >= TW || w >= TH) continue;
  const at = (w * TW + u) * 7, c = shown(Math.abs(X) < 0.45 && Math.abs(Z) < 0.225 ? "mat" : "kitchen_wood"); for (let k = 0; k < 3; k++) room.rgb[o + k] = c[k]! * (above[at + k]! + above[at + 3 + k]!);
}
// Behind the bench: the same room, out of focus.
{ const px = new Uint8Array(back.width * back.height * 3); for (let i = 0; i < px.length; i++) { const v = Math.min(1, back.rgb[i]!); px[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); } await sharp(px, { raw: { width: back.width, height: back.height, channels: 3 } }).blur(3).resize(2048).webp({ quality: 88 }).toFile(join(OUT, "room.webp")); }
await Bun.write(join(OUT, "room.hdr"), writeHdr(room));

// ---- bench.glb ----
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene("bench"), webp = doc.createExtension(EXTTextureWebP).setRequired(true); void webp;
const textures = new Map<string, Texture>(), texture = async (name: string, image: () => Promise<Uint8Array>) => { let t = textures.get(name); if (!t) textures.set(name, (t = doc.createTexture(name).setMimeType("image/webp").setImage(await image()))); return t; };
const small = (bytes: Uint8Array | string, size: number, q: number) => sharp(bytes).resize(size, undefined, { fit: "inside" }).webp({ quality: q, smartSubsample: true }).toBuffer().then((b) => new Uint8Array(b)), glsl = new Map<string, GltfMaterial>();
async function material(name: string): Promise<GltfMaterial> {
  let m = glsl.get(name); if (m) return m; const s = sources.get(name)!; glsl.set(name, (m = doc.createMaterial(name)));
  if ("gltf" in s) {
    const g = s.gltf, tex = (t: Texture | null, size: number, q: number) => (t ? texture(`${s.file}_${t.getName()}`, () => small(t.getImage()!, size, q)) : Promise.resolve(null));
    m.setBaseColorTexture(await tex(g.getBaseColorTexture(), 768, 82)).setNormalTexture(await tex(g.getNormalTexture(), 768, 84)).setMetallicRoughnessTexture(await tex(g.getMetallicRoughnessTexture(), 512, 80)).setMetallicFactor(g.getMetallicFactor()).setRoughnessFactor(g.getRoughnessFactor()).setDoubleSided(/plant/.test(name)).setExtras({ kind: "picture" }); return m;
  }
  const f = s.userData; m.setBaseColorFactor([...s.color.toArray(), 1] as [number, number, number, number]).setRoughnessFactor(s.roughness).setMetallicFactor(s.metalness).setExtras({ kind: f.kind, ...(f.grain && { grain: f.grain, amp: f.amp }) });
  const jpg = (w: string) => join(from, w.replace(".webp", w.startsWith("keys") ? ".png" : ".jpg")); if (f.map) m.setBaseColorTexture(await texture(f.map, () => small(jpg(f.map!), 2048, 84))); if (f.normal) m.setNormalTexture(await texture(f.normal, () => small(jpg(f.normal!), 1024, 84)));
  if (f.rough) m.setMetallicRoughnessTexture(await texture(f.rough, async () => { const { data, info } = await sharp(jpg(f.rough!)).resize(1024).greyscale().raw().toBuffer({ resolveWithObject: true }), out = new Uint8Array(info.width * info.height * 3); for (let i = 0; i < info.width * info.height; i++) out[i * 3 + 1] = data[i * info.channels]!; return new Uint8Array(await sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 80 }).toBuffer()); })); return m;
}
const nodes = new Map<string, GltfNode>(); for (const p of all) {
  if (!p.idx.length) continue; const acc = (type: "VEC2" | "VEC3" | "SCALAR", a: Float32Array | Uint32Array) => doc.createAccessor().setType(type).setArray(a as Float32Array<ArrayBuffer>).setBuffer(buffer), name = p.node || (p.atlas === "table" ? "table" : "things"); let node = nodes.get(name); if (!node) { nodes.set(name, (node = doc.createNode(name).setMesh(doc.createMesh(name)))); scene.addChild(node); } if (p.push) node.setExtras({ push: p.push.map((x) => Math.round(x * 1e4) / 1e4) });
  const prim = doc.createPrimitive().setMaterial(await material(p.material)).setIndices(acc("SCALAR", new Uint32Array(p.idx))).setAttribute("POSITION", acc("VEC3", new Float32Array(p.pos))).setAttribute("NORMAL", acc("VEC3", new Float32Array(p.nor))); const src = sources.get(p.material)!; if ("gltf" in src || src.userData.map || src.userData.kind === "screen") prim.setAttribute("TEXCOORD_0", acc("VEC2", new Float32Array(p.uv))); if (p.uv2) prim.setAttribute("TEXCOORD_1", acc("VEC2", p.uv2)); node.getMesh()!.addPrimitive(prim);
}
doc.createExtension(EXTMeshoptCompression).setRequired(true); await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 16 }));
const glb = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder }).writeBinary(doc); await Bun.write(join(OUT, "bench.glb"), glb); say("bench.glb", glb.length, "nodes", [...nodes.keys()].join(" "));
