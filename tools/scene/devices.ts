// The seven boards. M5Stack shells: the maker's own STL files (m5stack/M5_Hardware, MIT). The D125 demo board and the MosaicoX
// have no published model: they are built here from the vendor's board drawing and the project's photo and exploded view.
import { type BufferGeometry, CylinderGeometry, Group, Mesh, type MeshStandardMaterial } from "three";
import { circle, extrude, face, fillet, rrect, tube, type P2, type P3 } from "./geo.ts";
import { glass, metal, plain, plastic, screen } from "./materials.ts";
import { shell } from "./shells.ts";
const MM = 0.001;
const mm = (o: P2[]): P2[] => o.map(([x, y]) => [x * MM, y * MM]);
/** `half`: half the height, millimetres. Meshes that move or show a picture carry `userData.node`. */
export type Device = { group: Group; half: number; depth: number; width: number };
const add = (g: Group, geo: BufferGeometry, m: MeshStandardMaterial, at?: P3, rot?: P3) => { const o = new Mesh(geo, m); if (at) o.position.set(at[0] * MM, at[1] * MM, at[2] * MM); if (rot) o.rotation.set(...rot); g.add(o); return o; };
/** Cover glass filling the front recess, and the lit area on it. */
function front(g: Group, name: string, cover: P2[], z: number, thick: number, active: P2[], key?: string) {
  const lid = add(g, extrude(mm(cover), (z - thick) * MM, z * MM, 0.12 * MM, 3), glass()); if (key) Object.assign(lid.userData, { node: `${name}.key.${key}`, push: [0, 0, -1] });
  add(g, face(mm(active), (z + 0.012) * MM), screen()).userData.node = `${name}.screen`;
}
const inner = () => plastic("inside", [0.006, 0.006, 0.007], 0.7);
const steel = () => metal("steel", [0.62, 0.61, 0.6], 0.28);
const brass = () => metal("brass", [0.88, 0.62, 0.3], 0.3);
function usbc(g: Group, at: P3, rot: P3) {
  const c = new Group(); c.position.set(at[0] * MM, at[1] * MM, at[2] * MM); c.rotation.set(...rot); g.add(c);
  const ring = extrude(mm(rrect(8.9, 3.2, 1.6)), -6 * MM, 0, 0.2 * MM); add(c, ring, steel());
  add(c, extrude(mm(rrect(8.1, 2.4, 1.2)), -1 * MM, 0.03 * MM), inner());
  add(c, extrude(mm(rrect(6.4, 0.7, 0.2)), -1 * MM, 0.05 * MM), plastic("tongue", [0.02, 0.02, 0.022], 0.4));
}
function grove(g: Group, at: P3, rot: P3, color: [number, number, number] = [0.74, 0.74, 0.72]) {
  const c = new Group(); c.position.set(at[0] * MM, at[1] * MM, at[2] * MM); c.rotation.set(...rot); g.add(c);
  const w = plastic("grove", color, 0.38, 0.3, 0.03);
  add(c, extrude(mm(rrect(10, 5, 0.3)), -6 * MM, -4 * MM, 0.1 * MM), w);
  for (const [x, y, a, b] of [[0, 2.1, 10, 0.8], [0, -2.1, 10, 0.8], [-4.6, 0, 0.8, 5], [4.6, 0, 0.8, 5]]) add(c, extrude(mm(rrect(a, b, 0.2, 4, x, y)), -5 * MM, 0, 0.12 * MM), w);
  for (let i = 0; i < 4; i++) add(c, extrude(mm(rrect(0.6, 0.6, 0.1, 3, -3 + 2 * i, 0)), -5 * MM, -1 * MM, 0.08 * MM), metal("pin", [0.9, 0.85, 0.75], 0.2));
}

