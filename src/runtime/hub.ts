// The bench without its picture: the boards, the laptop, their projects, and what passes between them.
// No DOM and no three.js, so tools/sim.ts runs the whole of it in Bun.
import { LAPTOP, type BenchToDesktop, type Board, type BoardId, type BoardShape, type CompileResult, type DesktopToBench, type DeviceStatus, type Program, type Project, type ThemeId, type Usb } from "../contract.ts";
import { Device } from "./device.ts";
import { levels } from "./levels.ts";

export interface HubOptions {
  boards: readonly Board[]; projects: Project[];
  /** what a project compiles to when nobody has changed it, made ahead of time: `${project}.${board}` */
  prebuilt: (project: string, board: BoardId | "laptop") => Promise<Program | undefined>;
  compile: (project: Project, board: BoardShape) => Promise<Omit<CompileResult, "id">>;
  spawn: () => Worker; wasm: ArrayBuffer; desktop: Project | Program;
  store: { get(key: string): string | null; set(key: string, value: string | null): void };
  language: string;
  /** milliseconds of a display frame the boards may use when they run on the page's own thread (inline.ts) */ budget?: number;
  /** a new picture of a screen, valid during the call; null when it goes dark */
  picture: (id: BoardId | "laptop", pixels: Uint8Array<ArrayBuffer> | null, all?: ArrayBuffer) => void;
  look?: (at: BoardId | "laptop" | "bench") => void; copy?: (text: string) => void; link?: (url: string) => void;
  /** a board's state changed */ changed?: (status: DeviceStatus) => void;
  /** the desktop took another look */ theme?: (theme: ThemeId) => void; full?: () => void;
  /** the laptop stopped by itself and starts again */ restarted?: () => void;
  usb?: UsbPort;
}
/** The board on the cable. It tells the hub what happens through `usbChanged` and `usbLog`. */
export interface UsbPort { readonly status: Usb; connect(): Promise<void>; disconnect(): Promise<void>; named(id: BoardId): void; /** `program` was built for this board */ install(id: BoardId, project: Project, program: Program): Promise<void> }
interface Slot { board: Board; device?: Device; status: DeviceStatus; program?: Program; /** newest build wins */ build: number; /** what a seek plays: the whole session, also when the replayed guest has only got as far as the last seek */ tape?: { frames?: number }; down: Set<number>; /** the desktop shows this board: how wide, and the newest picture it has not got yet */ watched?: { pixels: number; next?: { width: number; height: number; rgba: ArrayBuffer } } }
const STATUS_MS = 250, /** a laptop that stops again this soon stays off */ TWICE = 5000;

export class Hub {
  readonly slots = new Map<BoardId, Slot>(); laptop?: Device; laptopError?: string;
  private selected: BoardId | null = null; private nextPreview = 0; private nextStatus = 0; private restarted = -Infinity; private tape: { id: BoardId; frame: number } | null = null; private desktopProgram?: Program;
  private readonly edits = new Map<string, Record<string, string>>();

