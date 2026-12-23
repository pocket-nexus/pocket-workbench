// How the generic runtime differs from board to board. Everything else is the board's target in @pocketjs/targets.
import m5stackCoreP4X from "@pocketjs/targets/m5stack-corep4x";
import m5stackStickS3 from "@pocketjs/targets/m5stack-sticks3";
import m5stackStopwatch from "@pocketjs/targets/m5stack-stopwatch";
import m5stackTab5 from "@pocketjs/targets/m5stack-tab5";
import { createEspIdfBoardTarget } from "@pocketjs/targets/kits/esp-idf";
import type { FlashBoard } from "../src/device/firmware.ts";

export const TARGETS = { tab5: m5stackTab5, corep4x: m5stackCoreP4X, stopwatch: m5stackStopwatch, sticks3: m5stackStickS3 };
/** GPIO of the keys A and B: the targets leave the keys to the application's modules. */
export const KEYS: Partial<Record<FlashBoard, [a: number, b: number]>> = { stopwatch: [2, 1], sticks3: [11, 12] };
/** Bytes of JS heap where the target's limit is too low for the page's script: about 4.5 MB while it starts. */
export const HEAP: Partial<Record<FlashBoard, number>> = { sticks3: 6 << 20 };
/** A StickS3 without its hardware, for tools/firmware-qemu.ts: the same chip settings, flash layout and slot. */
export const QEMU = createEspIdfBoardTarget({
  id: "m5-sticks3", title: "ESP32-S3 in QEMU", chip: "esp32s3", root: import.meta.dir, defaultMode: "js", supportedModes: ["js"], baseModules: [],
  partitions: "partitions/sticks3.csv", mainEntry: "qemu/main.c", sdkconfigDefaults: [Bun.resolveSync("@pocketjs/targets/package.json", import.meta.dir).replace(/package\.json$/, "targets/m5stack-sticks3/sdkconfig.defaults")],
});