const LEFT: P3 = [0, -Math.PI / 2, Math.PI / 2], DOWN: P3 = [Math.PI / 2, 0, 0], RED: [number, number, number] = [0.62, 0.02, 0.025];
/** Four walls round a dark well, open towards +Z; an optional tongue. */
function socket(g: Group, at: P3, rot: P3, w: number, h: number, wall: number, m: MeshStandardMaterial, tongue?: [number, number, number, MeshStandardMaterial]) {
  const c = new Group(); c.position.set(at[0] * MM, at[1] * MM, at[2] * MM); c.rotation.set(...rot); g.add(c);
  for (const [x, y, a, b] of [[0, (h - wall) / 2, w, wall], [0, -(h - wall) / 2, w, wall], [(w - wall) / 2, 0, wall, h], [-(w - wall) / 2, 0, wall, h]]) add(c, extrude(mm(rrect(a, b, wall * 0.3, 3, x, y)), -9 * MM, 0, 0.1 * MM), m);
  add(c, extrude(mm(rrect(w, h, 0.2, 3)), -9.5 * MM, -8.4 * MM), inner());
  if (tongue) add(c, extrude(mm(rrect(tongue[0], tongue[1], 0.2, 3, 0, tongue[2])), -8.6 * MM, -0.8 * MM, 0.15 * MM), tongue[3]);
}
export function tab5(): Device {
  const g = new Group(), s = shell("tab5"), white = plastic("tab5_body", [0.72, 0.72, 0.71], 0.42, 0.18, 0.035);
  add(g, s.body, white); add(g, s.back, plastic("tab5_back", [0.1, 0.105, 0.11], 0.55)); add(g, s.battery, plastic("tab5_batt", [0.05, 0.05, 0.053], 0.5));
  add(g, s.p0, plastic("tab5_latch", [0.6, 0.02, 0.05], 0.4)); add(g, s.p1, white);
  front(g, "tab5", rrect(125.7, 77.7, 4.6, 12), -0.05, 0.7, rrect(110.7, 62.3, 0.3, 3));
  add(g, new CylinderGeometry(1.7 * MM, 1.7 * MM, 0.05 * MM, 40), glass(), [59.2, 0, -0.03], [Math.PI / 2, 0, 0]);
  add(g, new CylinderGeometry(0.8 * MM, 0.8 * MM, 0.06 * MM, 32), plain("lens", [0.01, 0.012, 0.03], 0.02), [59.2, 0, -0.02], [Math.PI / 2, 0, 0]);
  usbc(g, [-62.6, 0, -8.5], LEFT);
  socket(g, [-62.7, 15, -8.6], LEFT, 13.1, 6.4, 0.4, steel(), [11, 1.8, 1.1, plastic("usba", [0.015, 0.015, 0.016], 0.4)]);
  add(g, new CylinderGeometry(2.45 * MM, 2.45 * MM, 5 * MM, 40), plastic("jack", [0.02, 0.02, 0.02], 0.4), [-60.2, -13, -8.9], [0, 0, Math.PI / 2]); add(g, new CylinderGeometry(1.75 * MM, 1.75 * MM, 5.04 * MM, 40), inner(), [-60.2, -13, -8.9], [0, 0, Math.PI / 2]);
  grove(g, [-62.4, -26, -9.4], LEFT, RED);
  add(g, extrude(mm(rrect(120, 72, 3)), -9 * MM, -1 * MM), inner());
  return { group: g, half: 40, depth: 12, width: 128 };
}
export function stopwatch(): Device {
  const g = new Group(), s = shell("stopwatch");
  add(g, s.body, plastic("sw_body", [0.022, 0.022, 0.024], 0.46, 0.18, 0.06));
  add(g, s.yellow, plastic("sw_yellow", [0.85, 0.36, 0.008], 0.38, 0.24, 0.05)).userData = { node: "stopwatch.key.A", push: [0.7, -0.7, 0] };
  add(g, s.blue, plastic("sw_blue", [0.01, 0.11, 0.62], 0.38, 0.24, 0.05)).userData = { node: "stopwatch.key.B", push: [-0.7, -0.7, 0] };
  add(g, s.red, plastic("sw_red", [0.62, 0.025, 0.012], 0.38, 0.24, 0.05)).userData = { node: "stopwatch.key.POWER", push: [0.7, 0.7, 0] };
  front(g, "stopwatch", circle(24.35), 0.35, 1.05, circle(22.2));
  add(g, extrude(mm(circle(18)), -9 * MM, -1.2 * MM), inner());
  usbc(g, [0, -24.4, -6.4], DOWN);
  return { group: g, half: 26, depth: 15, width: 52 };
}
export function sticks3(): Device {
  const g = new Group(), s = shell("sticks3"), dark = plastic("st_body", [0.052, 0.053, 0.056], 0.5, 0.18, 0.06);
  add(g, s.top, dark); add(g, s.bottom, dark); add(g, s.key, plastic("st_key", [0.004, 0.25, 0.78], 0.34, 0.25, 0.04)).userData = { node: "sticks3.key.A", push: [0, 0, -1] };
  front(g, "sticks3", rrect(15.6, 25.7, 0.4, 4, 0, 6.91), -0.62, 0.8, rrect(14.86, 24.91, 0.2, 3, 0, 6.91));
  add(g, extrude(mm(rrect(19, 40, 2)), -11 * MM, -2.2 * MM), inner());
  add(g, extrude(mm(rrect(8.4, 2.6, 1.2)), -0.5 * MM, 0.7 * MM, 0.3 * MM), plastic("st_side", [0.03, 0.03, 0.033], 0.45), [11.9, 2, -6.4], [Math.PI / 2, Math.PI / 2, 0]).userData = { node: "sticks3.key.B", push: [0, 0, -1] };
  usbc(g, [0, -22.9, -4.3], DOWN); grove(g, [0, -22.6, -10.2], DOWN);
  return { group: g, half: 24, depth: 14, width: 24 };
}
export function atom(r: boolean): Device {
  const g = new Group(), s = shell("atoms3"), n = r ? "atoms3r" : "atoms3", body = r ? plastic("atr_body", [0.37, 0.37, 0.38], 0.5, 0.17, 0.035) : plastic("at_body", [0.74, 0.74, 0.73], 0.45, 0.17, 0.03);
  add(g, s.top, body); add(g, s.bottom, body);
  front(g, n, rrect(17.4, 17.4, 0.6, 4), -0.72, 0.8, rrect(15.21, 15.21, 0.15, 3), "BTN");
  add(g, extrude(mm(rrect(19, 18, 1, 6, 0, 1)), -11 * MM, -2.4 * MM), inner());
  usbc(g, [0, -10.4, -5.2], [Math.PI / 2, 0, 0]); grove(g, [0, -10.6, -9.6], [Math.PI / 2, 0, 0]);
  return { group: g, half: 12, depth: 12.9, width: 24 };
}
export function corep4x(): Device {
  const g = new Group(), s = shell("corep4x"), light = plastic("p4_light", [0.5, 0.5, 0.51], 0.48, 0.17, 0.04);
  add(g, s.base, light); add(g, s.middle, light); add(g, s.frame, plastic("p4_frame", [0.17, 0.175, 0.185], 0.48, 0.17, 0.04));
  front(g, "corep4x", rrect(50.0, 49.5, 4.3, 12, 0, 0.2), -0.35, 1.0, rrect(44, 44, 0.3, 3, 0, 0.2));
  add(g, extrude(mm(rrect(48, 47, 2)), -20 * MM, -2 * MM), inner());
  // USB-A and RJ45 behind the lower openings, USB-C and Grove on the left.
  usbc(g, [-25.4, 0, -13.2], LEFT); grove(g, [-25.4, -14, -14.2], LEFT, RED);
  socket(g, [-10, -25.6, -15.4], DOWN, 13.1, 5.4, 0.4, steel(), [11, 1.8, 0.9, plastic("usba", [0.7, 0.7, 0.68], 0.4)]);
  socket(g, [8, -25.4, -13.2], DOWN, 15.8, 11.4, 0.7, steel());
  return { group: g, half: 27, depth: 23.5, width: 54 };
}
export function mosaicox(): Device {
  const g = new Group(), body = plastic("mx_body", [0.3, 0.305, 0.315], 0.34, 0.2, 0.05, 0.35);
  const o = rrect(47, 47, 8.3, 16);
  add(g, extrude(mm(o), -21.4 * MM, -1.35 * MM, 0.5 * MM), body);
  front(g, "mosaicox", rrect(46.6, 46.6, 8.1, 16), 0, 1.3, rrect(38.8, 38.8, 5.6, 14));
  const hole = plastic("mx_hole", [0.004, 0.004, 0.004], 0.8);
  for (let i = 0; i < 10; i++) for (const z of [-12.4, -14.94]) add(g, extrude(mm(rrect(1.55, 1.55, 0.12, 3)), -0.5 * MM, 0.02 * MM), hole, [23.5, (i - 4.5) * 2.54, z], [0, Math.PI / 2, 0]);
  add(g, extrude(mm(circle(0.45, 24)), -0.5 * MM, 0.02 * MM), hole, [23.5, 0, -6.6], [0, Math.PI / 2, 0]);
  const btn = plastic("mx_btn", [0.03, 0.03, 0.032], 0.4);
  for (const [x, y, rx, key] of [[-8, 23.4, -Math.PI / 2, "KEY1"], [6, 23.4, -Math.PI / 2], [0, -23.4, Math.PI / 2]] as const) { const b = add(g, extrude(mm(rrect(7.2, 3.4, 1.6)), -0.5 * MM, 0.75 * MM, 0.3 * MM), btn, [x, y, -11], [rx, 0, 0]); if (key) b.userData = { node: `mosaicox.key.${key}`, push: [0, 0, -1] }; }
  return { group: g, half: 23.5, depth: 21.4, width: 47 };
}
export function d125(): Device {
  const g = new Group(), green = plastic("pcb", [0.004, 0.095, 0.035], 0.32, 0.5, 0.03), fr4 = plastic("fr4", [0.42, 0.38, 0.2], 0.7);
  // The 7-inch panel sits on the side of the board that has no parts.
  add(g, extrude(mm(rrect(175, 109, 3.5)), -5.35 * MM, -5.2 * MM), green); add(g, extrude(mm(rrect(175, 109, 3.5)), -6.65 * MM, -5.35 * MM), fr4); add(g, extrude(mm(rrect(175, 109, 3.5)), -6.8 * MM, -6.65 * MM), green);
  add(g, extrude(mm(rrect(164.6, 99.6, 0.8, 4)), -5.2 * MM, -1.1 * MM, 0.25 * MM), metal("lcd_frame", [0.55, 0.56, 0.57], 0.42));
  front(g, "d125", rrect(164.9, 100, 2.4, 8), 0, 1.1, rrect(154.2, 85.9, 0.3, 3, 0, 1.5));
  for (const x of [-81, 81]) for (const y of [-51.5, 51.5]) {
    add(g, new CylinderGeometry(3 * MM, 3 * MM, 0.12 * MM, 40), metal("pad", [0.85, 0.66, 0.38], 0.3), [x, y, -5.17], [Math.PI / 2, 0, 0]);
    add(g, new CylinderGeometry(2.7 * MM, 2.7 * MM, 1.9 * MM, 40), steel(), [x, y, -4.2], [Math.PI / 2, 0, 0]);
    add(g, new CylinderGeometry(1.35 * MM, 1.35 * MM, 0.1 * MM, 6), inner(), [x, y, -3.24], [Math.PI / 2, 0, 0]);
    add(g, new CylinderGeometry(2.6 * MM, 2.6 * MM, 11 * MM, 6), brass(), [x, y, -12.3], [Math.PI / 2, 0, 0]);
  }
  const box = (x: number, y: number, w: number, h: number, d: number, m: MeshStandardMaterial, r = 0.3) => add(g, extrude(mm(rrect(w, h, r, 4)), (-6.8 - d) * MM, -6.8 * MM, 0.15 * MM), m, [x, y, 0]);
  const black = plastic("ic", [0.012, 0.012, 0.013], 0.45), white = plastic("conn", [0.72, 0.71, 0.66], 0.45);
  // Seen from the screen side the drawing's left edge is on the right: USB-A, USB-C and the debug header.
  box(82, -19, 14, 13.2, 6.8, steel(), 0.6); box(84.5, 4, 8, 8.9, 3.2, steel(), 1.5); box(76, 20, 7, 15, 9, white);
  box(-20, 48, 15, 15, 1.9, steel(), 0.6); box(-73, 22, 11, 11, 13, steel(), 5); box(-73, 7, 11, 11, 13, steel(), 5); box(-76, -13, 9, 13, 10, plastic("term", [0.01, 0.3, 0.06], 0.45));
  box(-5, 11, 10, 10, 1, black); box(40, -29, 12, 14, 2.6, steel()); box(58, 42, 21, 6, 9, black); for (let i = 0; i < 5; i++) box(24 + i * 9, 30 - (i % 2) * 6, 6, 6, 3.6, black);
  return { group: g, half: 54.5, depth: 6.8, width: 175 };
}

