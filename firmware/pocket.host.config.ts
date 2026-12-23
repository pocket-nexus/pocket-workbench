// The generic runtime of one board: its target from @pocketjs/targets, a partition for the app, and workbench_slot, which
// runs the bundle in it. tools/firmware.ts builds this once for each board, named by WORKBENCH_BOARD. The kit makes the
// ESP-IDF project's name from `output`: workbench_<board>, which src/device/firmware.ts looks for on a board.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineHostConfig } from "@pocketjs/framework/host-config";
import { defineNativeModule } from "@pocketjs/targets/core";
import { board } from "../src/boards.ts";
import { isFlashBoard } from "../src/device/firmware.ts";
import { HOSTS } from "../src/device/hosts.ts";
import { HEAP, KEYS, QEMU, TARGETS } from "./boards.ts";

const id = process.env.WORKBENCH_BOARD ?? "", out = process.env.WORKBENCH_OUT ?? "";
if (!isFlashBoard(id) || !out) throw new Error("run bun tools/firmware.ts");
const qemu = process.env.WORKBENCH_QEMU === "1", facts = board(id), host = HOSTS[id], keys = qemu ? undefined : KEYS[id];
const { version } = await Bun.file(join(import.meta.dir, "../node_modules/@pocketjs/framework/package.json")).json();

const slot = defineNativeModule({
  id: "workbench-slot",
  root: import.meta.dir,
  espIdf: {
    components: ["workbench_slot"],
    requires: ["workbench_slot"],
    sdkconfig: [
      // The same sources give the same version, wherever and whenever they are built.
      "CONFIG_APP_REPRODUCIBLE_BUILD=y", "CONFIG_APP_PROJECT_VER_FROM_CONFIG=y", `CONFIG_APP_PROJECT_VER="pocketjs-${version}"`,
      // QEMU has a UART, and its flash chip does not do quad I/O.
      ...(qemu ? ["# CONFIG_ESP_CONSOLE_USB_SERIAL_JTAG is not set", "CONFIG_ESP_CONSOLE_UART_DEFAULT=y", "# CONFIG_ESPTOOLPY_FLASHMODE_QIO is not set", "CONFIG_ESPTOOLPY_FLASHMODE_DIO=y"] : []),
      ...(HEAP[id] ? [`CONFIG_WORKBENCH_JS_HEAP=${HEAP[id]}`] : []),
      ...(keys ? [`CONFIG_WORKBENCH_KEY_A=${keys[0]}`, `CONFIG_WORKBENCH_KEY_B=${keys[1]}`] : []),
    ],
  },
  hooks: { headers: ["workbench_slot.h"], onGuestReady: "workbench_on_guest_ready", ...(keys && { buttons: "workbench_buttons" }) },
});

// Without `bytecode`: the waiting app then needs no QuickJS compiler on the machine that builds this.
const { bytecode: _, ...contract } = host;
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "host.json"), JSON.stringify(contract));

export default defineHostConfig({
  host: (qemu ? QEMU : TARGETS[id]).compose({ mode: "js", host: join(out, "host.json"), partitions: join(import.meta.dir, `partitions/${id}.csv`), modules: [slot] }),
  app: {
    id: "dev.pocketjs.workbench.waiting", title: "Workbench", output: `workbench-${id}`, entry: "waiting/main.tsx", framework: "solid", tickHz: facts.hz,
    viewport: { fixed: { logical: [facts.width, facts.height], presentation: "native" } }, features: host.capabilities as never,
  },
});
