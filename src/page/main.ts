// The page: loads the bench, starts the boards and the laptop, and hands pointers and keys to whatever is under them.
import { gunzipSync } from "fflate";
import { Mesh, BoxGeometry, NeutralToneMapping, Object3D, Raycaster, SpotLight, Vector2, Vector3, WebGPURenderer } from "three/webgpu";
import { BOARDS, board as boardOf } from "../boards.ts";
import { assemble, type Guest } from "../compiler/assemble.ts";
import type { BoardId, BoardShape, CompileRequest, CompileResult, DeviceStatus, Program, Project, TextEvent, ThemeId } from "../contract.ts";
import { Hub } from "../runtime/hub.ts";
import { spawner } from "../runtime/inline.ts";
import { loadBench, type Bench, type Key, type Screen, type ScreenId } from "../scene/bench.ts";
import { Rig, type View } from "../scene/camera.ts";
import { light } from "../scene/materials.ts";
import { DEVICE_IDS, FOCUS, PLACES } from "../scene/places.ts";
import { again } from "../again.ts";
import { Full } from "./full.ts";
import { keyboard } from "./keyboard.ts";
import { looks } from "./looks.ts";
import { UsbBoard, type Flashing } from "./usb.ts";

const $ = (id: string) => document.getElementById(id)!, /** where this build's files are: a folder of its own, so a page never mixes two versions */ BASE = new URL(document.documentElement.getAttribute("data-files") ?? "assets/", document.baseURI || location.href).href, query = new URLSearchParams(location.search);
const canvas = $("bench") as HTMLCanvasElement, fetchBytes = (path: string) => again(async () => { const r = await fetch(BASE + path); if (!r.ok) throw new Error(`${path} does not load (${r.status}). Reload the page.`); return r.arrayBuffer(); });
const say = (text: string) => { $("load-text").textContent = text; };

// ---- workers: one script text each ----
const INLINE = typeof Worker === "undefined" || query.has("inline"), script = async (path: string) => spawner(new TextDecoder().decode(await fetchBytes(path)), INLINE);
class Compiler {
  private worker: Worker | undefined; private n = 0; private readonly open = new Map<number, (r: CompileResult) => void>();
  constructor(private readonly load: () => Promise<() => Worker>) {}
  /** Fetches the compiler ahead of the first build. */
  private spawn: Promise<() => Worker> | undefined; warm() { return (this.spawn ??= this.load()); }
  async compile(project: Project, { target, density, hz, touch, pointer }: BoardShape): Promise<Omit<CompileResult, "id">> {
    if (!this.worker) { const spawn = await this.warm(); this.worker ??= this.start(spawn()); }
    const id = ++this.n, ask: CompileRequest = { id, project, board: { target, density, hz, touch, pointer } }; return new Promise((done) => { this.open.set(id, done); this.worker!.postMessage(ask); });
  }
  private start(w: Worker) {
    w.postMessage({ base: BASE }); w.onmessage = (e: MessageEvent<CompileResult>) => { this.open.get(e.data.id)?.(e.data); this.open.delete(e.data.id); };
    w.onerror = (e) => { for (const [id, done] of this.open) done({ id, ok: false, ms: 0, diagnostics: [{ file: "main.tsx", line: 0, column: 0, message: `The compiler stopped: ${e.message}`, severity: "error" }] }); this.open.clear(); this.worker = undefined; }; return w;
  }
}
const store = { get(k: string) { try { return localStorage.getItem(`workbench:${k}`); } catch { return null; } }, set(k: string, v: string | null) { try { if (v === null) localStorage.removeItem(`workbench:${k}`); else localStorage.setItem(`workbench:${k}`, v); } catch { /* private window: this visit only */ } } };

