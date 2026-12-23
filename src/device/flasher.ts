// Puts an app on a real board over Web Serial: the board's generic runtime (firmware/) when it has none, another board's or
// another version, then the app into the flash partition that the runtime reads. esptool-js speaks to the chip's loader.
import { ESPLoader } from "esptool-js";
import { zlibSync } from "fflate";
import { board as boardOf } from "../boards.ts";
import type { BoardId } from "../contract.ts";
import { FLASH_BOARDS, hex, isFlashBoard, MARKER, readMarker, sha256, SILICON, type FirmwareManifest, type FlashBoard } from "./firmware.ts";
import { FlashError, Link } from "./link.ts";
import { md5 } from "./md5.ts";
export { FlashError };

export type FlashStep = "connect" | "check" | "runtime" | "app" | "start";
export interface FlashProgress { step: FlashStep; /** 0 to 1 within the step, left out while unknown */ part?: number }
export interface Found {
  /** "ESP32-S3" */
  chip: string;
  flashBytes: number;
  /** the generic runtime that is on it */
  runtime?: { board: BoardId; version: string };
  /** boards this chip and flash size may be, likeliest first */
  boards: BoardId[];
}
export interface FlasherOptions {
  /** one of the page's files, e.g. "firmware/tab5/manifest.json" */
  load(path: string): Promise<ArrayBuffer>;
  log?(line: string): void;
}

/** Espressif's own USB interface, which all four boards have on their USB port. The chip runs it, so its resets are visible there. */
const NATIVE = 0x303a;
/** Compared, written and verified at once: whole erase blocks. */
const PIECE = 0x40000;
/** Registers that esptool uses and esptool-js leaves out. `boot` holds the flag that forces the loader after a reset; `straps`
 *  shows in bit 3 whether the chip started normally. The timer resets the whole chip, also after a start with the button held. */
const REGISTERS = {
  "ESP32-S3": { boot: [0x6000812c, 1], straps: 0x60004038, timer: { config: 0x60008098, limit: 0x6000809c, lock: 0x600080b0, key: 0x50d83aa1 }, guard: { config: 0x600080b4, feed: 1 << 31, lock: 0x600080b8, key: 0x8f1d312a } },
  "ESP32-P4": { boot: [0x50110008, 4], straps: 0x500e0038, timer: { config: 0x50116000, limit: 0x50116004, lock: 0x50116018, key: 0x50d83aa1 }, guard: undefined },
} as const;
const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const mb = (bytes: number) => `${+(bytes / 2 ** 20).toFixed(1)} MB`;
const about = (s: { chip: string; revision?: number; flashBytes: number }) => `${s.chip}${s.revision === undefined ? "" : ` revision ${Math.floor(s.revision / 100)}.${s.revision % 100}`} with ${mb(s.flashBytes)} of flash`;

