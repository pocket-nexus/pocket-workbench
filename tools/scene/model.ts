// The whole bench as three.js objects, in metres: x right, y up, z towards the viewer, the cutting mat's top at y = 0.
// Runs at build time only: bake.ts turns it into assets/bench.glb and its light maps.
import { Euler, Group, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import { atom, cable, corep4x, d125, LEFT, mosaicox, plug, screw, stand, standoff, sticks3, stopwatch, tab5, type Device } from "./devices.ts";
import { brick } from "./brick.ts";
import { extrude, rrect, type P2, type P3 } from "./geo.ts";
import { laptop } from "./laptop.ts";
import { mat, wood, type Material } from "./materials.ts";
import { BRICK, LAPTOP, PLACES } from "../../src/scene/places.ts";

const MM = 0.001, DEG = Math.PI / 180;
/** A Poly Haven model (CC0): file, place, and the nodes taken from it. */
export interface Prop { file: string; matrix: Matrix4; nodes?: string[] }
const make: Record<string, () => Device> = { tab5, stopwatch, sticks3, atoms3: () => atom(false), atoms3r: () => atom(true), corep4x, d125, mosaicox };

export function model(): { root: Group; table: Group; props: Prop[] } {
  const root = new Group(), table = new Group(), props: Prop[] = [];
  const flat = (o: P2[], y0: number, y1: number, bevel: number, m: Material) => { const e = new Mesh(extrude(o.map(([x, y]) => [x * MM, y * MM] as P2), y0 * MM, y1 * MM, bevel * MM, 6), m); e.rotation.x = -Math.PI / 2; table.add(e); };
  const prop = (file: string, at: P3, rot: P3, nodes?: string[], scale = 1) => props.push({ file, nodes, matrix: new Matrix4().compose(new Vector3(...at).multiplyScalar(MM), new Quaternion().setFromEuler(new Euler(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG)), new Vector3(scale, scale, scale)) });
  flat(rrect(1700, 760, 8, 6, 0, 60), -44, -3, 3, wood("kitchen_wood", 0.62, false, [0.92, 0.8, 0.66], [0.26, 0.15, 0.085], 0.95));
  flat(rrect(900, 450, 9, 8), -3, 0, 0.5, mat());

  const oak = wood("oak_veneer_01", 0.42, true, [1, 0.93, 0.82], [0.42, 0.27, 0.15]); let tab: Device | undefined;
  for (const [name, p] of Object.entries(PLACES)) {
    const d = make[name]!(); if (name === "tab5") tab = d;
    const g = stand(d, p.lean * DEG, p.block, oak, p.lift ?? 4, p.grip ?? 0.55); g.name = name; g.position.set(p.at[0] * MM, 0, p.at[1] * MM); g.rotation.y = p.yaw * DEG; root.add(g);
  }
  prop("desk_lamp_arm_01", [505, 40, -330], [0, 118, 0]);
  prop("retro_multimeter", [-430, 0, -215], [0, 30, 0]);
  prop("potted_plant_04", [-868, -3, -215], [0, 40, 0], undefined, 0.8);
  prop("industrial_microscope", [330, -3, -285], [0, -152, 0], undefined, 0.72);
  prop("screwdriver", [-330, 13.5, 95], [90, 0, 62]);
  prop("pliers", [395, 9, 120], [90, 0, -28]);
  prop("measuring_tape_01", [-800, 0, -70], [0, 128, 0]);
  prop("binder_notebook", [600, -1, 40], [0, -14, 0], ["binder_notebook"]);
  prop("stationery_supplies", [-400, 34, -385], [0, 0, 0], ["stationery_supplies_pencilcup"]);
  prop("stationery_supplies", [585, 21, 60], [0, 20, 0], ["stationery_supplies_pencil_used"]);
  for (const [x, z, y] of [[-182, 66, 0.4], [-171, 78, 2.1], [-190, 84, 4.4], [168, 92, 1.0], [180, 84, 2.7]] as const) root.add(screw(x, z, y));
  for (const [x, z, y, up] of [[176, 104, 0.9, false], [190, 97, 2.2, false], [186, 112, 0, true], [-164, 92, 1.4, false]] as const) root.add(standoff(x, z, y, up));
  const b = brick(BRICK.w, BRICK.d); b.position.set(BRICK.at[0] * MM, 0, BRICK.at[1] * MM); b.rotation.y = BRICK.yaw * DEG; root.add(b);

  // The laptop, and the Tab5 plugged into it.
  const lt = laptop(LAPTOP.w, LAPTOP.d, LAPTOP.lean); lt.position.set(LAPTOP.at[0] * MM, 0, LAPTOP.at[1] * MM); root.add(lt);
  const near = plug(tab!.group, [-62.6, 0, -8.5], LEFT), far = plug(lt, [-LAPTOP.w / 2, 6.6, -62], [0, -Math.PI / 2, 0]); root.updateMatrixWorld(true);
  const tip = (g: Group, z: number): P3 => { const v = g.localToWorld(new Vector3(0, 0, z * MM)); return [v.x / MM, v.y / MM, v.z / MM]; };
  root.add(cable([tip(near, 24), tip(near, 34), tip(near, 50), [-372, 9, -92], [-392, 1.6, -132], [-362, 1.6, -188], [-290, 1.6, -222], [-215, 1.6, -262], [-172, 3.5, -306], tip(far, 40), tip(far, 32), tip(far, 24)]));
  root.updateMatrixWorld(true); table.updateMatrixWorld(true);
  return { root, table, props };
}
/** The lamp's bulb and where its light points, metres. */
export function lampLight() { const head = new Vector3(-0.002, 0.691, -0.175).applyAxisAngle(new Vector3(0, 1, 0), 118 * DEG).add(new Vector3(0.505, 0.04, -0.33)), dir = new Vector3(0.02, 0, 0).sub(head).normalize(); return { bulb: head, at: head.clone().addScaledVector(dir, 0.1), dir }; }
