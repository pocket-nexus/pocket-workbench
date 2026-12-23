// The boards on the bench are the ones @pocketjs/targets describes.
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { BIT, BOARDS } from "../src/boards.ts";
import { ROOT } from "../tools/paths.ts";
import { BTN } from "pocketjs/contracts/spec/spec.ts";

interface HostFile { id: string; cadences: number[]; display: { logicalViewports: [number, number][]; rasterDensity: number }; panel: { primary: [number, number] }; capabilities: string[]; input?: { touchContacts?: number }; bytecode?: { source: "keep" | "drop" } }
const host = (module: string): Promise<HostFile> => Bun.file(join(ROOT, "node_modules/@pocketjs/targets/targets", module.split("/").at(-1)!, "pocket.host.json")).json();

describe.each(BOARDS.map((b) => [b.id, b] as const))("%s", (_, b) => {
  test("has its target's screen, rate and input", async () => {
    const h = await host(b.module), [w, l] = h.display.logicalViewports[0]!;
    expect({ target: b.target, width: b.width, height: b.height, density: b.density, touch: b.touch, contacts: b.touch ? b.contacts ?? 1 : 0, buttons: b.keys.length > 0 })
      .toEqual({ target: h.id, width: w, height: l, density: h.display.rasterDensity, touch: h.capabilities.includes("input.touch"), contacts: h.capabilities.includes("input.touch") ? h.input?.touchContacts ?? 1 : 0, buttons: h.capabilities.includes("input.buttons") });
    expect(h.cadences).toContain(b.hz);
    expect([b.width * b.density, b.height * b.density].sort()).toEqual([...h.panel.primary].sort());
  });
});
test("key bits are PocketJS's", () => { expect(BIT).toEqual({ up: BTN.UP, right: BTN.RIGHT, down: BTN.DOWN, left: BTN.LEFT, a: BTN.CIRCLE, b: BTN.CROSS }); });