export class Flasher {
  #port: SerialPort; #link?: Link; #queue: Promise<unknown> = Promise.resolve(); #closed = false; #lines = new Set<(line: string) => void>();
  /** set while the chip is in its loader */
  #loader?: { esp: ESPLoader; found: Found; revision?: number };
  constructor(port: SerialPort, private readonly options: FlasherOptions) { this.#port = port; }
  /** The browser may hand out another object for the same board after a reset. */
  get port() { return this.#port; }

  /** Resets the chip into its loader and reads what it is. The board stays in the loader until flash() or leave(). */
  probe(): Promise<Found> { return this.#run(async () => (await this.#enter()).found); }

  /** Writes the runtime when the board has none, another board's or another version, then the app, and starts it. */
  flash(board: BoardId, image: Uint8Array, on: (p: FlashProgress) => void): Promise<{ runtime: boolean; ms: number }> {
    return this.#run(async () => {
      const t0 = performance.now(); on({ step: "connect" }); const { esp, found, revision } = await this.#enter();
      on({ step: "check" }); const { name } = boardOf(board); if (!isFlashBoard(board)) throw new FlashError("wrong-chip", `The ${name} does not take apps from the browser.`);
      if (!found.boards.includes(board)) throw new FlashError("wrong-chip", `This board is no ${name}: it has an ${about({ ...found, revision })}, and the ${name} has an ${about(SILICON[board])}${board === "tab5" || board === "corep4x" ? ` and revision ${SILICON[board].revisions[0] / 100}.x of the chip` : " and PSRAM"}.`);
      const manifest = JSON.parse(new TextDecoder().decode(await this.#load(board, "manifest.json"))) as FirmwareManifest, { slot } = manifest;
      if (image.length > slot.size) throw new FlashError("too-big", `The app takes ${mb(image.length)}, and the ${name} has room for ${mb(slot.size)}. Smaller or fewer pictures and fonts help most.`);
      const old = []; for (const s of manifest.segments) if ((await esp.flashMd5sum(s.offset, s.size)) !== s.md5) old.push(s);
      if (old.length) {
        on({ step: "runtime", part: 0 }); const all = old.reduce((n, s) => n + s.size, 0); let before = 0;
        const files = await Promise.all(old.map(async (s) => { const data = await this.#load(board, s.file); if ((await sha256(data)) !== s.sha256) throw new FlashError("failed", `${s.file} of the ${name}'s runtime did not arrive complete. Reload the page and try again.`); return data; }));
        for (const [i, s] of old.entries()) { await this.#put(esp, s.offset, files[i]!, (done) => on({ step: "runtime", part: (before + done) / all })); before += s.size; }
      }
      on({ step: "app", part: 0 }); await this.#put(esp, slot.offset, image, (done) => on({ step: "app", part: Math.min(1, done / image.length) }));
      on({ step: "start" }); await this.#restart();
      return { runtime: old.length > 0, ms: Math.round(performance.now() - t0) };
    });
  }

  /** Lines the running app prints on the serial port, until the returned function is called. */
  listen(on: (line: string) => void): () => void {
    this.#lines.add(on); void this.#run(async () => { if (!this.#link) await this.#hear(); }).catch((e) => this.#log((e as Error).message));
    return () => void this.#lines.delete(on);
  }

  /** Back to the running app without writing. */
  leave(): Promise<void> { return this.#run(async () => { if (this.#loader) await this.#restart(); }); }

  /** Also ends what is being written. A board that waits in its loader goes back to its app. */
  async close() {
    if (this.#closed) return; const idle = await Promise.race([this.#queue.then(() => true), sleep(0).then(() => false)]);
    if (idle && this.#loader) await this.leave().catch(() => {});
    this.#closed = true; this.#lines.clear(); await this.#shut();
  }

  /** One job after the other, and errors that a person can read. */
  #run<T>(job: () => Promise<T>): Promise<T> {
    const result = this.#queue.then(async () => {
      if (this.#closed) throw new FlashError("lost", "The connection to the board is closed.");
      try { return await job(); } catch (e) {
        const lost = this.#link?.lost; if (e instanceof FlashError && e.kind !== "verify") throw e;
        this.#log(`${e}`); await this.#shut(); if (e instanceof FlashError) throw e;
        throw this.#closed ? new FlashError("lost", "The connection to the board was closed.") : lost ? new FlashError("lost", "The board went away while it was being written. Check the cable, plug the board in again and connect it once more; what is half written is replaced then.") : new FlashError("failed", `The board's loader stopped answering as it should. Unplug the board, plug it in again and connect it once more. (${(e as Error).message})`);
      }
    });
    this.#queue = result.catch(() => {}); return result;
  }
  #log(line: string) { if (line.trim()) this.options.log?.(line.trim()); }
  async #load(board: FlashBoard, file: string) {
    try { return new Uint8Array(await this.options.load(`firmware/${board}/${file}`)); }
    catch (e) { throw new FlashError("failed", `The runtime for the ${boardOf(board).name} does not load (${file}: ${(e as Error).message}).`); }
  }

  /** The chip in its loader, with esptool's own loader in its RAM, which writes faster and can read the flash. */
  async #enter() {
    if (this.#loader && !this.#link!.lost) return this.#loader;
    let esp: ESPLoader | undefined; const before = new Set(await this.#ports());
    // The last way is for a board that is in the loader already: the reset may have cost the port, or the button was held.
    for (const mode of ["default_reset", "default_reset", "no_reset"] as const) {
      await this.#shut(); if (this.#closed) break;
      const link = (this.#link = new Link(this.#port)), say = (line: string) => this.#log(line);
      const next = new ESPLoader({ transport: link, baudrate: 115200, romBaudrate: 115200, terminal: { clean() {}, write: say, writeLine: say } });
      try { await next.connect(mode, 3); esp = next; break; } catch (e) { if (e instanceof FlashError) { await this.#shut(); throw e; } this.#log(`${mode}: ${(e as Error).message}`); }
      if (link.lost) { await this.#shut(); if (!(await this.#again(before))) throw new FlashError("lost", "The board's USB port went away and did not come back. Plug the board in again and connect it once more."); }
    }
    if (!esp) { await this.#shut(); throw new FlashError("no-loader", "The board does not answer. Put it into download mode by hand: with the USB cable plugged in, hold the power button for about two seconds, until the green light blinks, let go, and connect again. If that changes nothing, try another cable; some carry power only."); }
    if (esp.secureDownloadMode) throw new FlashError("failed", "This board's chip is locked (secure download mode). It takes no new firmware.");
    this.#link!.patience = 10_000; return (this.#loader = { esp, ...(await this.#look(esp)) });
  }
  async #look(esp: ESPLoader): Promise<{ found: Found; revision?: number }> {
    const { chip } = esp, name = chip.CHIP_NAME, found: Found = { chip: name, flashBytes: 0, boards: [] }; if (!(name in REGISTERS)) return { found };
    const facts = chip as unknown as Record<"getMajorChipVersion" | "getMinorChipVersion" | "getPsramCap", (esp: ESPLoader) => Promise<number>>;
    const revision = (await facts.getMajorChipVersion(esp)) * 100 + (await facts.getMinorChipVersion(esp)), psram = name === "ESP32-P4" || (await facts.getPsramCap(esp)) === 1;
    // The ESP32-S3 inherits a getChipRevision() that reads registers of the ESP32, and runStub() calls it.
    chip.getChipRevision = async () => revision; if (name === "ESP32-S3" && this.#native) await this.#quiet(esp);
    await chip.postConnect?.(esp); await esp.runStub();
    const size = /^(\d+)(K|M)B$/.exec(esp.DETECTED_FLASH_SIZES[((await esp.readFlashId()) >> 16) & 0xff] ?? ""); if (!size) throw new Error("its flash chip is not known");
    found.flashBytes = Number(size[1]) << (size[2] === "K" ? 10 : 20);
    const bytes = await esp.readFlash(MARKER.offset, MARKER.size), sum = hex(await this.#link!.read(3000)); if (sum !== md5(bytes)) throw new Error("its flash reads differently from what it says");
    found.runtime = readMarker(bytes); if (!found.runtime) delete found.runtime;
    found.boards = FLASH_BOARDS.filter((b) => { const s = SILICON[b]; return s.chip === name && s.flashBytes === found.flashBytes && revision >= s.revisions[0] && revision <= s.revisions[1] && psram; });
    if (found.runtime) found.boards.sort((a, b) => Number(b === found.runtime!.board) - Number(a === found.runtime!.board));
    return { found, revision };
  }
  get #native() { return this.#port.getInfo().usbVendorId === NATIVE; }
  /** The watchdogs that the app before may have left on would reset the chip in the middle: over its own USB, no reset stops them. */
  async #quiet(esp: ESPLoader) {
    const { timer, guard } = REGISTERS["ESP32-S3"];
    await esp.writeReg(timer.lock, timer.key); await esp.writeReg(timer.config, 0); await esp.writeReg(timer.lock, 0);
    await esp.writeReg(guard.lock, guard.key); await esp.writeReg(guard.config, (await esp.readReg(guard.config)) | guard.feed); await esp.writeReg(guard.lock, 0);
  }

  /** Brings the flash from `at` on to `data`. A piece that is there already stays, so an app of which only the script changed
   *  is quick, and what was interrupted goes on where it ended. */
  async #put(esp: ESPLoader, at: number, data: Uint8Array, on: (done: number) => void) {
    // The loader writes words.
    if (data.length % 4) { const words = new Uint8Array(data.length + 4 - (data.length % 4)).fill(0xff); words.set(data); data = words; }
    for (let from = 0; from < data.length; from += PIECE) {
      const piece = data.subarray(from, from + PIECE), sum = md5(piece), same = async () => (await esp.flashMd5sum(at + from, piece.length)) === sum;
      if (!(await same())) {
        const packed = zlibSync(piece, { level: 6 }), size = esp.FLASH_WRITE_SIZE, blocks = await esp.flashDeflBegin(piece.length, packed.length, at + from);
        for (let i = 0; i < blocks; i++) { await esp.flashDeflBlock(packed.subarray(i * size, (i + 1) * size), i, 30_000); on(Math.min(data.length, from + (piece.length * (i + 0.5)) / blocks)); }
        // A block is confirmed when it has arrived. The loader answers this once the last one is written.
        await esp.readReg(esp.CHIP_DETECT_MAGIC_REG_ADDR, 30_000);
        if (!(await same())) throw new FlashError("verify", `The board's flash does not hold what was written to it (at 0x${(at + from).toString(16)}). Try again; if it happens at the same place, the flash chip is worn out or broken.`);
      }
      on(Math.min(data.length, from + piece.length));
    }
  }

  /** From the loader into the app, and listens to it. */
  async #restart() {
    const { esp, found } = this.#loader!, link = this.#link!, before = new Set(await this.#ports()), r = found.chip in REGISTERS ? REGISTERS[found.chip as keyof typeof REGISTERS] : undefined; this.#loader = undefined;
    try {
      let normal = true; if (r && this.#native) { await esp.writeReg(r.boot[0], 0, r.boot[1]); normal = !!((await esp.readReg(r.straps)) & 8); }
      // Started with the button held, the chip would go back into its loader after a reset over USB. The timer acts within
      // milliseconds, and its confirmation may not come through any more.
      if (!normal) { const { timer } = r!; await esp.writeReg(timer.lock, timer.key); await esp.writeReg(timer.limit, 2000); await esp.writeReg(timer.config, (1 << 31) | (5 << 28) | (1 << 8) | 2).catch(() => {}); }
      link.listen((line) => this.#say(line));
      if (normal) { await link.setDTR(false); await link.setRTS(true); await sleep(200); await link.setRTS(false); }
      await sleep(500);
    } catch (e) { if (!link.lost) throw e; }
    if (link.lost) await this.#return(link, before); else link.onlost = () => this.#gone(link, before);
  }
  #gone(link: Link, before: Set<SerialPort>) { void this.#run(() => this.#return(link, before)).catch(() => {}); }
  /** The board restarted by itself, or was pulled out: its text goes on when it is there again. */
  async #return(link: Link, before: Set<SerialPort>) { if (this.#link !== link) return; await this.#shut(); if (await this.#again(before)) await this.#hear(); else this.#log("The board's port did not come back after its reset."); }
  async #hear() {
    const link = (this.#link = new Link(this.#port)), before = new Set(await this.#ports()); try { await link.connect(); } catch (e) { this.#link = undefined; throw e; }
    link.listen((line) => this.#say(line)); link.onlost = () => this.#gone(link, before); void link.readLoop();
  }
  #say(line: string) { for (const on of this.#lines) on(line); }
  async #shut() { const link = this.#link; this.#link = this.#loader = undefined; await link?.disconnect(); }

  async #ports(): Promise<SerialPort[]> { return (await (globalThis.navigator as Navigator | undefined)?.serial?.getPorts()) ?? []; }
  /** Waits for the board's port after a reset. It is a new one for the browser, with the permission of the old. */
  async #again(before: Set<SerialPort>): Promise<boolean> {
    const old = this.#port.getInfo();
    for (let i = 0; i < 25 && !this.#closed; i++) {
      await sleep(200);
      const ports = (await this.#ports()).filter((p) => { const now = p.getInfo(); return now.usbVendorId === old.usbVendorId && now.usbProductId === old.usbProductId && (p as { connected?: boolean }).connected !== false; });
      const port = ports.find((p) => p === this.#port) ?? ports.find((p) => !before.has(p)); if (port) { this.#port = port; return true; }
    }
    return false;
  }
}
