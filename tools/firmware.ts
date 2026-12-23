#!/usr/bin/env bun
// Builds the generic runtimes that the page writes to real boards (firmware/) into .build/firmware/<board>/, each with a
// manifest.json, and pins them in firmware/firmware.lock.json.   bun tools/firmware.ts [board...] [--qemu]
// Needs ESP-IDF 6.0 and, for the ESP32-S3, Espressif's Rust toolchain. --qemu builds the image of tools/firmware-qemu.ts.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { FLASH_BOARDS, isFlashBoard, MARKER, readMarker, RUNTIME_AT, runtimeName, sha256, SILICON, type FirmwareManifest, type FlashBoard, type Segment } from "../src/device/firmware.ts";
import { md5 } from "../src/device/md5.ts";
import { ROOT } from "./paths.ts";

const OUT = join(ROOT, ".build/firmware"), LOCK = join(ROOT, "firmware/firmware.lock.json");
export const QEMU_OUT = join(ROOT, ".build/firmware-qemu");
type Lock = Partial<Record<FlashBoard, { version: string; files: Record<string, string> }>>;
const readLock = (): Lock => (existsSync(LOCK) ? JSON.parse(readFileSync(LOCK, "utf8")) : {});

/** The files of every runtime that is built and is the one in the lock file, for tools/build.ts; `skip` says why one is left out. */
export async function lockedFirmware(skip: (why: string) => void): Promise<{ path: string; data: Uint8Array }[]> {
  const lock = readLock(), files: { path: string; data: Uint8Array }[] = [];
  for (const board of FLASH_BOARDS) {
    const dir = join(OUT, board), pinned = lock[board];
    if (!pinned || !existsSync(join(dir, "manifest.json"))) { skip(`${board}: no runtime in .build/firmware`); continue; }
    const own = await Promise.all(Object.entries(pinned.files).map(async ([file, hash]) => { const data = existsSync(join(dir, file)) ? new Uint8Array(readFileSync(join(dir, file))) : undefined; return { path: `firmware/${board}/${file}`, data, ok: !!data && (await sha256(data)) === hash }; }));
    if (own.some((f) => !f.ok)) skip(`${board}: the runtime in .build/firmware is not the one in firmware.lock.json`); else files.push(...own.map(({ path, data }) => ({ path, data: data! })));
  }
  return files;
}

/** Partition table entries: magic, type, subtype, offset, size, label. */
function partition(table: Uint8Array, type: number, label: string) {
  const view = new DataView(table.buffer, table.byteOffset);
  for (let at = 0; at + 32 <= table.length && view.getUint16(at, true) === 0x50aa; at += 32)
    if (table[at + 2] === type && new TextDecoder().decode(table.subarray(at + 12, at + 28)).replace(/\0.*$/s, "") === label) return { offset: view.getUint32(at + 4, true), size: view.getUint32(at + 8, true) };
  throw new Error(`no partition ${label}`);
}

