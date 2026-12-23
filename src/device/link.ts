// The serial line under esptool-js. Its own Transport reads by polling, cannot be interrupted, never says that the port is
// gone and waits for ever on a board that takes no bytes; it also writes every step to the console.
import { ESPError, Transport } from "esptool-js";

/** An error that says what to do about it. */
export class FlashError extends Error {
  constructor(readonly kind: "busy" | "no-loader" | "wrong-chip" | "too-big" | "lost" | "verify" | "failed", message: string) { super(message); this.name = "FlashError"; }
}

const BAUD = 115200, END = 0xc0, ESC = 0xdb, ESC_END = 0xdc, ESC_ESC = 0xdd;
/** The line goes on after these. */
const NOISE = ["BufferOverrunError", "BreakError", "FramingError", "ParityError"];
const within = <T>(ms: number, job: Promise<T>, late: () => Error): Promise<T> => { let timer: ReturnType<typeof setTimeout>; return Promise.race([job, new Promise<never>((_, no) => (timer = setTimeout(() => no(late()), ms)))]).finally(() => clearTimeout(timer)); };

export class Link extends Transport {
  /** the port went away under us */
  lost = false;
  /** milliseconds the board may take to accept a packet */
  patience = 1000;
  onlost?: () => void;
  /** set: what comes in is text, and each line goes here. Not set: it is packets for read(). */
  online?: (line: string) => void;
  #open = false; #reader?: ReadableStreamDefaultReader<Uint8Array>; #pump = Promise.resolve();
  #packets: Uint8Array[] = []; #waiting?: { packet(p: Uint8Array): void; failed(e: Error): void };
  #part = new Uint8Array(1024); #length = 0; #inside = false; #escaped = false; #heard = 0; #text = ""; #decoder = new TextDecoder();

  override trace() {}
  override async connect() {
    // Right after a board appeared the system may hold its port for a moment.
    for (let tries = 4; ; tries--) try { await this.device.open({ baudRate: BAUD, bufferSize: 0x4000 }); break; } catch (e) {
      if (tries && (e as Error).name !== "InvalidStateError") { await new Promise((done) => setTimeout(done, 300)); continue; }
      throw new FlashError("busy", `The port does not open. Close every other program or browser tab that uses it, such as a serial monitor, and try again. (${(e as Error).message})`);
    }
    this.#open = true; this.lost = false; this.baudrate = BAUD; this.flushInput();
  }
  /** esptool-js starts this after connect() and does not wait for it. */
  override async readLoop() {
    if (!this.#reader) await (this.#pump = this.#read());
  }
  async #read() {
    while (this.#open && this.device.readable) {
      const reader = (this.#reader = this.device.readable.getReader() as ReadableStreamDefaultReader<Uint8Array>);
      try { for (let r; !(r = await reader.read()).done; ) this.#take(r.value); if (this.#open) break; }
      catch (e) { if (!NOISE.includes((e as Error).name)) break; }
      finally { reader.releaseLock(); }
    }
    this.#reader = undefined;
    if (this.#open) { this.lost = true; this.#waiting?.failed(new ESPError("the port is gone")); this.onlost?.(); }
  }
  #take(bytes: Uint8Array) {
    this.#heard = Date.now();
    if (this.online) {
      const lines = (this.#text + this.#decoder.decode(bytes, { stream: true })).split(/\r?\n/); this.#text = lines.pop()!.slice(-4096);
      for (const line of lines) this.online(line.replace(/\x1b\[[\d;]*m/g, "")); return;
    }
    // An END on both sides of a packet. What lies before the first is text of the chip's boot; a doubled END is no packet.
    for (const byte of bytes) {
      if (byte === END) { if (this.#inside && this.#length) this.#give(this.#part.slice(0, this.#length)); this.#inside = true; this.#length = 0; this.#escaped = false; continue; }
      if (!this.#inside) continue;
      if (byte === ESC && !this.#escaped) { this.#escaped = true; continue; }
      if (this.#length === this.#part.length) { const more = new Uint8Array(this.#length * 2); more.set(this.#part); this.#part = more; }
      this.#part[this.#length++] = !this.#escaped ? byte : byte === ESC_END ? END : byte === ESC_ESC ? ESC : byte; this.#escaped = false;
    }
  }
  #give(packet: Uint8Array) { if (this.#waiting) this.#waiting.packet(packet); else this.#packets.push(packet); }

  override read(timeout: number): Promise<Uint8Array> {
    const packet = this.#packets.shift(); if (packet) return Promise.resolve(packet);
    if (this.lost || !this.#open) return Promise.reject(new ESPError("the port is gone"));
    return new Promise<Uint8Array>((ok, no) => {
      let timer: ReturnType<typeof setTimeout>;
      // A packet that is still coming in gets the same time again.
      const wait = () => (timer = setTimeout(() => (this.#length && Date.now() - this.#heard < timeout ? wait() : done(() => no(new ESPError("no answer")))), timeout));
      const done = (then: () => void) => { clearTimeout(timer); this.#waiting = undefined; then(); };
      this.#waiting = { packet: (p) => done(() => ok(p)), failed: (e) => done(() => no(e)) }; wait();
    });
  }
  override async write(data: Uint8Array) {
    if (this.lost || !this.#open || !this.device.writable) throw new ESPError("the port is gone");
    const writer = this.device.writable.getWriter();
    try { await within(this.patience, writer.write(this.slipWriter(data)), () => new ESPError("the board takes no data")); }
    catch (e) { await within(500, writer.abort(), () => new ESPError("the port is stuck")).catch(() => {}); throw e; }
    finally { writer.releaseLock(); }
  }
  override flushInput() { this.#packets = []; this.#length = 0; this.#inside = this.#escaped = false; }
  /** From here on the board's text goes to `online`. */
  listen(online: (line: string) => void) { this.flushInput(); this.#text = ""; this.#decoder = new TextDecoder(); this.online = online; }
  /** Closes the port, also one that is gone. */
  override async disconnect() {
    if (!this.#open) return; this.#open = false; this.#waiting?.failed(new ESPError("the port is closed"));
    await within(1000, Promise.resolve(this.#reader?.cancel()).then(() => this.#pump), () => new Error()).catch(() => {});
    await within(1000, this.device.close(), () => new Error()).catch(() => {});
  }
}