  constructor(readonly o: HubOptions) {
    for (const b of o.boards) this.slots.set(b.id, { board: b, build: 0, down: new Set(), status: { id: b.id, state: "off", project: b.project, fps: 0, ms: 0, memory: 0, frame: 0 } });
    for (const p of o.projects) { const kept = o.store.get(`edit:${p.id}`); if (kept) try { this.edits.set(p.id, JSON.parse(kept)); } catch { /* not ours */ } }
  }
  project(id: string): Project | undefined { const p = this.o.projects.find((x) => x.id === id); return p && { ...p, files: { ...p.files, ...this.edits.get(id) } }; }
  private slot(id: BoardId) { return this.slots.get(id)!; }
  show(id: BoardId, app: "code" | "devtools") { this.tell({ t: "show", id, app }); }
  /** What the desktop kept from the last visit, or since then. */
  get kept(): Record<string, string> { try { return JSON.parse(this.o.store.get("desktop") ?? "{}") as Record<string, string>; } catch { return {}; } }
  theme(theme: ThemeId) { this.tell({ t: "theme", theme }); }
  usbChanged() { if (this.o.usb) this.tell({ t: "usb", usb: { ...this.o.usb.status } }); }
  usbLog(id: BoardId, text: string) { this.tell({ t: "log", id, level: /^E \(|error|panic/i.test(text) ? "error" : /^W \(/.test(text) ? "warn" : "log", text, frame: 0, usb: true }); }
  private tell(m: BenchToDesktop) { this.laptop?.bench(m); }

  /** Start the laptop, then the boards one after another, the ones asked for first. */
  async start(first: BoardId[] = []) {
    const boards = [...new Set([...first, ...this.o.boards.map((b) => b.id)])];
    await Promise.all([this.bootLaptop(), ...boards.map((id) => this.run(id, this.o.store.get(`board:${id}`) ?? this.slot(id).board.project))]);
  }
  async bootLaptop() {
    let program = this.desktopProgram; const d = this.o.desktop;
    if (!program) { if ("js" in d) program = d; else { const r = await this.o.compile(d, LAPTOP); if (!r.program) throw new Error(`desktop: ${r.diagnostics.map((x) => `${x.file}:${x.line}:${x.column} ${x.message}`).join("\n")}`); program = r.program; } this.desktopProgram = program; }
    this.laptop?.stop(); this.laptopError = undefined;
    this.laptop = new Device({ spawn: this.o.spawn, wasm: this.o.wasm, program, board: LAPTOP, bench: true }, {
      picture: (px, all) => this.o.picture("laptop", px, all), bench: (m) => void this.fromDesktop(m),
      log: (level, text) => console[level]("[laptop]", text), failed: (phase, message) => {
        this.laptopError = message; console.error("[laptop]", phase, message); this.o.picture("laptop", null); for (const s of this.slots.values()) s.watched = undefined;
        // Saved text and settings are the hub's: a desktop that stopped comes back with them.
        const now = performance.now(); if (now - this.restarted < TWICE) return; this.restarted = now; void this.bootLaptop().then(() => this.o.restarted?.());
      },
    });
  }

  private set(s: Slot, change: Partial<DeviceStatus>) { Object.assign(s.status, change); if (!("error" in change) && change.state) delete s.status.error; this.nextStatus = 0; this.o.changed?.(s.status); }
  /** Compile a project and start it on a board, as `pocket dev` does in a browser. The old app keeps running until the build is done. */
  async run(id: BoardId, projectId: string, usb = false): Promise<boolean> {
    const s = this.slot(id), project = this.project(projectId), turn = ++s.build; if (!project) return false;
    const before = s.status.state; this.set(s, { state: "building" }); let result: Omit<CompileResult, "id"> | undefined;
    if (!this.edits.has(projectId)) { const program = await this.o.prebuilt(projectId, id); if (program) result = { ok: true, ms: 0, program, diagnostics: [] }; }
    result ??= await this.o.compile(project, s.board);
    if (turn !== s.build) return false;
    this.tell({ t: "built", id, project: projectId, ok: result.ok, ms: result.ms, bytes: result.program ? result.program.js.length + result.program.pak.length : 0, diagnostics: result.diagnostics });
    if (!result.program) { this.set(s, { state: s.device && s.device.state !== "stopped" ? "running" : before === "building" ? "off" : before, error: result.diagnostics[0]?.message }); return false; }
    s.program = result.program; s.status.project = projectId; if (projectId === s.board.project) this.o.store.set(`board:${id}`, null); else this.o.store.set(`board:${id}`, projectId);
    this.boot(s); if (usb) void this.o.usb?.install(id, project, result.program); return true;
  }
  private boot(s: Slot, replay?: { tape: unknown; pauseAt: number }) {
    const id = s.board.id; s.device?.stop(); if (!s.program) return; if (!replay) s.tape = undefined; this.set(s, { state: "booting", frame: 0, ms: 0, fps: 0 });
    s.device = new Device({ spawn: this.o.spawn, wasm: this.o.wasm, program: s.program, board: s.board, replay }, {
      picture: (px, all) => { this.o.picture(id, px, all); if (s.watched) s.watched.next = pictureFor(s.board, all, s.watched.pixels); },
      ready: () => { this.set(s, { state: replay ? "paused" : "running" }); if (this.selected === id) s.device!.listen(true); if (s.watched) s.device!.redraw(); },
      failed: (phase, message) => { this.set(s, { state: phase === "hung" ? "hung" : "failed", error: message }); this.tell({ t: "log", id, level: "error", text: message, frame: s.status.frame }); this.o.picture(id, null); },
      log: (level, text, frame) => this.tell({ t: "log", id, level, text, frame }),
      dev: (line) => this.fromGuest(s, line),
    });
  }
  power(id: BoardId, on: boolean) {
    const s = this.slot(id); if (on) { if (s.program) this.boot(s); else void this.run(id, s.status.project); return; }
    s.build++; s.device?.stop(); s.device = undefined; this.set(s, { state: "off", fps: 0, ms: 0, memory: 0, frame: 0 }); this.o.picture(id, null);
  }
  private fromGuest(s: Slot, line: string) {
    const id = s.board.id; let m: { t?: string; tape?: unknown }; try { m = JSON.parse(line); } catch { return; }
    if (m.t === "log") return;
    // A seek asks for the tape, then plays it into a fresh start of the same build.
    if (m.t === "tape" && this.tape?.id === id) { const frame = this.tape.frame, tape = (m.tape ?? m) as { frames?: number }; this.tape = null; if ((tape.frames ?? 0) >= (s.tape?.frames ?? 0)) s.tape = tape; this.boot(s, { tape: s.tape, pauseAt: frame }); return; }
    if (this.selected === id) this.tell({ t: "dev", id, line });
  }

  async fromDesktop(m: DesktopToBench) {
    switch (m.t) {
      case "hello": {
        this.tell({ t: "welcome", boards: [...this.o.boards], projects: this.o.projects.map(({ files: _, ...p }) => p), kept: this.kept, language: this.o.language }); this.usbChanged(); this.nextStatus = 0; break;
      }
      case "select": if (this.selected && this.selected !== m.id) this.slot(this.selected).device?.listen(false); this.selected = m.id; if (m.id) { this.slot(m.id).device?.listen(true); this.slot(m.id).device?.dev('{"t":"getTree"}'); } break;
      case "open": { const project = this.project(m.project); if (project) this.tell({ t: "project", project, edited: Object.keys(this.edits.get(m.project) ?? {}) }); break; }
      case "save": {
        const p = this.o.projects.find((x) => x.id === m.project); if (!p) break; const e = this.edits.get(m.project) ?? {};
        if (p.files[m.path] === m.text) delete e[m.path]; else e[m.path] = m.text;
        if (Object.keys(e).length) this.edits.set(m.project, e); else this.edits.delete(m.project);
        this.o.store.set(`edit:${m.project}`, this.edits.has(m.project) ? JSON.stringify(e) : null); this.tell({ t: "saved", project: m.project, path: m.path }); break;
      }
      case "revert": this.edits.delete(m.project); this.o.store.set(`edit:${m.project}`, null); await this.fromDesktop({ t: "open", project: m.project }); break;
      case "run": await this.run(m.id, m.project, m.usb); break;
      case "usb": if (m.do === "connect") await this.o.usb?.connect(); else if (m.do === "name") this.o.usb?.named(m.id); else await this.o.usb?.disconnect(); break;
      case "touch": this.slot(m.id).device?.touch(DESKTOP, m.phase, m.x, m.y); break;
      case "full": this.o.full?.(); break;
      case "power": this.power(m.id, m.on); break;
      case "reboot": this.boot(this.slot(m.id)); break;
      case "dev": {
        const s = this.slot(m.id); let c: { t: string; frame?: number; tape?: unknown }; try { c = JSON.parse(m.line); } catch { break; }
        if (c.t === "seek") { this.tape = { id: m.id, frame: Math.max(0, Math.floor(c.frame ?? 0)) }; s.device?.dev('{"t":"dumpTape"}'); break; }
        if (c.t === "replay") { this.boot(s, { tape: c.tape, pauseAt: 0 }); break; }
        s.device?.dev(m.line); if (c.t === "pause") this.set(s, { state: "paused" }); if (c.t === "resume") this.set(s, { state: "running" }); break;
      }
      case "watch": { const s = this.slot(m.id), pixels = m.pixels ?? 0, finer = pixels > (s.watched?.pixels ?? -1); s.watched = m.on ? { pixels, next: s.watched?.next } : undefined; if (m.on && finer) s.device?.redraw(); break; }
      case "press": this.press(m.id, m.bit, m.down); break;
      case "look": this.o.look?.(m.at); break;
      case "copy": this.o.copy?.(m.text); break;
      case "link": this.o.link?.(m.url); break;
      case "keep": this.o.store.set("desktop", JSON.stringify({ ...this.kept, [m.key]: m.value })); if (m.key === "theme") this.o.theme?.(m.value as ThemeId); break;
    }
  }
  press(id: BoardId, bit: number, down: boolean) { const s = this.slot(id); if (down) s.down.add(bit); else s.down.delete(bit); const hold = s.board.keys.find((k) => k.bit === bit)?.hold; if (hold) s.device?.click(bit, hold, down); else s.device?.press(bit, down); }
  pressed(id: BoardId): ReadonlySet<number> { return this.slot(id).down; }

  /** The one in front of the camera: without workers it gets its turn first. */
  front: BoardId | "laptop" | null = null; private first = 0;
  /** Once a display frame. */
  tick(now: number) {
    const budget = this.o.budget, laptop = this.laptop;
    // The newest pictures go along with the laptop's turn: one that is late never piles them up. Where one thread does it all, half the rate is enough.
    if (laptop && !laptop.busy && laptop.state === "running" && now >= this.nextPreview) { this.nextPreview = now + (budget !== undefined || laptop.ms > 14 ? 30 : 0); for (const s of this.slots.values()) { const p = s.watched?.next; if (p) { s.watched!.next = undefined; laptop.preview(s.board.id, p.width, p.height, p.rgba); } } }
    if (budget === undefined) { this.laptop?.tick(now); for (const s of this.slots.values()) s.device?.tick(now); }
    else {
      // One thread for all: the rest take turns until the time is up, and go on with the next one in the next frame.
      const t0 = performance.now(), all = [this.laptop, ...[...this.slots.values()].map((s) => s.device)], front = this.front === "laptop" ? this.laptop : this.front ? this.slots.get(this.front)?.device : undefined; front?.tick(now);
      for (let i = 0; i < all.length && performance.now() - t0 < budget; i++) { const d = all[this.first]; this.first = (this.first + 1) % all.length; if (d !== front) d?.tick(now); }
    }
    for (const s of this.slots.values()) { const d = s.device; if (!d) continue; s.status.fps = d.fps; s.status.ms = d.ms; s.status.memory = d.memory; s.status.frame = d.frame; }
    if (now >= this.nextStatus && this.laptop?.state === "running") { this.nextStatus = now + STATUS_MS; this.tell({ t: "status", devices: [...this.slots.values()].map((s) => ({ ...s.status })) }); }
  }
}
/** The desktop's finger among those of the bench, whose ids are a browser's: they start at 0. */
const DESKTOP = -1;
/** The smallest copy of a board's picture (levels.ts) that is as wide as it is drawn. */
export function pictureFor(b: BoardShape & { width: number; height: number; round?: boolean }, all: ArrayBuffer, pixels: number): { width: number; height: number; rgba: ArrayBuffer } {
  const l = levels(b.width * b.density, b.height * b.density).filter((x, i) => !i || x.width >= pixels).at(-1)!; const rgba = all.slice(l.at, l.at + l.width * l.height * 4);
  if (b.round) {
    // The glass ends at the circle: what the driver draws beside it is not seen.
    const px = new Uint32Array(rgba), r = l.width / 2; for (let y = 0; y < l.height; y++) { const d = y + 0.5 - r, in_ = Math.max(0, Math.round(r - Math.sqrt(Math.max(0, r * r - d * d)))), at = y * l.width; px.fill(0, at, at + in_); px.fill(0, at + l.width - in_, at + l.width); }
  }
  return { width: l.width, height: l.height, rgba };
}
