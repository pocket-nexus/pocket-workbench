// The board on the USB cable: the visitor picks its port, says which board it is, and Run writes to it (Web Serial).
import type { Board, BoardId, Program, Project, Usb } from "../contract.ts";
import type { UsbPort } from "../runtime/hub.ts";

/** src/device/flasher.ts: talks to one board, also after the browser gave its port another object. */
export interface Link {
  readonly port: SerialPort;
  /** resets the board into its loader and reads what it is */
  probe(): Promise<{ chip: string; runtime?: { board: BoardId; version: string }; boards: BoardId[] }>;
  /** writes the app, and first the runtime where the board has none or another one; then starts it */
  flash(board: BoardId, image: Uint8Array, on: (p: { step: NonNullable<Usb["step"]>; part?: number }) => void): Promise<{ runtime: boolean }>;
  /** back from the loader to the app that is on it */
  leave(): Promise<void>;
  /** what the running app prints, line by line */
  listen(on: (line: string) => void): () => void;
  close(): Promise<void>;
}
export interface Flashing { link(port: SerialPort): Link; pack(program: Program, project: Project, board: Board): Promise<Uint8Array> }
/** The part of navigator.serial that is used. */
export interface Ports extends Pick<EventTarget, "addEventListener"> { requestPort(options?: { filters?: { usbVendorId: number }[] }): Promise<SerialPort> }

/** The boards carry Espressif's own USB interface; the others are the usual converters, should one sit between. */
const FILTERS = [0x303a, 0x1a86, 0x10c4, 0x0403].map((usbVendorId) => ({ usbVendorId }));
/** A board that restarts takes its port away for a moment. */
const RESTART = 1500;
const NO_SERIAL = "Open this page in Chrome or Edge on a computer to write to a board. Everything else on this bench works here too.";

export class UsbBoard implements UsbPort {
  status: Usb; private port?: SerialPort; private link?: Link; private quiet?: () => void; private tools?: Promise<Flashing>;
  /** the newest build waits while one is written */ private next?: () => Promise<void>; private busy = false; /** its port went away; it may only be restarting */ private away?: ReturnType<typeof setTimeout>;
  constructor(private readonly o: { ports?: Ports; boards: readonly Board[]; /** the flasher's code, fetched when it is first needed */ load: () => Promise<Flashing>; changed: () => void; /** milliseconds until a port that went away counts as unplugged */ patience?: number; log: (id: BoardId, line: string) => void }) {
    this.status = o.ports ? { state: "none" } : { state: "none", cannot: NO_SERIAL };
    // During writing the flasher waits for the board itself.
    o.ports?.addEventListener("disconnect", (e) => {
      if (e.target !== this.at() || this.busy || this.status.state === "none") return; clearTimeout(this.away);
      this.away = setTimeout(() => { if (this.busy) return; void this.drop(); this.set({ ...this.status, state: "failed", error: `The ${this.name()} was unplugged. Plug it in again to go on.` }); this.gone = true; }, o.patience ?? RESTART);
    });
    o.ports?.addEventListener("connect", (e) => {
      const port = e.target as SerialPort, old = this.at()?.getInfo(), info = port.getInfo?.(); if (!old || !info || old.usbVendorId !== info.usbVendorId || old.usbProductId !== info.usbProductId) return;
      clearTimeout(this.away); if (!this.gone || this.busy) return; this.gone = false; this.port = port;
      const { error: _, step: __, part: ___, ...before } = this.status; if (!before.board) return this.set({ state: "none" }); this.set({ ...before, state: "ready" }); void this.open().then((l) => this.hear(l)).catch(() => {});
    });
  }
  /** unplugged, and said so */ private gone = false;
  private at() { return this.link?.port ?? this.port; }
  private set(s: Usb) { this.status = s; this.o.changed(); }
  private name(id = this.status.board) { return this.o.boards.find((b) => b.id === id)?.name ?? "board"; }
  private fail(e: unknown) { const { step: _, part: __, cannot: ___, ...s } = this.status; this.set({ ...s, state: "failed", error: (e as Error)?.message || String(e) }); }
  private code() { return (this.tools ??= this.o.load().catch((e) => { this.tools = undefined; throw e; })); }
  private async open(): Promise<Link> { if (!this.port) throw new Error("No board is connected."); return (this.link ??= (await this.code()).link(this.port)); }
  private hear(l: Link) { const id = this.status.board; this.quiet?.(); if (id) this.quiet = l.listen((line) => this.o.log(id, line)); }
  private async drop() { clearTimeout(this.away); this.quiet?.(); this.quiet = undefined; this.port = this.at(); const l = this.link; this.link = undefined; await l?.close().catch(() => {}); }

