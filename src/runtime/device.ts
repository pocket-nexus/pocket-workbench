// The page's side of a board: one worker, one turn in flight, input kept until a turn has seen it.
import type { BenchToDesktop, BoardShape, Contact, DesktopToBench, Facts, FromDevice, Program, TextEvent, ToDevice } from "../contract.ts";

export interface DeviceEvents {
  /** the screen changed; `pixels` is only valid during the call; `all` also holds its smaller copies (levels.ts) */
  picture(pixels: Uint8Array<ArrayBuffer>, all: ArrayBuffer): void;
  ready?(ms: number): void;
  failed(phase: "boot" | "frame" | "hung", message: string): void;
  dev?(line: string): void;
  log?(level: "log" | "warn" | "error", text: string, frame: number): void;
  bench?(message: DesktopToBench): void;
}
export interface DeviceOptions {
  /** a worker running device.worker.ts */
  spawn(): Worker;
  wasm: ArrayBuffer; program: Program; board: BoardShape & { width: number; height: number };
  bench?: boolean; replay?: { tape: unknown; pauseAt: number };
}
const HUNG = 3000;
/** The part of a second a board may fall behind before turns are dropped. */
const LATE = 0.1;

export class Device {
  readonly worker: Worker; state: "booting" | "running" | "stopped" = "booting";
  frame = 0; ms = 0; memory = 0; cursor = "default"; fps = 0; /** a turn is out */ get busy() { return this.asked !== 0; }
  private asked = 0; private due = 0; private last = 0; private turns = 0; private second = 0;
  private readonly contacts = new Map<number, Contact & { seen: boolean; up: boolean }>();
  private pointerAt: { x: number; y: number } | null = null; private held = 0; private latched = 0; private wheel: [number, number] = [0, 0];
  private keys = 0; private tapped = 0; private clicks = new Map<number, { hold: number; turns: number }>(); private text: TextEvent[] = [];

  constructor(readonly options: DeviceOptions, private readonly on: DeviceEvents) {
    this.worker = options.spawn(); const { board, wasm, program, bench, replay } = options;
    this.worker.onmessage = (e: MessageEvent<FromDevice>) => this.receive(e.data);
    this.worker.onerror = (e) => { e.preventDefault?.(); this.stop(); on.failed("boot", e.message || "the worker did not start"); };
    this.asked = performance.now();
    this.post({ t: "boot", wasm, program, width: board.width, height: board.height, density: board.density, hz: board.hz, host: board.target, bench, replay });
  }
  private post(m: ToDevice, transfer: Transferable[] = []) { this.worker.postMessage(m, transfer); }
  private receive(m: FromDevice) {
    if (this.state === "stopped") return;
    if (m.t === "turn") {
      this.asked = 0; this.frame = m.frame; this.ms += (m.ms - this.ms) * 0.1; this.memory = m.memory; this.cursor = m.cursor ?? "default";
      if (m.pixels) { { const { width, height, density } = this.options.board; this.on.picture(new Uint8Array(m.pixels, 0, width * height * density * density * 4), m.pixels); } this.post({ t: "buffer", buffer: m.pixels }, [m.pixels]); }
    } else if (m.t === "ready") { this.asked = 0; this.state = "running"; this.on.ready?.(m.ms); }
    else if (m.t === "failed") { this.stop(); this.on.failed(m.phase, m.message); }
    else if (m.t === "dev") this.on.dev?.(m.line);
    else if (m.t === "log") this.on.log?.(m.level, m.text, m.frame);
    else if (m.t === "bench") this.on.bench?.(m.message);
  }
  /** Called once a display frame. `now` in milliseconds. */
  tick(now: number) {
    if (this.state === "stopped") return;
    if (this.asked) { if (performance.now() - this.asked > (this.state === "booting" ? HUNG * 5 : HUNG)) { this.stop(); this.on.failed("hung", "The app has not returned from a frame for 3 seconds. It was stopped."); } return; }
    const hz = this.options.board.hz, dt = Math.min(LATE, Math.max(0, (now - this.last) / 1000)); this.last = now; this.due = Math.min(this.due + dt * hz, LATE * hz);
    if (now - this.second >= 1000) { this.fps = Math.round(this.turns * 1000 / Math.max(1, now - this.second)); this.turns = 0; this.second = now; }
    // A display of the board's own rate gets one turn a frame; the slack absorbs its jitter.
    const n = Math.floor(this.due + 0.25); if (n < 1) return;
    this.due -= n; this.turns += n; this.asked = performance.now(); this.post({ t: "turn", facts: this.sample(), turns: n });
  }
  private sample(): Facts {
    for (const c of this.clicks.values()) if (++c.turns === Math.round(this.options.board.hz / 2)) this.tapped |= c.hold;
    const f: Facts = { buttons: this.keys | this.tapped }; this.tapped = 0;
    if (this.options.board.touch) { f.contacts = []; for (const [id, c] of this.contacts) { if (c.up && c.seen) { this.contacts.delete(id); continue; } c.seen = true; f.contacts.push({ surface: 0, id: c.id, x: c.x, y: c.y, cancelled: c.cancelled }); } }
    if (this.options.board.pointer) { if (this.pointerAt) f.pointer = { surface: 0, ...this.pointerAt, buttons: this.held | this.latched }; this.latched = 0; if (this.wheel[0] || this.wheel[1]) { f.scroll = this.wheel; this.wheel = [0, 0]; } if (this.text.length) f.text = this.text.splice(0); }
    return f;
  }
  // ---- input, in logical pixels ----
  touch(pointer: number, phase: "down" | "move" | "up" | "cancel", x: number, y: number) {
    let c = this.contacts.get(pointer);
    if (phase === "down") { const used = new Set([...this.contacts.values()].map((k) => k.id)); let id = 0; while (used.has(id)) id++; if (id >= (this.options.board.contacts ?? 1)) return; c = { surface: 0, id, x, y, cancelled: false, seen: false, up: false }; this.contacts.set(pointer, c); return; }
    if (!c || c.up) return; c.x = x; c.y = y; if (phase === "up") c.up = true; if (phase === "cancel") { c.cancelled = true; c.up = true; }
  }
  pointer(x: number, y: number, buttons: number) { this.pointerAt = { x, y }; this.held = buttons; this.latched |= buttons; }
  leave() { if (!this.held) this.pointerAt = null; }
  scroll(dx: number, dy: number) { this.wheel[0] += dx; this.wheel[1] += dy; }
  type(event: TextEvent) { this.text.push(event); }
  /** A key whose firmware tells a click from a hold. */
  click(bit: number, hold: number, down: boolean) { const c = this.clicks.get(bit); if (down) { if (!c) this.clicks.set(bit, { hold, turns: 0 }); return; } this.clicks.delete(bit); if (c && c.turns < Math.round(this.options.board.hz / 2)) this.tapped |= bit; }
  press(bit: number, down: boolean) { if (down) { this.keys |= bit; this.tapped |= bit; } else this.keys &= ~bit; }
  // ---- DevTools and the desktop ----
  dev(line: string) { this.post({ t: "dev", line }); }
  listen(on: boolean) { this.post({ t: "listen", on }); }
  redraw() { this.post({ t: "redraw" }); }
  bench(message: BenchToDesktop) { this.post({ t: "bench", message }); }
  preview(id: import("../contract.ts").BoardId, width: number, height: number, rgba: ArrayBuffer) { this.post({ t: "preview", id, width, height, rgba }, [rgba]); }
  stop() { if (this.state === "stopped") return; this.state = "stopped"; this.fps = 0; this.worker.onmessage = null; this.worker.terminate(); }
}
