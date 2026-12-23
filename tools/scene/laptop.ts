// A plain aluminium laptop with a 14-inch 16:10 screen.
import { Group, Mesh, type BufferGeometry, type MeshStandardMaterial } from "three";
import { extrude, face, geometry, rrect, type P2, type P3 } from "./geo.ts";
import { glass, metal, picture, plain, plastic, screen } from "./materials.ts";
import { KEYS14 } from "./keys.ts";
const MM = 0.001, mm = (o: P2[]): P2[] => o.map(([x, y]) => [x * MM, y * MM]);
const add = (g: Group, geo: BufferGeometry, m: MeshStandardMaterial, at?: P3) => { const o = new Mesh(geo, m); if (at) o.position.set(at[0] * MM, at[1] * MM, at[2] * MM); g.add(o); return o; };
export function laptop(w: number, d: number, lean: number) {
  const g = new Group(), alu = metal("alu", [0.40, 0.41, 0.43], 0.44), dark = plastic("lt_dark", [0.012, 0.012, 0.013], 0.6), keycap = plastic("lt_key", [0.016, 0.016, 0.018], 0.52, 0.2, 0.05);
  // Base, laid flat: x right, y towards the hinge, z up.
  const base = new Group(); base.rotation.x = -Math.PI / 2; g.add(base);
  add(base, extrude(mm(rrect(w, d, 11)), 1.4 * MM, 11.4 * MM, 1.6 * MM, 6), alu);
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(base, extrude(mm(rrect(16, 16, 8, 8, x * (w / 2 - 20), y * (d / 2 - 20))), 0, 1.6 * MM, 0.3 * MM), dark);
  add(base, extrude(mm(rrect(KEYS14.w + 3, KEYS14.h + 3, 3.4, 8, 0, KEYS14.cy)), 11.2 * MM, 11.43 * MM, 0.05 * MM), dark);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const k of KEYS14.keys) {
    add(base, extrude(mm(rrect(k.w, k.h, 1.9, 5, k.x, k.y)), 11.4 * MM, 12.5 * MM, 0.35 * MM, 3), keycap);
    const i = pos.length / 3, a = k.w / 2 - 0.9, b = k.h / 2 - 0.9;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = k.x + sx * a, y = k.y + sy * b; pos.push(x * MM, y * MM, 12.515 * MM); nor.push(0, 0, 1); uv.push((x + KEYS14.w / 2) / KEYS14.w, (y - KEYS14.cy + KEYS14.h / 2) / KEYS14.h); }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  add(base, geometry(pos, nor, idx, uv), picture("legends", "keys.webp", 0.52));
  add(base, extrude(mm(rrect(126, 77, 4.2, 8, 0, -d / 2 + 46)), 11.2 * MM, 11.42 * MM, 0.03 * MM), dark);
  add(base, extrude(mm(rrect(125.2, 76.2, 3.8, 8, 0, -d / 2 + 46)), 11.2 * MM, 11.46 * MM, 0.05 * MM), metal("lt_pad", [0.37, 0.38, 0.40], 0.36));
  // Lid: x right, y up, z out of the screen; hinged at the back edge.
  const lid = new Group(); lid.position.set(0, 11 * MM, (-d / 2 + 5) * MM); lid.rotation.x = -lean * Math.PI / 180; g.add(lid);
  const hinge = extrude(mm(rrect(w - 70, 9, 4, 8, 0, 1)), -4.6 * MM, 1.2 * MM, 1 * MM, 4); add(lid, hinge, dark);
  add(lid, extrude(mm(rrect(w, d, 11, 10, 0, d / 2 + 2)), -4.6 * MM, 0, 1.1 * MM, 5), alu);
  add(lid, extrude(mm(rrect(w - 3, d - 3, 9.6, 10, 0, d / 2 + 2)), -1 * MM, 0.35 * MM, 0.15 * MM, 3), glass());
  add(lid, face(mm(rrect(290, 181.25, 2.5, 6, 0, d / 2 + 5)), 0.37 * MM), screen()).userData.node = "laptop.screen";
  add(lid, extrude(mm(rrect(3, 3, 1.5, 12, 0, d - 1.8)), 0.2 * MM, 0.37 * MM), plain("camera", 0x05060a, 0.05));
  return g;
}