  async connect() {
    if (!this.o.ports || this.busy || this.status.state === "asking") return; const before = this.status; this.busy = true; void this.code().catch(() => {});
    try {
      this.set({ state: "asking" }); let port: SerialPort; try { port = await this.o.ports.requestPort({ filters: FILTERS }); }
      catch (e) { if ((e as Error).name === "NotFoundError") this.set(before.state === "failed" ? { state: "none" } : before); else if ((e as Error).name === "SecurityError") this.fail(new Error("The browser opens its list of ports only right after a click. Try it once more.")); else this.fail(e); return; }
      await this.drop(); this.gone = false; this.port = port; this.set({ state: "checking" }); const l = await this.open(), found = await l.probe(), { chip, runtime, boards } = found;
      if (runtime && boards.includes(runtime.board)) { await l.leave(); this.set({ state: "ready", chip, board: runtime.board, runtime: runtime.version }); this.hear(l); }
      else if (boards.length) this.set({ state: "which", chip, boards }); else throw new Error(`This board has an ${chip}, but it is none of those that take an app from this page: ${this.o.boards.filter((b) => b.flash).map((b) => b.name).join(", ")}.`);
    } catch (e) { await this.drop(); this.fail(e); } finally { this.busy = false; }
  }
  async disconnect() { if (this.busy) return; await this.drop(); this.port = undefined; this.set(this.o.ports ? { state: "none" } : { state: "none", cannot: NO_SERIAL }); }
  /** the visitor said which board it is */
  named(id: BoardId) { this.set({ ...this.status, state: "ready", board: id }); }
  async install(id: BoardId, project: Project, program: Program): Promise<void> {
    if (!this.port || this.status.board !== id) return; const job = () => this.write(id, project, program); if (this.busy) { this.next = job; return; }
    this.busy = true; try { let todo: (() => Promise<void>) | undefined = job; while (todo) { await todo(); todo = this.next; this.next = undefined; } } finally { this.busy = false; }
  }
  private async write(id: BoardId, project: Project, program: Program) {
    const { error: _, step: __, part: ___, ...known } = this.status, first = known.runtime ? "app" as const : "runtime" as const; let now: Usb = { ...known, state: "writing", project: project.id }, told = -1;
    this.gone = false; this.set({ ...now, step: first }); this.quiet?.(); this.quiet = undefined;
    try {
      const { pack } = await this.code(), l = await this.open(), image = await pack(program, project, this.o.boards.find((b) => b.id === id)!);
      await l.flash(id, image, ({ step, part }) => {
        const at = step === "connect" || step === "check" ? first : step, tell = part === undefined ? -1 : Math.floor(part * 100); if (at === this.status.step && tell === told) return; told = tell;
        // Another version was on it: the step stays in the list once it is done.
        if (at === "runtime" && now.runtime) { const { runtime: _r, ...rest } = now; now = rest; }
        this.set({ ...now, step: at, ...(part === undefined ? {} : { part }) });
      });
      this.set({ ...now, state: "ready", runtime: known.runtime ?? "new" }); this.hear(l);
    } catch (e) { await this.drop(); this.fail(e); }
  }
}