/** A block of oak with a slanted slot that holds a device leaning back by `lean`. Origin: under the slot. Returns the device's centre. */
export function stand(d: Device, lean: number, width: number, m: MeshStandardMaterial, lift = 4, grip = 0.55): Group {
  const G = new Group(), c = Math.cos(lean), s = Math.sin(lean), h = d.half, D = d.depth + 0.4;
  // (z, y) of a point `v` up the device and `n` out of its screen, from the slot's inner corner (the back lower edge).
  const at = (v: number, n: number): P2 => [v * -s + n * c, lift + v * c + n * s];
  // The ledge stops short of the device's face, so the whole front stays in view.
  const toe = at(0, D * 0.66), heel = at(0, 0), top = at(2 * h * grip, 0), zb = top[0] - Math.max(6, h * 0.24);
  const o = fillet([[zb, 0], [toe[0] - 0.6, 0], toe, heel, top, [zb, top[1] - 1.5]] as P2[], [2, 1.2, 0.9, 0.3, 1.6, 3]);
  // extrude() works in XY along Z; turned so that its X is world Z.
  const block = new Mesh(extrude(o.map(([z, y]) => [z * MM, y * MM] as P2), (-width / 2) * MM, (width / 2) * MM, 0.7 * MM), m);
  block.rotation.y = -Math.PI / 2; G.add(block);
  const p = at(h, D - 0.2);
  d.group.position.set(0, p[1] * MM, p[0] * MM); d.group.rotation.x = -lean; G.add(d.group);
  return G;
}
export function cable(points: P3[], r = 1.55, color: [number, number, number] = [0.02, 0.02, 0.022]) { const m = new Mesh(tube(points.map((p) => [p[0] * MM, p[1] * MM, p[2] * MM] as P3), r * MM, 28, 18), plastic("cable", color, 0.5, 0.3, 0.06)); return m; }
/** A USB-C plug in a socket of the device; returns the point its cable leaves from (device frame, mm). */
export function plug(g: Group, at: P3, rot: P3): Group {
  const c = new Group(); c.position.set(at[0] * MM, at[1] * MM, at[2] * MM); c.rotation.set(...rot); g.add(c);
  add(c, extrude(mm(rrect(8.3, 2.5, 1.25)), -2 * MM, 1.6 * MM, 0.1 * MM), steel());
  add(c, extrude(mm(rrect(11.6, 6.2, 2.4)), 1.4 * MM, 20 * MM, 0.8 * MM), plastic("plug", [0.02, 0.02, 0.022], 0.42, 0.2, 0.04));
  add(c, extrude(mm(circle(2.3, 32)), 19.5 * MM, 27 * MM, 0.5 * MM), plastic("strain", [0.02, 0.02, 0.022], 0.6));
  return c;
}
export { LEFT };
export function screw(x: number, z: number, yaw: number, len = 8) {
  const g = new Group(), st = steel(); g.position.set(x * MM, 2.75 * MM, z * MM); g.rotation.set(0, yaw, 0.18);
  add(g, new CylinderGeometry(2.75 * MM, 2.75 * MM, 2.6 * MM, 36), st, [0, 0, 0], [0, 0, Math.PI / 2]);
  add(g, new CylinderGeometry(1.25 * MM, 1.25 * MM, 0.2 * MM, 6), inner(), [1.24, 0, 0], [0, 0, Math.PI / 2]);
  add(g, new CylinderGeometry(1.45 * MM, 1.45 * MM, len * MM, 24), st, [-1.3 - len / 2, 0, 0], [0, 0, Math.PI / 2]);
  for (let i = 0; i < len / 0.5; i++) add(g, new CylinderGeometry(1.52 * MM, 1.52 * MM, 0.16 * MM, 20), st, [-1.6 - i * 0.5, 0, 0], [0, 0, Math.PI / 2 + 0.05]);
  return g;
}
export function standoff(x: number, z: number, yaw: number, upright = false) {
  const g = new Group(), b = brass(); g.position.set(x * MM, (upright ? 5.5 : 2.35) * MM, z * MM); g.rotation.set(upright ? 0 : Math.PI / 2, 0, yaw);
  add(g, new CylinderGeometry(2.75 * MM, 2.75 * MM, 11 * MM, 6), b); add(g, new CylinderGeometry(1.45 * MM, 1.45 * MM, 5 * MM, 24), b, [0, 8, 0]); add(g, new CylinderGeometry(1.3 * MM, 1.3 * MM, 0.1 * MM, 24), inner(), [0, -5.5, 0]);
  return g;
}
