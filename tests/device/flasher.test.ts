// The flasher against a chip made of its loader's protocol. tools/firmware-qemu.ts does the same with the chip's real loader.
import { afterEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import type { BoardId } from "../../src/contract.ts";
import { FlashError, Flasher, type FlashProgress } from "../../src/device/flasher.ts";
import { MARKER, RUNTIME_AT, runtimeName, SILICON, type FirmwareManifest, type FlashBoard, type Segment } from "../../src/device/firmware.ts";
import { FakeBoard, type FakePort, type Kind } from "./fake-board.ts";

const hash = (name: string, b: Uint8Array) => createHash(name).update(b).digest("hex");
/** Bytes that do not deflate to nothing, the same for the same seed. */
const noise = (length: number, seed: number) => { const b = new Uint8Array(length); let x = seed * 7919 + 1; for (let i = 0; i < length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; b[i] = i % 3 ? 0x40 : x >> 16; } return b; };
const KINDS: Record<FlashBoard, Kind> = { tab5: { chip: "ESP32-P4", revision: 103, flashBytes: 16 << 20 }, corep4x: { chip: "ESP32-P4", revision: 301, flashBytes: 16 << 20 }, stopwatch: { chip: "ESP32-S3", revision: 2, flashBytes: 16 << 20, psram: true }, sticks3: { chip: "ESP32-S3", revision: 2, flashBytes: 8 << 20, psram: true } };
const SLOT = { offset: 0x310000, size: 4 << 20 };

/** What tools/firmware.ts makes, with noise for code. */
function firmware(board: FlashBoard, build = 1) {
  const runtime = noise(700_000, build), about = MARKER.offset - RUNTIME_AT; new DataView(runtime.buffer).setUint32(about, 0xabcd5432, true); runtime.fill(0, about + 48, about + 80); runtime.set(new TextEncoder().encode(runtimeName(board)), about + 48); runtime.fill(build, about + 144, about + 176);
  const files: Record<string, Uint8Array> = { "bootloader.bin": noise(20_000, 7), "partitions.bin": noise(3072, 8), "runtime.bin": runtime }, at = [SILICON[board].chip === "ESP32-P4" ? 0x2000 : 0, 0x8000, RUNTIME_AT];
  const segments = Object.entries(files).map(([file, b], i): Segment => ({ name: file.slice(0, -4) as Segment["name"], file, offset: at[i]!, size: b.length, sha256: hash("sha256", b), md5: hash("md5", b) }));
  const manifest: FirmwareManifest = { format: "workbench-firmware/1", board, chip: SILICON[board].chip, revisions: SILICON[board].revisions, flash: { mode: "dio", freq: "80m", bytes: SILICON[board].flashBytes }, version: build.toString(16).padStart(2, "0").repeat(6), segments, slot: SLOT, marker: MARKER };
  files["manifest.json"] = new TextEncoder().encode(JSON.stringify(manifest)); return { manifest, files };
}
const loaded: string[] = [], open: Flasher[] = [];
function flasher(board: FakeBoard, files: Record<string, Uint8Array> = {}) { const f = new Flasher(board.port as unknown as SerialPort, { load: async (path) => { const b = files[path.split("/").at(-1)!]; if (!b) throw new Error("404"); loaded.push(path); return b.slice().buffer; } }); open.push(f); return f; }
const holds = (b: FakeBoard, at: number, data: Uint8Array) => Buffer.from(b.flash.subarray(at, at + data.length)).equals(data), until = async (what: () => boolean) => { for (let i = 0; i < 200 && !what(); i++) await Bun.sleep(20); };
const kind = (job: Promise<unknown>) => job.then(() => "none", (e) => (e instanceof FlashError ? e.kind : `${e}`));
afterEach(async () => { loaded.length = 0; for (const f of open.splice(0)) await f.close(); delete (navigator as { serial?: unknown }).serial; });

describe("probe", () => {
  test.each(Object.entries(KINDS) as [FlashBoard, Kind][])("%s", async (id, k) => { expect(await flasher(new FakeBoard(k)).probe()).toEqual({ chip: k.chip, flashBytes: k.flashBytes, boards: [id] }); });
  test("chips that are on none of the boards", async () => {
    expect((await flasher(new FakeBoard({ ...KINDS.sticks3, psram: false })).probe()).boards).toEqual([]); expect(await flasher(new FakeBoard({ chip: "ESP32-C3", revision: 3, flashBytes: 4 << 20 })).probe()).toMatchObject({ chip: "ESP32-C3", boards: [] });
  });
  test("a board in its loader starts its app with leave() and with close()", async () => {
    const b = new FakeBoard(KINDS.sticks3), f = flasher(b); await f.probe(); await f.leave(); expect(b.mode).toBe("app"); await f.leave(); await f.probe(); expect(b.mode).toBe("stub"); await f.close(); expect(b.mode).toBe("app"); expect(b.log).toEqual(["rts:loader", "rts:app", "rts:loader", "rts:app"]);
  });
  test("a port that something else uses", async () => { const b = new FakeBoard(KINDS.sticks3); b.busy = true; expect(await kind(flasher(b).probe())).toBe("busy"); });
  test("a board that does not answer", async () => { const b = new FakeBoard(KINDS.sticks3); b.silent = true; const e = await flasher(b).probe().catch((x) => x); expect(e).toMatchObject({ kind: "no-loader" }); expect(e.message).toContain("hold the power button"); }, 20000);
});

describe("flash", () => {
  const app = noise(900_001, 3);
  test.each(["sticks3", "tab5"] as const)("%s: the runtime once, then the app alone", async (id) => {
    const { files, manifest } = firmware(id), b = new FakeBoard(KINDS[id]), f = flasher(b, files), seen: FlashProgress[] = [];
    expect((await f.flash(id, app, (p) => seen.push(p))).runtime).toBe(true); for (const s of manifest.segments) expect(holds(b, s.offset, files[s.file]!)).toBe(true); expect(holds(b, SLOT.offset, app)).toBe(true); expect(b.mode).toBe("app");
    // NVS keeps what it holds, and so does everything between the parts.
    const covered = [...manifest.segments, { offset: SLOT.offset, size: app.length + 3 }]; expect(b.writes.every(([at, size]) => covered.some((c) => at >= c.offset && at + size <= c.offset + c.size))).toBe(true);
    expect([...new Set(seen.map((p) => p.step))]).toEqual(["connect", "check", "runtime", "app", "start"]); for (const step of ["runtime", "app"] as const) { const parts = seen.filter((p) => p.step === step).map((p) => p.part!); expect(parts).toEqual([...parts].sort((x, y) => x - y)); expect([parts[0], parts.at(-1)]).toEqual([0, 1]); }

    b.writes = []; loaded.length = 0; const next = app.slice(); next.fill(1, 300_000, 300_010); expect((await f.flash(id, next, () => {})).runtime).toBe(false); expect(holds(b, SLOT.offset, next)).toBe(true); expect(b.writes).toEqual([[SLOT.offset + 0x40000, 0x40000]]); expect(loaded).toEqual([`firmware/${id}/manifest.json`]);
    expect((await f.probe()).runtime).toEqual({ board: id, version: manifest.version });
  }, 20000);
  test("another version and another board's runtime are replaced", async () => {
    const b = new FakeBoard(KINDS.sticks3), two = firmware("sticks3", 2); await flasher(b, firmware("sticks3", 1).files).flash("sticks3", app, () => {}); await open[0]!.close(); const f = flasher(b, two.files);
    expect((await f.probe()).runtime?.version).toBe("010101010101"); expect((await f.flash("sticks3", app, () => {})).runtime).toBe(true); expect((await f.probe()).runtime?.version).toBe("020202020202"); expect(holds(b, SLOT.offset, app)).toBe(true);
  }, 20000);
  test("nothing is written to the wrong board, or when the app is too big", async () => {
    const b = new FakeBoard(KINDS.sticks3), f = flasher(b, firmware("sticks3").files); for (const id of ["tab5", "stopwatch", "atoms3"] as BoardId[]) expect(await kind(f.flash(id, app, () => {}))).toBe("wrong-chip"); expect(await kind(f.flash("sticks3", new Uint8Array(SLOT.size + 1), () => {}))).toBe("too-big");
    expect(await kind(flasher(new FakeBoard(KINDS.corep4x), firmware("tab5").files).flash("tab5", app, () => {}))).toBe("wrong-chip"); expect(b.writes).toEqual([]);
  }, 20000);
  test("a damaged download is not written", async () => { const b = new FakeBoard(KINDS.sticks3), { files } = firmware("sticks3"); files["runtime.bin"] = files["runtime.bin"]!.slice(0, -1); expect(await kind(flasher(b, files).flash("sticks3", app, () => {}))).toBe("failed"); expect(b.writes).toEqual([]); });
  test("a flash that does not keep what is written", async () => { const b = new FakeBoard(KINDS.sticks3); b.stuck = true; expect(await kind(flasher(b, firmware("sticks3").files).flash("sticks3", app, () => {}))).toBe("verify"); });
  test("the cable comes out in the middle, and the next time finishes", async () => {
    const b = new FakeBoard(KINDS.sticks3), { files } = firmware("sticks3"); b.diesAfter = 5; expect(await kind(flasher(b, files).flash("sticks3", app, () => {}))).toBe("lost"); expect(holds(b, SLOT.offset, app)).toBe(false);
    b.diesAfter = Infinity; b.mode = "app"; b.port = new (b.port.constructor as typeof FakePort)(b); await flasher(b, files).flash("sticks3", app, () => {}); expect(holds(b, RUNTIME_AT, files["runtime.bin"]!)).toBe(true); expect(holds(b, SLOT.offset, app)).toBe(true);
  }, 20000);
  test("close() ends it", async () => { const b = new FakeBoard(KINDS.sticks3), f = flasher(b, firmware("sticks3").files), job = kind(f.flash("sticks3", app, (p) => { if (p.step === "app") b.silent = true; })); await until(() => b.silent); await f.close(); expect(await job).toBe("lost"); }, 20000);
});

describe("the running app", () => {
  const app = noise(50_000, 4), says = (flash: Uint8Array) => [`slot ${hash("md5", flash.subarray(SLOT.offset, SLOT.offset + 48_000)).slice(0, 8)}`, "ready"], slot = (a: Uint8Array) => `slot ${hash("md5", a.subarray(0, 48_000)).slice(0, 8)}`;
  test("its lines come after flash() without colours, and stop", async () => {
    const b = new FakeBoard(KINDS.sticks3, says), f = flasher(b, firmware("sticks3").files), lines: string[] = [], stop = f.listen((l) => lines.push(l)); await f.flash("sticks3", app, () => {}); await until(() => lines.includes("ready")); expect(lines.slice(-2)).toEqual([slot(app), "ready"]); expect(b.log.at(-1)).toBe("rts:app");
    stop(); const n = lines.length; b.reset(false, "itself"); await Bun.sleep(100); expect(lines.length).toBe(n);
  });
  test("a board that was started with the button held restarts by its timer", async () => { const b = new FakeBoard(KINDS.tab5); b.held = true; const f = flasher(b, firmware("tab5").files); await f.flash("tab5", app, () => {}); expect(b.log).toEqual(["rts:loader", "timer:app"]); expect(b.registers.get(0x50110008)! & 4).toBe(0); });
  test("a reset that gives the board another port", async () => {
    const b = new FakeBoard(KINDS.sticks3, says), other = new FakeBoard(KINDS.sticks3); b.renumbers = true; Object.defineProperty(navigator, "serial", { configurable: true, value: { getPorts: async () => [other.port, b.port].filter((p) => p.plugged) } });
    const first = b.port, f = flasher(b, firmware("sticks3").files), lines: string[] = []; f.listen((l) => lines.push(l)); await f.flash("sticks3", app, () => {}); await until(() => lines.includes("ready")); expect(lines).toContain(slot(app)); expect(f.port).toBe(b.port as unknown as SerialPort); expect(b.port).not.toBe(first); expect(other.writes).toEqual([]);
    b.reset(false, "itself"); lines.length = 0; await until(() => lines.includes("ready")); expect(lines).toContain("ready");
  }, 20000);
});
