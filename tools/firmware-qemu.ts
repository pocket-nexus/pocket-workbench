#!/usr/bin/env bun
// The whole way to a real board without one: src/device/flasher.ts talks to QEMU's ESP32-S3 in download mode, writes the
// runtime and an app, and QEMU boots from what was written.   bun tools/firmware.ts --qemu && bun tools/firmware-qemu.ts
// The runtime is a build without the StickS3's display and power chips (firmware/qemu/main.c). QEMU has no ESP32-P4.
import { existsSync, readdirSync, readFileSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { board } from "../src/boards.ts";
import { Flasher, type FlashProgress } from "../src/device/flasher.ts";
import { SILICON } from "../src/device/firmware.ts";
import { pack } from "../src/device/pack.ts";
import { compile, loadProject } from "./assets.ts";
import { QEMU_OUT } from "./firmware.ts";
import { ROOT } from "./paths.ts";

const WORK = join(ROOT, ".build/firmware-qemu-run"), FLASH = join(WORK, "flash.bin"), EFUSE = join(WORK, "efuse.bin"), TIMER = [0x98, 0x80, 0x00, 0x60];
const verbose = Bun.argv.includes("--verbose"), sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** A SerialPort whose board is a QEMU. The USB interface of the chip resets it by DTR and RTS, and so does its RTC timer;
 *  QEMU has neither, so a reset is a new QEMU on the same flash image. */
class QemuPort extends EventTarget {
  readable: ReadableStream<Uint8Array> | null = null; writable: WritableStream<Uint8Array> | null = null; starts: string[] = []; written = 0;
  private machine?: Bun.Subprocess; private socket?: Bun.Socket; private out?: ReadableStreamDefaultController<Uint8Array>; private dtr = false; private rts = false; private armed = false; private changing = Promise.resolve(); private arrived?: () => void;
  /** QEMU connects to us with its first UART */
  private readonly server = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { open: (s) => { this.socket = s; this.arrived?.(); }, data: (s, bytes) => { if (s === this.socket) this.out?.enqueue(new Uint8Array(bytes)); }, error() {} } });
  constructor(private readonly qemu: string) { super(); }
  getInfo() { return { usbVendorId: 0x303a, usbProductId: 0x1001 }; }
  async open() {
    if (this.readable) throw new DOMException("already open", "InvalidStateError"); if (!this.machine) await this.start(false);
    this.readable = new ReadableStream({ start: (c) => void (this.out = c), cancel: () => void (this.out = undefined) });
    this.writable = new WritableStream({ write: async (bytes) => {
      await this.changing; this.written += bytes.length; for (let rest = bytes; rest.length; ) { const n = this.socket!.write(rest); rest = rest.subarray(Math.max(0, n)); if (rest.length) await sleep(1); }
      if (bytes[2] === 0x09 && TIMER.every((b, i) => bytes[9 + i] === b) && bytes[16]! & 0x80) setTimeout(() => void this.start(false), 15);
    } });
  }
  async close() { this.readable = this.writable = null; this.out = undefined; }
  async setSignals(s: SerialOutputSignals) {
    const before = this.rts; this.dtr = s.dataTerminalReady ?? this.dtr; this.rts = s.requestToSend ?? this.rts;
    if (this.dtr && !this.rts) this.armed = true; if (this.rts && !before) { const loader = this.armed; this.armed = false; await this.start(loader); }
  }
  private start(loader: boolean) { return (this.changing = this.changing.then(() => this.restart(loader))); }
  private async restart(loader: boolean) {
    await this.halt(); this.starts.push(loader ? "loader" : "app"); const arrived = new Promise<void>((done) => (this.arrived = done));
    this.machine = Bun.spawn([this.qemu, "-M", "esp32s3", "-m", "8M", "-display", "none", "-monitor", "none", "-serial", `tcp:127.0.0.1:${this.server.port}`, "-drive", `file=${FLASH},if=mtd,format=raw`,
      "-drive", `file=${EFUSE},if=none,format=raw,id=efuse`, "-global", "driver=nvram.esp32s3.efuse,property=drive,value=efuse", ...(loader ? ["-global", "driver=esp32s3.gpio,property=strap_mode,value=0x07"] : ["-global", "driver=ssi_psram,property=is_octal,value=true"])], { stdout: "ignore", stderr: verbose ? "inherit" : "ignore" });
    await arrived;
  }
  private async halt() { this.machine?.kill("SIGKILL"); await this.machine?.exited; this.machine = this.socket = undefined; }
  async stop() { await this.halt(); this.server.stop(true); }
}

