// A SerialPort with a chip behind it, as far as esptool-js and the flasher look: the ROM's loader, esptool's own after it was
// uploaded, the flash, and resets by DTR and RTS or by the RTC timer.
import { inflateSync } from "node:zlib";
import { createHash } from "node:crypto";

export interface Kind { chip: "ESP32-S3" | "ESP32-P4" | "ESP32-C3"; revision: number; flashBytes: number; psram?: boolean }
const REG = {
  "ESP32-S3": { id: 9, spi: 0x60002000, fuses: 0x60007044, straps: 0x60004038, timer: 0x60008098, boot: 0x6000812c },
  "ESP32-P4": { id: 18, spi: 0x5008d000, fuses: 0x5012d044, straps: 0x500e0038, timer: 0x50116000, boot: 0x50110008 },
  "ESP32-C3": { id: 5, spi: 0x60002000, fuses: 0x60008844, straps: 0x60004038, timer: 0x60008090, boot: 0x6000812c },
};
const u32 = (...values: number[]) => new Uint8Array(new Uint32Array(values).buffer), join = (...parts: Uint8Array[]) => new Uint8Array(Buffer.concat(parts));

/** The board, which outlives its ports. */
export class FakeBoard {
  readonly flash: Uint8Array; readonly registers = new Map<number, number>(); readonly log: string[] = []; port = new FakePort(this);
  mode: "app" | "rom" | "stub" = "app"; /** pieces that were written: offset and size */ writes: [number, number][] = [];
  // Faults
  silent = false; /** started with the button held */ held = false; busy = false; stuck = false; /** the port goes away after so many packets with data */ diesAfter = Infinity; /** every reset makes a new port */ renumbers = false;
  private writing?: { at: number; size: number; left: number; packed: Uint8Array[] }; private reading?: number;
  constructor(readonly kind: Kind, readonly prints: (flash: Uint8Array) => string[] = () => []) {
    this.flash = new Uint8Array(kind.flashBytes).fill(0xff); const { fuses } = REG[kind.chip], major = Math.floor(kind.revision / 100), minor = kind.revision % 100;
    if (kind.chip === "ESP32-S3") { this.registers.set(fuses + 12, (minor & 7) << 18); this.registers.set(fuses + 20, ((minor >> 3) << 23) | (major << 24)); this.registers.set(fuses + 16, kind.psram ? 1 << 3 : 0); }
    if (kind.chip === "ESP32-P4") this.registers.set(fuses + 8, minor | ((major & 3) << 4) | ((major >> 2) << 23));
  }
  reset(loader: boolean, how: string) {
    this.log.push(`${how}:${loader ? "loader" : "app"}`); this.mode = loader ? "rom" : "app"; this.writing = this.reading = undefined; this.registers.set(REG[this.kind.chip].straps, loader && this.held ? 0 : 8);
    if (this.renumbers) { const old = this.port; this.port = new FakePort(this); old.unplug(); setTimeout(() => (this.port.plugged = true), 100); }
    if (!loader) setTimeout(() => { for (const line of this.prints(this.flash)) this.port.send(new TextEncoder().encode(`\x1b[0;32m${line}\x1b[0m\r\n`)); }, this.renumbers ? 900 : 20); else this.port.send(new TextEncoder().encode("ESP-ROM\r\nwaiting for download\r\n"));
  }
  take(packet: Uint8Array) {
    if (this.silent || this.mode === "app") return; const view = new DataView(packet.buffer, packet.byteOffset), stub = this.mode === "stub";
    if (this.reading !== undefined && packet.length === 4) { if (view.getUint32(0, true) >= this.reading) this.reading = undefined; return; }
    const op = packet[1]!, data = packet.subarray(8), arg = (i: number) => view.getUint32(8 + i * 4, true), chip = REG[this.kind.chip];
    const answer = (value = 0, body: Uint8Array = new Uint8Array(), status = 0) => this.port.packet(join(new Uint8Array([1, op, body.length + 2, 0]), u32(value), body, new Uint8Array(stub ? [status, 0] : [status, 0, 0, 0])));
    switch (op) {
      case 0x08: for (let i = 0; i < 8; i++) answer(stub ? 0 : 0x20120707); return;
      case 0x14: return answer(0, u32(0, 0, 0, chip.id, 0));
      case 0x0a: return answer(this.registers.get(arg(0)) ?? 0);
      case 0x09: {
        const [at, value, mask] = [arg(0), arg(1), arg(2)]; this.registers.set(at, (((this.registers.get(at) ?? 0) & ~mask) | (value & mask)) >>> 0); if (at === chip.spi) { this.registers.set(at, 0); this.registers.set(chip.spi + 0x58, 0x40ef | (Math.log2(this.kind.flashBytes) << 16)); }
        answer(); if (at === chip.timer && value >>> 31) this.reset(false, "timer"); return;
      }
      case 0x06: answer(); this.mode = "stub"; this.port.packet(new TextEncoder().encode("OHAI")); return;
      case 0x13: return answer(0, new Uint8Array(createHash("md5").update(this.flash.subarray(arg(0), arg(0) + arg(1))).digest()));
      case 0xd2: { const part = this.flash.slice(arg(0), arg(0) + arg(1)); answer(); this.reading = part.length; this.port.packet(part); this.port.packet(new Uint8Array(createHash("md5").update(part).digest())); return; }
      case 0x10: this.writing = { size: arg(0), left: arg(1), at: arg(3), packed: [] }; this.writes.push([arg(3), arg(0)]); return answer();
      case 0x11: {
        if (--this.diesAfter < 0) return this.port.unplug(); const w = this.writing!; w.packed.push(data.slice(16)); let sum = 0xef; for (const b of data.subarray(16)) sum ^= b; if (sum !== arg(-1)) return answer(0, undefined, 1);
        if (!--w.left) { const plain = new Uint8Array(inflateSync(Buffer.concat(w.packed))); if (plain.length !== w.size) return answer(0, undefined, 1); this.flash.set(plain, w.at); if (this.stuck) this.flash[w.at + 100] = this.flash[w.at + 100]! ^ 1; } return answer();
      }
      default: return answer();
    }
  }
}

