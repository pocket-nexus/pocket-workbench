// The PocketJS mark as a small plastic brick. Proportions are those of pocketjs-mark.svg (32 units wide); the front faces +z, it stands on y = 0.
import { type BufferGeometry, Group, Mesh, type MeshStandardMaterial } from "three";
import { circle, extrude, geometry, rrect, type P2 } from "./geo.ts";
import { plastic } from "./materials.ts";
const MM = 0.001;
/** A rounded frame: both outlines have the same number of points. Rounded outer and inner rims, open at the back. */
function frame(o: P2[], i: P2[], z0: number, z1: number, floor: number, b: number, seg = 6): BufferGeometry {
  const n = o.length, pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const out = (p: P2[]) => p.map((_, k) => { const a = p[(k + n - 1) % n], c = p[(k + 1) % n], x = c[1] - a[1], y = a[0] - c[0], l = Math.hypot(x, y) || 1; return [x / l, y / l] as P2; }), No = out(o), Ni = out(i);
  const ring = (p: P2[], N: P2[], off: number, z: number, side: number, nz: number) => { const at = pos.length / 3, k = Math.sqrt(Math.max(0, 1 - nz * nz)) * side; p.forEach((q, j) => { pos.push(q[0] + N[j][0] * off, q[1] + N[j][1] * off, z); nor.push(N[j][0] * k, N[j][1] * k, nz); }); return at; };
  const r: number[] = []; const Q = Math.PI / 2;
  for (let k = 0; k <= seg; k++) { const a = Q * (1 - k / seg); r.push(ring(o, No, -b * (1 - Math.cos(a)), z0 + b * (1 - Math.sin(a)), 1, -Math.sin(a))); }
  for (let k = 0; k <= seg; k++) { const a = (Q * k) / seg; r.push(ring(o, No, -b * (1 - Math.cos(a)), z1 - b * (1 - Math.sin(a)), 1, Math.sin(a))); }
  const c = b * 0.5; for (let k = 0; k <= seg; k++) { const a = Q * (1 - k / seg); r.push(ring(i, Ni, c * (1 - Math.cos(a)), z1 - c * (1 - Math.sin(a)), -1, Math.sin(a))); }
  r.push(ring(i, Ni, 0, floor, -1, 0));
  for (let k = 0; k + 1 < r.length; k++) for (let j = 0; j < n; j++) { const m = (j + 1) % n, a = r[k], d = r[k + 1]; idx.push(a + j, a + m, d + j, a + m, d + m, d + j); }
  return geometry(pos, nor, idx);
}
export function brick(width: number, depth: number): Group {
  const g = new Group(), u = width / 30.6, s = u * MM, at = (x: number, y: number): P2 => [(x - 16) * s, (16 - y) * s + 11.3 * s];
  const add = (e: BufferGeometry, m: MeshStandardMaterial) => g.add(new Mesh(e, m));
  // The front stands in the shade: the plum is lighter than in the drawn mark.
  const yellow = plastic("brick_yellow", 0xffc42e, 0.3, 0.3, 0.035), plum = plastic("brick_plum", 0x54448c, 0.34, 0.3, 0.04), pink = plastic("brick_pink", 0xff5f9e, 0.24, 0.3, 0.03), cyan = plastic("brick_cyan", 0x3fd0e8, 0.24, 0.3, 0.03);
  const [cx, cy] = at(16, 16), z = depth * MM, top = z / 2, floor = top - 1.9 * s;
  const outer = rrect(30.6 * s, 22.6 * s, 7.3 * s, 16, cx, cy), inner = rrect(25.4 * s, 17.4 * s, 4.7 * s, 16, cx, cy);
  add(frame(outer, inner, -z / 2, top, floor - 0.4 * s, 1.0 * s), yellow);
  add(extrude(rrect(28 * s, 20 * s, 6 * s, 16, cx, cy), -z / 2 + 0.05 * s, floor, 0), plum);
  const dot = at(10, 16), long = at(21, 13.7), short = at(19.25, 18.3), up = top - 0.1 * s;
  add(extrude(circle(3.1 * s, 64).map(([x, y]) => [x + dot[0], y + dot[1]] as P2), floor - 0.2 * s, up, 0.75 * s, 8), pink);
  add(extrude(rrect(10 * s, 2.2 * s, 1.1 * s, 12, ...long), floor - 0.2 * s, up, 0.6 * s, 8), cyan);
  add(extrude(rrect(6.5 * s, 2.2 * s, 1.1 * s, 12, ...short), floor - 0.2 * s, up, 0.6 * s, 8), pink);
  return g;
}
