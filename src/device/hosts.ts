// The host contracts of the boards an app can be sent to, as @pocketjs/targets ships them.
import type { PocketProfile } from "pocketjs/contracts/spec/profile.ts";
import corep4x from "../../node_modules/@pocketjs/targets/targets/m5stack-corep4x/pocket.host.json";
import sticks3 from "../../node_modules/@pocketjs/targets/targets/m5stack-sticks3/pocket.host.json";
import stopwatch from "../../node_modules/@pocketjs/targets/targets/m5stack-stopwatch/pocket.host.json";
import tab5 from "../../node_modules/@pocketjs/targets/targets/m5stack-tab5/pocket.host.json";
import type { FlashBoard } from "./firmware.ts";

export const HOSTS = { tab5, corep4x, stopwatch, sticks3 } as unknown as Record<FlashBoard, PocketProfile>;