async function build(board: FlashBoard, qemu: boolean) {
  const work = join(ROOT, ".build/firmware-work", qemu ? "qemu" : board), out = qemu ? QEMU_OUT : join(OUT, board), t0 = performance.now(); mkdirSync(work, { recursive: true });
  const log = join(work, "build.log"), run = Bun.spawn(["nice", "bun", join(ROOT, "node_modules/@pocketjs/framework/tools/pocket.ts"), "build", "--config", join(ROOT, "firmware/pocket.host.config.ts"), "--out", work], {
    cwd: ROOT, stdout: Bun.file(log), stderr: Bun.file(log),
    // Cargo's trim-paths keeps the folders of the machine that builds out of the image. It is unstable, hence the first two.
    env: { ...process.env, WORKBENCH_BOARD: board, WORKBENCH_OUT: work, WORKBENCH_QEMU: qemu ? "1" : "", POCKETJS_MINIFY: "1", RUSTC_BOOTSTRAP: "1", CARGO_UNSTABLE_TRIM_PATHS: "true", CARGO_PROFILE_RELEASE_TRIM_PATHS: "object" },
  });
  if (await run.exited) { const lines = readFileSync(log, "utf8").split("\n"), errors = lines.filter((l) => /\berror\b[:\[]|undefined reference|PocketJS:/i.test(l)); throw new Error(`${board} does not build, see ${log}\n${(errors.length ? errors : lines).slice(-12).map((l) => l.slice(0, 300)).join("\n")}`); }

  // esptool puts the flash settings into the bootloader's header when it joins the parts: they are cut from what it wrote.
  const args = JSON.parse(readFileSync(join(work, "idf-build/flasher_args.json"), "utf8")), whole = new Uint8Array(readFileSync(join(work, `workbench-${board}.bin`)));
  const part = async (name: Segment["name"], key: string): Promise<{ bytes: Uint8Array; segment: Segment }> => {
    const offset = Number(args[key].offset), bytes = whole.slice(offset, offset + readFileSync(join(work, "idf-build", args[key].file)).length);
    return { bytes, segment: { name, file: `${name}.bin`, offset, size: bytes.length, sha256: await sha256(bytes), md5: md5(bytes) } };
  };
  const parts = [await part("bootloader", "bootloader"), await part("partitions", "partition-table"), await part("runtime", "app")] as const, [boot, table, runtime] = parts;
  const header = new DataView(boot.bytes.buffer), found = readMarker(runtime.bytes.subarray(MARKER.offset - RUNTIME_AT)), flashBytes = parseInt(args.flash_settings.flash_size) << 20;
  const silicon = { chip: ({ 9: "ESP32-S3", 18: "ESP32-P4" } as Record<number, string>)[header.getUint16(12, true)], revisions: [header.getUint16(15, true), header.getUint16(17, true)], flashBytes };
  if (runtime.segment.offset !== RUNTIME_AT || found?.board !== board) throw new Error(`${board}: this is no ${runtimeName(board)} image`);
  if (JSON.stringify(silicon) !== JSON.stringify(SILICON[board])) throw new Error(`${board}: built for ${JSON.stringify(silicon)}, and src/device/firmware.ts says ${JSON.stringify(SILICON[board])}`);
  if (runtime.bytes.length > partition(table.bytes, 0, "factory").size) throw new Error(`${board}: the runtime is larger than its partition`);
  const manifest: FirmwareManifest = {
    format: "workbench-firmware/1", board, chip: SILICON[board].chip, revisions: SILICON[board].revisions,
    flash: { mode: args.flash_settings.flash_mode, freq: args.flash_settings.flash_freq, bytes: flashBytes },
    version: found.version, segments: parts.map((p) => p.segment), slot: partition(table.bytes, 0x40, "app"), marker: MARKER,
  };
  rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
  for (const p of parts) writeFileSync(join(out, p.segment.file), p.bytes);
  const text = JSON.stringify(manifest, null, 2) + "\n"; writeFileSync(join(out, "manifest.json"), text);
  console.log(`${qemu ? "qemu" : board}: ${manifest.version}, runtime ${runtime.bytes.length} bytes, app slot ${manifest.slot.size} bytes at 0x${manifest.slot.offset.toString(16)}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  return { board, qemu, version: manifest.version, files: { "manifest.json": await sha256(new TextEncoder().encode(text)), ...Object.fromEntries(parts.map((p) => [p.segment.file, p.segment.sha256])) } };
}

if (import.meta.main) {
  const argv = Bun.argv.slice(2), names = argv.filter((a) => !a.startsWith("--")), unknown = names.filter((n) => !isFlashBoard(n)); if (unknown.length) throw new Error(`no runtime for ${unknown.join(", ")}: ${FLASH_BOARDS.join(", ")}`);
  const qemu = argv.includes("--qemu"), jobs: [FlashBoard, boolean][] = [...(names.length ? (names as FlashBoard[]) : qemu ? [] : FLASH_BOARDS).map((b): [FlashBoard, boolean] => [b, false]), ...(qemu ? [["sticks3", true] as [FlashBoard, boolean]] : [])];
  // Each build uses all cores for its C files and few of them for the rest.
  const done: Awaited<ReturnType<typeof build>>[] = [], queue = [...jobs]; await Promise.all(Array.from({ length: Math.max(1, Math.floor(availableParallelism() / 5)) }, async () => { for (let j; (j = queue.shift()); ) done.push(await build(...j)); }));
  const lock = readLock(); for (const { board, qemu, version, files } of done) if (!qemu) { if (lock[board] && lock[board].version !== version) console.log(`${board}: was ${lock[board].version}`); lock[board] = { version, files }; }
  writeFileSync(LOCK, JSON.stringify(Object.fromEntries(FLASH_BOARDS.filter((b) => lock[b]).map((b) => [b, lock[b]])), null, 2) + "\n");
}