async function start() {
  if (typeof WebAssembly === "undefined") throw new Error("This page needs WebAssembly.");
  const renderer = new WebGPURenderer({ canvas, antialias: true, powerPreference: "high-performance", forceWebGL: query.has("webgl") } as ConstructorParameters<typeof WebGPURenderer>[0]); await renderer.init();
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = Number(query.get("exposure") ?? 1.3);
  const bar = $("load-part"); let parts = 0, loaded = 0; const progress = () => { bar.style.width = `${Math.round(((parts + loaded) / 2) * 100)}%`; }; say("Setting up the bench");
  let files = 0; const file = <T>(p: Promise<T>) => p.then((x) => { loaded = ++files / 6; progress(); return x; });
  const deviceScript = file(script("device.js")), compiler = new Compiler(() => script("compiler.js"));
  const [bench, wasm, projects, framework, desktop, spawn] = await Promise.all([loadBench(`${BASE}`, BOARDS, renderer, (x) => { parts = x; progress(); }), file(fetchBytes("pocketjs.wasm")), file(fetchBytes("projects.json").then((b) => JSON.parse(new TextDecoder().decode(b)) as Project[])), file(fetchBytes("framework.js").then((b) => new TextDecoder().decode(b))), file(program("desktop.laptop")), deviceScript]);
  // `guest.json` is the app's own code; the framework in front of it is the same for all.
  async function program(name: string): Promise<(framework: string) => Program> { const [g, p] = await Promise.all([fetchBytes(`built/${name}.json`), fetchBytes(`built/${name}.pak.gz`)]), guest = JSON.parse(new TextDecoder().decode(g)) as Guest, pak = gunzipSync(new Uint8Array(p)); return (f) => ({ js: assemble(guest, f), pak }); }

  const rig = new Rig(), scene = bench.scene, lamp = new SpotLight(0xffbd75, 0, 0, 1, 0.75); lamp.position.set(0.3426, 0.6498, -0.2523); lamp.target.position.set(0.02, 0, 0); scene.add(lamp, lamp.target);
  let dirty = true, lampOn = store.get("lamp") !== "off", lampAt = 0;
  const usb = new UsbBoard({ ports: navigator.serial, boards: BOARDS, changed: () => hub.usbChanged(), log: (id, line) => hub.usbLog(id, line), async load() { const m = (await import(`${BASE}flash.js`)) as typeof import("../device/index.ts"); return { pack: m.pack, link: (port) => new m.Flasher(port, { load: fetchBytes }) } satisfies Flashing; } });
  const hub: Hub = new Hub({
    usb,
    boards: BOARDS, projects, wasm, desktop: desktop(framework), store, language: navigator.language, spawn, budget: INLINE ? 7 : undefined,
    prebuilt: async (project, id) => { if (boardOf(id).project !== project) return undefined; try { return (await program(`${project}.${id}`))(framework); } catch { return undefined; } },
    compile: (project, board) => compiler.compile(project, board),
    picture(id, _, all) { bench.screens.get(id)?.show(all ?? null); if (!full.on || id === "laptop") dirty = true; },
    look: (at) => { if (at !== "laptop") full.leave(); rig.look(at); }, theme: (id) => look.theme(id), full: () => (full.on ? full.leave() : full.enter()), restarted: () => { if (fresh) hub.show(fresh, "code"); fresh = null; }, copy: (text) => void navigator.clipboard?.writeText(text).catch(() => {}), link: (url) => void window.open(url, "_blank", "noopener"), changed: (s) => { if (s.id === rig.view) card(s); },
  });

  // ---- the page's own few controls ----
  const full = new Full(bench.screens.get("laptop")!, (on) => { document.body.classList.toggle("full", on); if (on && rig.view !== "laptop") rig.look("laptop"); holds.clear(); resize(); keys.focus(rig.view === "laptop"); });
  const look = looks($("looks"), $("grip"), { theme: (id) => { hub.theme(id); look.theme(id); }, full: (on) => (on ? full.enter() : full.leave()) }); look.theme((hub.kept.theme as ThemeId | undefined) ?? "luna");
  /** The board the visitor looked at since the laptop was last in front: it comes along as a window. */ let fresh: BoardId | null = null;
  const onLaptop = (id: BoardId, app: "code" | "devtools") => { fresh = null; hub.show(id, app); rig.look("laptop"); };
  const names: Record<View, string> = { bench: "Bench", laptop: "Laptop", ...Object.fromEntries(BOARDS.map((b) => [b.id, b.name])) } as Record<View, string>, tabs = new Map<View, HTMLElement>();
  for (const v of ["bench", "laptop", ...DEVICE_IDS] as View[]) { const b = document.createElement("button"); b.type = "button"; b.textContent = names[v]; b.addEventListener("click", () => rig.look(v)); $("places").append(b); tabs.set(v, b); }
  let shown = ""; const card = (s: DeviceStatus) => {
    const b = boardOf(s.id), project = projects.find((p) => p.id === s.project), bad = s.state === "failed" || s.state === "hung";
    if (shown !== s.id) { shown = s.id; $("card-name").textContent = b.name; $("card-facts").textContent = `${b.maker} · ${b.soc}\n${b.width * b.density} × ${b.height * b.density}, ${b.hz} Hz`; const keys = $("card-keys"); keys.textContent = ""; for (const k of b.keys) { const x = document.createElement("button"); x.type = "button"; x.textContent = k.name; x.addEventListener("pointerdown", (e) => { x.setPointerCapture?.(e.pointerId); press(b.id, k.name, true); }); for (const up of ["pointerup", "pointercancel"]) x.addEventListener(up, () => press(b.id, k.name, false)); x.dataset.key = k.name; keys.append(x); } }
    $("card-state").textContent = s.state === "running" ? `${project?.title ?? s.project}\n${s.fps} fps, ${s.ms.toFixed(1)} ms a frame` : bad ? `${project?.title ?? s.project} stopped\n${(s.error ?? "").split("\n")[0]}` : `${project?.title ?? s.project}\n${s.state}`; $("card-state").className = bad ? "bad" : "";
  };
  const hints: Partial<Record<View, string>> = { bench: "Every screen is live. Touch one, or open the laptop to change its code", laptop: "" }; let hintOff: ReturnType<typeof setTimeout> | undefined;
  const hint = (text: string) => { const h = $("hint"); clearTimeout(hintOff); if (text) { h.textContent = text; h.className = "on"; hintOff = setTimeout(() => { h.className = ""; }, 7000); } else h.className = ""; };
  rig.onView = (v) => { if (v === "laptop") { if (fresh) hub.show(fresh, "code"); fresh = null; } else if (v !== "bench") fresh = v; look.shown(v === "laptop"); hub.front = v === "bench" ? null : v; for (const [k, b] of tabs) b.className = k === v ? "on" : ""; const status = v !== "bench" && v !== "laptop" ? hub.slots.get(v)!.status : null; $("card").hidden = !status; if (status) { shown = ""; card(status); } hint(hints[v] ?? ""); keys.focus(v === "laptop"); if (v !== "laptop") hub.laptop?.leave(); resize(); };
  $("lamp").addEventListener("click", () => { lampOn = !lampOn; store.set("lamp", lampOn ? null : "off"); $("lamp").className = lampOn ? "on" : ""; }); $("lamp").className = lampOn ? "on" : "";
  $("card-code").addEventListener("click", () => onLaptop(shown as BoardId, "code")); $("card-debug").addEventListener("click", () => onLaptop(shown as BoardId, "devtools"));

  // ---- what is under the pointer ----
  const ray = new Raycaster(), at = new Vector2(), bodies: Mesh[] = [], targets: Object3D[] = [], what = new Map<Object3D, { screen?: Screen; key?: Key; body?: ScreenId }>();
  for (const s of bench.screens.values()) { targets.push(s.mesh); what.set(s.mesh, { screen: s }); }
  for (const k of bench.keys) k.mesh.traverse((o) => { if ((o as Mesh).isMesh) { targets.push(o); what.set(o, { key: k }); } });
  for (const id of DEVICE_IDS) { const f = FOCUS[id], w = { tab5: 134, d125: 180, stopwatch: 54, sticks3: 27, atoms3: 27, atoms3r: 27, corep4x: 58, mosaicox: 50 }[id], h = { tab5: 84, d125: 112, stopwatch: 54, sticks3: 50, atoms3: 27, atoms3r: 27, corep4x: 56, mosaicox: 50 }[id], b = new Mesh(new BoxGeometry(w / 1000, h / 1000, 0.02)); b.position.set(f.at[0] / 1000, f.at[1] / 1000, f.at[2] / 1000 - 0.014); b.rotation.set(-PLACES[id].lean * Math.PI / 180, PLACES[id].yaw * Math.PI / 180, 0, "YXZ"); b.updateMatrixWorld(); bodies.push(b); targets.push(b); what.set(b, { body: id }); }
  { const b = new Mesh(new BoxGeometry(0.304, 0.012, 0.212)); b.position.set(0.03, 0.006, -0.255); b.updateMatrixWorld(); const lid = new Mesh(new BoxGeometry(0.304, 0.212, 0.008)); lid.position.set(0.03, 0.11, -0.398); lid.rotation.x = -20 * Math.PI / 180; lid.updateMatrixWorld(); for (const x of [b, lid]) { targets.push(x); what.set(x, { body: "laptop" }); } }
  const under = (e: { clientX: number; clientY: number }): { screen?: Screen; key?: Key; body?: ScreenId } | undefined => { if (full.on) return full.has(e) ? { screen: bench.screens.get("laptop")! } : undefined; at.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(at, rig.camera); const h = ray.intersectObjects(targets, false)[0]; return h && what.get(h.object); };
  /** The place on a screen's plane, also beyond its edge: a drag may leave the glass. */
  const onScreen = (s: Screen, e: { clientX: number; clientY: number }): [number, number] | null => { if (full.on) return s.id === "laptop" ? full.at(e) : null; at.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(at, rig.camera); const p = plane(s, ray); return p && [p[0] * s.width, p[1] * s.height]; };
  const device = (id: ScreenId) => (id === "laptop" ? hub.laptop : hub.slots.get(id)!.device);
  const press = (id: BoardId, name: string, down: boolean) => { const key = boardOf(id).keys.find((k) => k.name === name); if (key) hub.press(id, key.bit, down); for (const b of $("card-keys").children) if ((b as HTMLElement).dataset.key === name && shown === id) b.className = down ? "on" : ""; for (const k of bench.keys) if (k.id === id && k.name === name) k.down = down; };

  interface Hold { x: number; y: number; x0: number; y0: number; far: boolean; screen?: Screen; key?: Key; body?: ScreenId; button: number }
  const holds = new Map<number, Hold>(); let spread = 0;
  canvas.addEventListener("pointerdown", (e) => {
    const u = under(e), h: Hold = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: false, button: e.button, body: u?.body ?? u?.screen?.id ?? u?.key?.id }; holds.set(e.pointerId, h); canvas.setPointerCapture?.(e.pointerId); e.preventDefault(); hint("");
    if (u?.key && e.button === 0) { h.key = u.key; if (u.key.name === "POWER") { u.key.down = true; hub.power(u.key.id, hub.slots.get(u.key.id)!.status.state === "off"); } else press(u.key.id, u.key.name, true); }
    else if (u?.screen) { const s = u.screen; if (s.id === "laptop" ? rig.view === "laptop" : e.button === 0) { h.screen = s; const p = onScreen(s, e); if (p) { if (s.id === "laptop") hub.laptop?.pointer(p[0], p[1], e.buttons); else if (boardOf(s.id).touch) device(s.id)?.touch(e.pointerId, "down", p[0], p[1]); else { const k = boardOf(s.id).keys[0]; if (k) { h.key = bench.keys.find((x) => x.id === s.id && x.name === k.name); press(s.id, k.name, true); } h.screen = undefined; } } } }
    listen(h, e); if (holds.size === 2) spread = gap();
  });
  /** The laptop takes the keyboard at the press, and again at the release: ThreeRT's web view drops the focus in between, and a
   *  phone shows its keyboard only for a finger that is lifted. A finger beside the laptop's screen puts the keyboard away. */
  const listen = (h: Hold, e: PointerEvent) => keys.focus(rig.view === "laptop" && (h.screen !== undefined || e.pointerType !== "touch"));
  const gap = () => { const [a, b] = [...holds.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  canvas.addEventListener("pointermove", (e) => {
    const h = holds.get(e.pointerId); if (full.on && e.pointerType !== "touch") look.near(e.clientX, e.clientY);
    if (!h) { const u = under(e); if (u?.screen?.id === "laptop" && rig.view === "laptop") { const p = onScreen(u.screen, e); if (p) hub.laptop?.pointer(p[0], p[1], 0); canvas.style.cursor = "none"; } else { hub.laptop?.leave(); canvas.style.cursor = full.on ? "default" : u ? "pointer" : "grab"; } return; }
    const dx = e.clientX - h.x, dy = e.clientY - h.y; h.x = e.clientX; h.y = e.clientY; if (Math.hypot(h.x - h.x0, h.y - h.y0) > 5) h.far = true;
    if (h.screen) { const p = onScreen(h.screen, e); if (p) { if (h.screen.id === "laptop") hub.laptop?.pointer(p[0], p[1], e.buttons); else device(h.screen.id)?.touch(e.pointerId, "move", p[0], p[1]); } return; }
    if (h.key || !h.far || full.on) return; canvas.style.cursor = "grabbing";
    if (holds.size === 2) { const g = gap(); if (spread) rig.zoom(Math.log(spread / g)); spread = g; if (h === [...holds.values()][0]) rig.pan(dx, dy, innerHeight); return; }
    if (h.button === 2 || e.shiftKey) rig.pan(dx, dy, innerHeight); else rig.orbit(dx, dy);
  });
  const release = (e: PointerEvent, cancel: boolean) => {
    const h = holds.get(e.pointerId); if (!h) return; holds.delete(e.pointerId); canvas.style.cursor = full.on ? "none" : "grab";
    if (h.key) { if (h.key.name === "POWER") h.key.down = false; else press(h.key.id, h.key.name, false); }
    if (h.screen) { const p = onScreen(h.screen, e) ?? [0, 0]; if (h.screen.id === "laptop") hub.laptop?.pointer(p[0], p[1], 0); else device(h.screen.id)?.touch(e.pointerId, cancel ? "cancel" : "up", p[0], p[1]); }
    if (!cancel && !h.far && h.button === 0 && h.body && h.body !== rig.view) rig.look(h.body);
    if (!cancel) listen(h, e);
  };
  canvas.addEventListener("pointerup", (e) => release(e, false)); canvas.addEventListener("pointercancel", (e) => release(e, true)); canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1; if (rig.view === "laptop" && !e.ctrlKey && under(e)?.screen?.id === "laptop") { hub.laptop?.scroll(e.deltaX * k, e.deltaY * k); return; } if (!full.on) rig.zoom(e.deltaY * k * (e.ctrlKey ? 0.01 : 0.0016)); }, { passive: false });
  canvas.addEventListener("dblclick", (e) => { if (!full.on && !under(e)) rig.look("bench"); });
  const keys = keyboard({
    typing: () => rig.view === "laptop", text: (event: TextEvent) => hub.laptop?.type(event),
    key(code, down, again) { const v = rig.view; if (code === "Escape") { if (down) rig.look("bench"); return true; } if (v === "bench" || v === "laptop") return false; const b = boardOf(v), k = code === "Space" || code === "Enter" ? b.keys[0] : b.keys.find((x) => `Key${x.name}` === code); if (!k) return false; if (!again) press(v, k.name, down); return true; },
  });

  // ---- frames ----
  let scale = Math.min(devicePixelRatio || 1, 2), slow = 0; const resize = () => { renderer.setPixelRatio(scale); renderer.setSize(innerWidth, innerHeight, false); rig.resize(innerWidth, innerHeight, 64 / innerHeight, (innerWidth > 860 ? 94 : 136) / innerHeight); full.resize(innerWidth, innerHeight, scale); look.full(full.on, full.box.y); dirty = true; }; addEventListener("resize", resize); rig.look("bench"); resize();
  const from = query.get("board") as View | null; if (from && from in FOCUS) rig.look(from);
  let last = performance.now(), nextCard = 0; const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; hub.tick(now); if (now > nextCard && rig.view !== "bench" && rig.view !== "laptop") { nextCard = now + 250; card(hub.slots.get(rig.view)!.status); }
    const goal = lampOn ? 1 : 0; if (lampAt !== goal) { lampAt = Math.abs(goal - lampAt) < 0.01 ? goal : lampAt + (goal - lampAt) * (1 - Math.exp(-dt * 7)); light.lamp.value = lampAt; lamp.intensity = 2.7 * lampAt; dirty = true; }
    if (rig.tick(dt)) dirty = true; if (bench.tick(dt)) dirty = true; if (dirty) { dirty = false; if (full.on) full.render(renderer); else renderer.render(scene, rig.camera); }
    // A machine that cannot keep up gets fewer pixels, not fewer frames.
    if (document.visibilityState === "visible" && dt > 0.024) slow += dt; else slow = Math.max(0, slow - dt * 2); if (slow > 2 && scale > 1) { scale = Math.max(1, scale * 0.8); slow = 0; resize(); }
    requestAnimationFrame(frame);
  };
  await renderer.compileAsync(scene, rig.camera); requestAnimationFrame(frame); $("load").className = "done"; setTimeout(() => $("load").remove(), 800);
  void hub.start(from && from !== "bench" && from !== "laptop" ? [from] : []).then(() => compiler.warm()).catch((e) => console.error(e));
  /** Where a point of a screen is on the page, for tests and the console. */
  const where = (id: ScreenId, x: number, y: number) => { const s = bench.screens.get(id)!; if (full.on) { const b = full.box; return [b.x + (x / s.width) * b.w, b.y + (y / s.height) * b.h]; } plane(s, ray); const c = s.mesh.userData.plane as Plane, u = x / s.width, v = y / s.height, p = new Vector3(c.o.x, c.o.y, c.o.z).addScaledVector(new Vector3(...c.u), u).addScaledVector(new Vector3(...c.v), v).project(rig.camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
  Object.assign(globalThis, { workbench: { hub, rig, bench, renderer, where, full } });
}
type Plane = { o: { x: number; y: number; z: number }; u: [number, number, number]; v: [number, number, number]; n: [number, number, number] };
function plane(s: Screen, ray: Raycaster): [number, number] | null {
  // The face is a flat rectangle: its corners in the mesh's own UVs give the plane once.
  const c = (s.mesh.userData.plane ??= corners(s.mesh)) as Plane, d = ray.ray.direction, p = ray.ray.origin, n = c.n, k = d.x * n[0]! + d.y * n[1]! + d.z * n[2]!; if (Math.abs(k) < 1e-6) return null;
  const t = ((c.o.x - p.x) * n[0]! + (c.o.y - p.y) * n[1]! + (c.o.z - p.z) * n[2]!) / k, q = [p.x + d.x * t - c.o.x, p.y + d.y * t - c.o.y, p.z + d.z * t - c.o.z], on = (a: number[]) => (q[0]! * a[0]! + q[1]! * a[1]! + q[2]! * a[2]!) / (a[0]! ** 2 + a[1]! ** 2 + a[2]! ** 2); return [on(c.u), on(c.v)];
}
function corners(mesh: Mesh) {
  const g = mesh.geometry, P = g.getAttribute("position"), T = g.getAttribute("uv"), v = [0, 0, 0].map(() => mesh.position.clone()); mesh.updateWorldMatrix(true, false);
  // Least squares over all points: position = o + u * U + v * V.
  let su = 0, sv = 0, suu = 0, svv = 0, suv = 0; const n = P.count, sums = [mesh.position.clone().set(0, 0, 0), mesh.position.clone().set(0, 0, 0), mesh.position.clone().set(0, 0, 0)]; for (let i = 0; i < n; i++) { const a = T.getX(i), b = T.getY(i); v[0]!.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); su += a; sv += b; suu += a * a; svv += b * b; suv += a * b; sums[0]!.add(v[0]!); sums[1]!.addScaledVector(v[0]!, a); sums[2]!.addScaledVector(v[0]!, b); }
  const mu = su / n, mv = sv / n, A = suu / n - mu * mu, B = svv / n - mv * mv, C = suv / n - mu * mv, D = A * B - C * C, m = sums[0]!.clone().divideScalar(n), x = sums[1]!.clone().divideScalar(n).addScaledVector(m, -mu), y = sums[2]!.clone().divideScalar(n).addScaledVector(m, -mv);
  const U = x.clone().multiplyScalar(B / D).addScaledVector(y, -C / D), V = y.clone().multiplyScalar(A / D).addScaledVector(x, -C / D), o = m.clone().addScaledVector(U, -mu).addScaledVector(V, -mv); return { o: { x: o.x, y: o.y, z: o.z }, u: U.toArray(), v: V.toArray(), n: U.clone().cross(V).normalize().toArray() };
}
start().catch((e) => { console.error(e); say(`This did not start: ${(e as Error).message ?? e}`); $("load-bar").hidden = true; });
