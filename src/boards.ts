import type { Board } from "./contract.ts";
// Facts from each board's pocket.host.json in @pocketjs/targets 0.2.0; tests/boards.test.ts holds them to it.
// Button bits are PocketJS's (BTN in contracts/spec/spec.ts): a is CIRCLE, which confirms, b is CROSS.
export const BIT = { up: 0x10, right: 0x20, down: 0x40, left: 0x80, a: 0x2000, b: 0x4000 } as const;
export const BOARDS: readonly Board[] = [
  { id: "tab5", flash: true, name: "Tab5", maker: "M5Stack", soc: "ESP32-P4", target: "m5stack-tab5", module: "@pocketjs/targets/m5stack-tab5", width: 640, height: 360, density: 2, hz: 60, touch: true, keys: [], project: "thermostat" },
  { id: "stopwatch", flash: true, name: "StopWatch", maker: "M5Stack", soc: "ESP32-S3", target: "m5stack-stopwatch", module: "@pocketjs/targets/m5stack-stopwatch", width: 466, height: 466, density: 1, hz: 60, round: true, touch: true, keys: [{ name: "A", bit: BIT.a }, { name: "B", bit: BIT.b }], project: "stopwatch" },
  { id: "sticks3", flash: true, name: "StickS3", maker: "M5Stack", soc: "ESP32-S3", target: "m5-sticks3", module: "@pocketjs/targets/m5stack-sticks3", width: 135, height: 240, density: 1, hz: 60, touch: false, keys: [{ name: "A", bit: BIT.a }, { name: "B", bit: BIT.b }], project: "pomodoro" },
  { id: "atoms3", name: "AtomS3", maker: "M5Stack", soc: "ESP32-S3", target: "m5stack-atoms3", module: "@pocketjs/targets/m5stack-atoms3", width: 128, height: 128, density: 1, hz: 30, touch: false, keys: [{ name: "BTN", bit: BIT.a, hold: BIT.b }], aotOnly: true, project: "dice" },
  { id: "atoms3r", name: "AtomS3R", maker: "M5Stack", soc: "ESP32-S3", target: "m5stack-atoms3", module: "@pocketjs/targets/m5stack-atoms3", width: 128, height: 128, density: 1, hz: 30, touch: false, keys: [{ name: "BTN", bit: BIT.a, hold: BIT.b }], aotOnly: true, project: "pet" },
  { id: "corep4x", flash: true, name: "CoreP4X", maker: "M5Stack", soc: "ESP32-P4", target: "m5stack-corep4x", module: "@pocketjs/targets/m5stack-corep4x", width: 480, height: 480, density: 1, hz: 60, touch: true, keys: [], project: "player" },
  { id: "mosaicox", name: "MosaicoX", maker: "SiFli", soc: "SF32LB57", target: "sifli-sf32lb57-mosaicox", module: "@pocketjs/targets/sifli-sf32lb57-mosaicox", width: 480, height: 480, density: 1, hz: 60, touch: true, keys: [{ name: "KEY1", bit: BIT.b }], project: "blocks" },
  { id: "d125", name: "D125 Demo 132", maker: "ArtInChip", soc: "D125", target: "aic-d125-demo132", module: "@pocketjs/targets/aic-d125-demo132", width: 512, height: 300, density: 2, hz: 60, touch: true, contacts: 5, keys: [], project: "panel" },
];
export const board = (id: string): Board => { const b = BOARDS.find((x) => x.id === id); if (!b) throw new Error(`no board ${id}`); return b; };