const tools = join(homedir(), ".espressif/tools/qemu-xtensa"), newest = existsSync(tools) ? readdirSync(tools).sort().at(-1) : undefined, qemu = newest && join(tools, newest, "qemu/bin/qemu-system-xtensa");
if (!qemu || !existsSync(join(QEMU_OUT, "manifest.json"))) throw new Error("needs ESP-IDF's qemu-xtensa and the image of: bun tools/firmware.ts --qemu");
rmSync(WORK, { recursive: true, force: true }); mkdirSync(WORK, { recursive: true }); writeFileSync(FLASH, new Uint8Array(SILICON.sticks3.flashBytes).fill(0xff));
// The fuses say that the chip has 8 MB of PSRAM: PSRAM_CAP in word 4 of block 1.
const fuses = new Uint8Array(1024); fuses[40] = 1 << 3; writeFileSync(EFUSE, fuses);

const port = new QemuPort(qemu); for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => void port.stop().then(() => process.exit(1)));
const log = verbose ? (line: string) => console.log(`  ${line}`) : undefined, lines: string[] = [];
const flasher = new Flasher(port as unknown as SerialPort, { log, load: async (path) => new Uint8Array(readFileSync(join(QEMU_OUT, path.replace("firmware/sticks3/", "")))).buffer });
flasher.listen((line) => { lines.push(line); if (verbose && !line.startsWith("row ")) console.log(`  | ${line.slice(0, 160)}`); });
const check = (what: string, ok: boolean, more = "") => { console.log(`${ok ? "ok" : "FAILED"}  ${what}${more && `: ${more}`}`); if (!ok) process.exitCode = 1; };
/** waits for the runtime to have shown 60 frames */
async function ran() { for (let i = 0; i < 600 && !lines.some((l) => /frames, \d+ errors/.test(l)); i++) await sleep(100); const own = lines.splice(0); return { slot: own.find((l) => l.includes("slot:")) ?? "", frames: own.find((l) => /frames, \d+ errors/.test(l)) ?? "", picture: Bun.hash(own.filter((l) => l.startsWith("row ")).join("\n")).toString(16) }; }

const project = loadProject("pomodoro"), stick = board("sticks3");
async function image(change: (source: string) => string) {
  const p = { ...project, files: { ...project.files, "App.tsx": change(project.files["App.tsx"]!) } }, { program, diagnostics } = await compile(p, stick); if (!program) throw new Error(JSON.stringify(diagnostics)); return pack(program, p, stick);
}
async function write(what: string, app: Uint8Array) {
  const steps: string[] = [], bytes = port.written, wrong: FlashProgress[] = []; let part = 0;
  const done = await flasher.flash("sticks3", app, (p) => { if (steps.at(-1) !== p.step) { steps.push(p.step); part = 0; } if ((p.part ?? 0) < part || (p.part ?? 0) > 1) wrong.push(p); part = p.part ?? 0; });
  console.log(`${what}: ${done.ms} ms with the start, ${port.written - bytes} bytes sent for an app of ${app.length}, steps ${steps.join(" ")}`); check("the progress only grows", !wrong.length); return done;
}
const manifest = JSON.parse(readFileSync(join(QEMU_OUT, "manifest.json"), "utf8")), start = manifest.slot.offset as number;
const holds = (app: Uint8Array) => Buffer.from(app).equals(readFileSync(FLASH).subarray(start, start + app.length));
try {
  const empty = await flasher.probe(); console.log(empty);
  check("an empty StickS3 is found", empty.chip === "ESP32-S3" && empty.flashBytes === 8 << 20 && empty.boards.join() === "sticks3" && !empty.runtime);

  const first = await image((s) => s); check("the first time writes the runtime", (await write("runtime and app", first)).runtime); check("the flash holds the app", holds(first));
  const one = await ran(); check("the runtime admits the app", one.slot.includes("dev.pocketjs.workbench.pomodoro") && one.slot.includes(`${first.length} bytes`), one.slot); check("it runs", / 0 errors/.test(one.frames), one.frames);

  const again = await flasher.probe(); check("the runtime is recognised", again.runtime?.board === "sticks3" && again.runtime.version === manifest.version, JSON.stringify(again.runtime)); await flasher.leave();
  const same = await ran(); check("leave() starts the same app", same.slot === one.slot || same.slot.includes(`${first.length} bytes`), same.slot);

  const second = await image((s) => s.replace("#1c0f08", "#0f2840")); check("the second time leaves the runtime alone", !(await write("app alone", second)).runtime); check("the flash holds the other app", holds(second) && !holds(first));
  const two = await ran(); check("the runtime admits the other app", two.slot.includes(`${second.length} bytes`) && two.slot !== one.slot, two.slot); check("it runs", / 0 errors/.test(two.frames), two.frames); check("its picture is another one", two.picture !== one.picture && same.picture === one.picture);
  check("resets", port.starts.join() === "app,loader,app,loader,app,loader,app", port.starts.join());
} finally { await flasher.close(); await port.stop(); }