export class FakePort extends EventTarget {
  readable: ReadableStream<Uint8Array> | null = null; writable: WritableStream<Uint8Array> | null = null; plugged = true; private out?: ReadableStreamDefaultController<Uint8Array>; private dtr = false; private rts = false; private armed = false; private open_ = false;
  constructor(private readonly board: FakeBoard) { super(); }
  getInfo() { return { usbVendorId: 0x303a, usbProductId: 0x1001 }; }
  async open() {
    if (this.open_) throw new DOMException("The port is already open.", "InvalidStateError"); if (this.board.busy || !this.plugged) throw new DOMException("Failed to open serial port.", "NetworkError"); this.open_ = true;
    this.readable = new ReadableStream({ start: (c) => void (this.out = c), cancel: () => void (this.out = undefined) });
    this.writable = new WritableStream({ write: (bytes) => { if (!this.plugged) throw new DOMException("The device has been lost.", "NetworkError"); const packet: number[] = []; for (let i = 1; i < bytes.length - 1; i++) packet.push(bytes[i] !== 0xdb ? bytes[i]! : bytes[++i] === 0xdc ? 0xc0 : 0xdb); this.board.take(new Uint8Array(packet)); } });
  }
  async close() { if (this.readable?.locked || this.writable?.locked) throw new TypeError("locked"); this.open_ = false; this.readable = this.writable = null; this.out = undefined; }
  async setSignals(s: SerialOutputSignals) {
    if (!this.plugged) throw new DOMException("The device has been lost.", "NetworkError"); const before = this.rts; this.dtr = s.dataTerminalReady ?? this.dtr; this.rts = s.requestToSend ?? this.rts;
    if (this.dtr && !this.rts) this.armed = true; if (this.rts && !before) { const loader = this.armed; this.armed = false; this.board.reset(loader, "rts"); }
  }
  /** In pieces, as they come from a real port. */
  send(bytes: Uint8Array) { for (let i = 0; i < bytes.length; i += 100) this.out?.enqueue(bytes.slice(i, i + 100)); }
  packet(p: Uint8Array) { const out = [0xc0]; for (const b of p) if (b === 0xc0) out.push(0xdb, 0xdc); else if (b === 0xdb) out.push(0xdb, 0xdd); else out.push(b); this.send(new Uint8Array([...out, 0xc0])); }
  unplug() { this.plugged = false; const { out } = this; this.out = undefined; this.readable = this.writable = null; out?.error(new DOMException("The device has been lost.", "NetworkError")); }
}
