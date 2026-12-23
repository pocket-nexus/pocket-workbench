// The camera walks round a point: drag to orbit, wheel or pinch to come closer, and calm moves between the things on the bench.
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { FOCUS } from "./places.ts";
export type View = keyof typeof FOCUS;
/** Size of what should fill the view, mm. */
const SIZE: Record<View, [number, number]> = { bench: [860, 470], laptop: [292, 184], tab5: [132, 86], stopwatch: [58, 58], sticks3: [30, 54], atoms3: [32, 32], atoms3r: [32, 32], corep4x: [62, 62], mosaicox: [56, 56], d125: [182, 112] };
const RAD = Math.PI / 180, clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
interface Pose { at: Vector3; az: number; el: number; /** log of the distance in metres */ far: number; /** how much lower the picture lies, a share of the height */ low: number }

export class Rig {
  readonly camera = new PerspectiveCamera(24, 1, 0.02, 20); view: View = "bench"; onView?: (view: View) => void;
  private readonly now: Pose = { at: new Vector3(), az: -16, el: 32, far: Math.log(1.7), low: 0 }; private readonly goal: Pose = { at: new Vector3(), az: 0, el: 0, far: 0, low: 0 }; private aspect = 1; /** 1/s: how fast the camera follows */ private pull = 2.2; private under = 0; private over = 0;
  constructor() { this.look("bench"); this.now.at.copy(this.goal.at); }
  /** `under`, `over`: height shares the page's own bars cover, the upper one beside the laptop only. */
  resize(width: number, height: number, under = 0, over = 0) { this.aspect = width / height; this.under = under; this.over = over; this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix(); if (!this.moved) this.look(this.view, false); }
  private moved = false;
  /** A tall window shows the boards from higher up and lets the bench's ends go. */
  private get tall() { return clamp((1.1 - this.aspect) / 0.5, 0, 1); }
  private distance(view: View) { let [w, h] = SIZE[view]; if (view === "bench") w -= 250 * this.tall; const t = Math.tan((this.camera.fov / 2) * RAD), room = view === "laptop" ? 1.03 : view === "bench" ? 1 : 1.25; return (Math.max(h / (1 - this.under - (view === "laptop" ? this.over : 0)), w / this.aspect) * room) / 2000 / t; }
  look(view: View, tell = true) { const f = FOCUS[view]; this.view = view; this.moved = false; this.goal.at.set(...f.at).multiplyScalar(0.001); this.goal.az = f.az; this.goal.el = f.el + (view === "bench" ? 16 * this.tall : 0); this.goal.far = Math.log(this.distance(view)); this.pull = 3.2; if (tell) this.onView?.(view); }
  orbit(dx: number, dy: number) { this.moved = true; this.pull = 14; const k = this.view === "bench" ? 0.16 : 0.22; this.goal.az = clamp(this.goal.az - dx * k, -82, 82); this.goal.el = clamp(this.goal.el + dy * k, 4, 84); }
  zoom(by: number) { this.moved = true; this.pull = 10; const near = this.view === "bench" ? 0.3 : this.distance(this.view) * 0.55; this.goal.far = clamp(this.goal.far + by, Math.log(near), Math.log(2.1)); if (this.view !== "bench" && Math.exp(this.goal.far) > this.distance(this.view) * 2.6) { this.view = "bench"; this.goal.at.set(...FOCUS.bench.at).multiplyScalar(0.001); this.goal.far = Math.max(this.goal.far, Math.log(this.distance("bench") * 0.8)); this.onView?.("bench"); } }
  /** Sideways move of the point the camera looks at, pixels of a view `height` high. */
  pan(dx: number, dy: number, height: number) { this.moved = true; this.pull = 14; const s = (2 * Math.exp(this.goal.far) * Math.tan((this.camera.fov / 2) * RAD)) / height, az = this.goal.az * RAD; this.goal.at.x = clamp(this.goal.at.x - dx * s * Math.cos(az), -0.5, 0.5); this.goal.at.z = clamp(this.goal.at.z + dx * s * Math.sin(az) - dy * s * 0.7, -0.4, 0.15); this.goal.at.y = clamp(this.goal.at.y + dy * s * 0.7, 0, 0.2); }
  /** true while the picture changes */
  tick(dt: number): boolean {
    const n = this.now, g = this.goal; g.low = ((this.view === "laptop" ? this.over : 0) - this.under) / 2; const k = 1 - Math.exp(-dt * this.pull), rest = n.at.distanceTo(g.at) * 1000 + Math.abs(n.az - g.az) + Math.abs(n.el - g.el) + Math.abs(n.far - g.far) * 200 + Math.abs(n.low - g.low) * 200;
    if (rest < 0.02) return false; n.at.lerp(g.at, k); n.az += (g.az - n.az) * k; n.el += (g.el - n.el) * k; n.far += (g.far - n.far) * k; n.low += (g.low - n.low) * k;
    const d = Math.exp(n.far), az = n.az * RAD, el = n.el * RAD, c = this.camera; c.position.set(n.at.x + d * Math.sin(az) * Math.cos(el), n.at.y + d * Math.sin(el), n.at.z + d * Math.cos(az) * Math.cos(el)); c.lookAt(n.at); c.near = Math.max(0.02, d * 0.2) /* the depth buffer is finest behind a far near plane */; if (n.low) c.setViewOffset(1000 * this.aspect, 1000, 0, -1000 * n.low, 1000 * this.aspect, 1000); else c.clearViewOffset(); c.updateMatrixWorld(); return true;
  }
}
