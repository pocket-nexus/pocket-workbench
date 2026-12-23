// The laptop's picture over the whole page, as a video is shown: it keeps its shape, and what is left of the page is black.
import { Color, Mesh, MeshBasicNodeMaterial, NoToneMapping, PerspectiveCamera, PlaneGeometry, Scene, type UniformNode, type WebGPURenderer } from "three/webgpu";
import { float, texture, uv, vec2 } from "three/tsl";
import type { Screen } from "../scene/bench.ts";
import { contained, type Box } from "./box.ts";

export class Full {
  on = false; box: Box = { x: 0, y: 0, w: 1, h: 1 };
  private readonly scene = new Scene(); /** ThreeRT draws a scene like the bench only through a camera with a perspective: this one stands so that a pixel of the page is one unit */ private readonly camera = new PerspectiveCamera(30, 1, 1, 10); private readonly quad: Mesh;
  /** `change`: the mode began or ended, also when the browser ended it. */
  constructor(private readonly screen: Screen, private readonly change: (on: boolean) => void) {
    const level = screen.level as unknown as { div(x: number): UniformNode<"float", number> }, m = new MeshBasicNodeMaterial({ depthTest: false, depthWrite: false }); m.colorNode = texture(screen.texture, vec2(uv().x, uv().y.oneMinus())).bias(float(-0.5)).rgb.mul(level.div(screen.bright)); // a little sharper than the size asks for: it is text
    this.quad = new Mesh(new PlaneGeometry(1, 1), m); this.quad.frustumCulled = false; this.scene.add(this.quad); this.scene.background = new Color(0);
    document.addEventListener("fullscreenchange", () => { if (this.on && !document.fullscreenElement) this.set(false); });
    // The browser's own full screen ends with Escape. Where the page only fills its window, so does this.
    window.addEventListener("keydown", (e) => { if (this.on && e.key === "Escape" && !document.fullscreenElement) { e.preventDefault(); e.stopImmediatePropagation(); this.leave(); } });
  }
  private set(on: boolean) { if (this.on === on) return; this.on = on; this.change(on); }
  /** From a click: the browser asks for one. Without its full screen the picture fills the window. */
  enter() {
    this.set(true); const root = document.documentElement;
    void root.requestFullscreen?.({ navigationUI: "hide" }).then(() => (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.("landscape")).catch(() => {});
  }
  leave() { this.set(false); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); }
  resize(w: number, h: number, scale: number) {
    const b = (this.box = contained(this.screen.width, this.screen.height, { w, h }, scale)), c = this.camera, far = h / 2 / Math.tan((c.fov / 2) * (Math.PI / 180)); c.aspect = w / h; c.near = far / 2; c.far = far * 2; c.position.z = far; c.updateProjectionMatrix();
    this.quad.scale.set(b.w, b.h, 1); this.quad.position.set(b.x + b.w / 2 - w / 2, h / 2 - b.y - b.h / 2, 0);
  }
  render(renderer: WebGPURenderer) { const tone = renderer.toneMapping; renderer.toneMapping = NoToneMapping; renderer.render(this.scene, this.camera); renderer.toneMapping = tone; }
  /** A point of the page in the screen's pixels; beyond its edge too. */
  at(e: { clientX: number; clientY: number }): [number, number] { const b = this.box; return [((e.clientX - b.x) / b.w) * this.screen.width, ((e.clientY - b.y) / b.h) * this.screen.height]; }
  has(e: { clientX: number; clientY: number }): boolean { const b = this.box; return e.clientX >= b.x && e.clientX < b.x + b.w && e.clientY >= b.y && e.clientY < b.y + b.h; }
}
