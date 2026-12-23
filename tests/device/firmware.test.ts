// What the flasher and the firmware's build agree on.
import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { board } from "../../src/boards.ts";
import { FLASH_BOARDS, MARKER, readMarker, RUNTIME_AT, runtimeName, SILICON, type FirmwareManifest } from "../../src/device/firmware.ts";
import { md5 } from "../../src/device/md5.ts";
import { lockedFirmware } from "../../tools/firmware.ts";
import { ROOT } from "../../tools/paths.ts";

const lock = JSON.parse(readFileSync(join(ROOT, "firmware/firmware.lock.json"), "utf8")), built = FLASH_BOARDS.every((id) => existsSync(join(ROOT, ".build/firmware", id, "manifest.json")));
const bytes = (text: string) => Number(text.replace(/M$/, "")) * (text.endsWith("M") ? 1 << 20 : 1);

test("md5", () => { for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 128, 70_001]) { const b = new Uint8Array(n + 3).map((_, i) => i * 31 + n).subarray(3); expect(md5(b)).toBe(createHash("md5").update(b).digest("hex")); } });

describe("marker", () => {
  const marker = (name: string) => { const b = new Uint8Array(MARKER.size); new DataView(b.buffer).setUint32(0, 0xabcd5432, true); b.set(new TextEncoder().encode(name), 48); b.fill(0xa1, 144, 176); return b; };
  test("names the board and the version", () => { for (const id of FLASH_BOARDS) expect(readMarker(marker(runtimeName(id)))).toEqual({ board: id, version: "a1a1a1a1a1a1" }); });
  test("nothing else is a runtime", () => { for (const b of [marker("arduino-lib-builder"), marker("workbench_atoms3"), marker("workbench_"), new Uint8Array(MARKER.size).fill(0xff), new Uint8Array(4)]) expect(readMarker(b)).toBeUndefined(); });
});

describe.each([...FLASH_BOARDS])("%s", (id) => {
  test("the partitions fit its flash and do not overlap", () => {
    const rows = readFileSync(join(ROOT, `firmware/partitions/${id}.csv`), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(",").map((x) => x.trim())).map(([name, , , offset, size]) => ({ name, offset: Number(offset), size: bytes(size!) }));
    expect(rows.find((r) => r.name === "nvs")).toMatchObject({ offset: 0x9000, size: 0x6000 }); expect(rows.find((r) => r.name === "factory")!.offset).toBe(RUNTIME_AT); expect(rows.find((r) => r.name === "app")!.offset % 0x10000).toBe(0);
    let end = 0x9000; for (const r of rows) { expect(r.offset).toBeGreaterThanOrEqual(end); end = r.offset + r.size; } expect(end).toBeLessThanOrEqual(SILICON[id].flashBytes); expect(SILICON[id].chip as string).toBe(board(id).soc);
  });
  test("its runtime is pinned", () => { expect(lock[id].version).toMatch(/^[0-9a-f]{12}$/); expect(Object.keys(lock[id].files).sort()).toEqual(["bootloader.bin", "manifest.json", "partitions.bin", "runtime.bin"]); });
});

test.skipIf(!built)("the runtimes that are built are the pinned ones, and their manifests tell the truth", async () => {
  const left: string[] = [], files = new Map((await lockedFirmware((why) => left.push(why))).map((f) => [f.path, f.data])); expect(left).toEqual([]);
  for (const id of FLASH_BOARDS) {
    const m = JSON.parse(new TextDecoder().decode(files.get(`firmware/${id}/manifest.json`))) as FirmwareManifest; expect(m).toMatchObject({ format: "workbench-firmware/1", board: id, chip: SILICON[id].chip, revisions: SILICON[id].revisions, version: lock[id].version, marker: MARKER });
    for (const s of m.segments) { const b = files.get(`firmware/${id}/${s.file}`)!; expect([b.length, md5(b), createHash("sha256").update(b).digest("hex")]).toEqual([s.size, s.md5, s.sha256]); if (s.name === "runtime") expect(readMarker(b.subarray(MARKER.offset - s.offset))).toEqual({ board: id, version: m.version }); }
  }
});
