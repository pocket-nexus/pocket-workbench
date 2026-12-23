// The board on the cable, with a port and a flasher that only pretend.
import { describe, expect, test } from "bun:test";
import { BOARDS } from "../src/boards.ts";
import type { BoardId, Program, Project, Usb } from "../src/contract.ts";
import { stepsOf, usbWord } from "../src/desktop/lib/usb.ts";
import { UsbBoard, type Link } from "../src/page/usb.ts";

const APP = { id: "dice", title: "Dice", boards: [], files: {} } as Project, PROGRAM: Program = { js: "", pak: new Uint8Array() };
function make(link: Partial<Link> = {}, port?: () => Promise<unknown>) {
  const cable = Object.assign(new EventTarget(), { getInfo: () => ({ usbVendorId: 0x303a, usbProductId: 0x1001 }) }) as unknown as SerialPort, seen: Usb[] = [], lines: string[] = [], written: string[] = []; let hear: ((line: string) => void) | undefined, closed = 0, left = 0;
  const ports = Object.assign(new EventTarget(), { requestPort: (port ?? (async () => cable)) as () => Promise<SerialPort> });
  const whole: Link = { port: cable, async leave() { left++; }, probe: async () => ({ chip: "ESP32-S3", boards: ["stopwatch", "sticks3"] as BoardId[] }), async flash(board, image, on) { on({ step: "check" }); on({ step: "runtime", part: 0.5 }); on({ step: "app", part: 0 }); await Bun.sleep(5); on({ step: "app", part: 1 }); on({ step: "start" }); written.push(`${board} ${image.length}`); return { runtime: true }; }, listen(f) { hear = f; return () => { hear = undefined; }; }, async close() { closed++; }, ...link };
  const usb: UsbBoard = new UsbBoard({ ports, boards: BOARDS, patience: 20, load: async () => ({ link: () => whole, pack: async (p) => new Uint8Array(p.js.length + 1) }), changed: () => seen.push(usb.status), log: (_, line) => lines.push(line) });
  return { usb, seen, lines, written, says: (l: string) => hear?.(l), closed: () => closed, left: () => left, ports, cable };
}
const states = (seen: Usb[]) => seen.map((s) => `${s.state}${s.step ? ` ${s.step}` : ""}`);
/** Dispatches as Chrome does: at the port, and it bubbles to navigator.serial. */
const plug = (m: ReturnType<typeof make>, type: "connect" | "disconnect", port: unknown = m.cable) => { const e = new Event(type), on = m.ports; let target: unknown = port; Object.defineProperty(e, "target", { get: () => target, set: (v) => { target = v; } }); on.dispatchEvent(e); };

describe("a real board", () => {
  test("is asked for, looked at, named and written", async () => {
    const m = make(); await m.usb.connect(); expect(states(m.seen)).toEqual(["asking", "checking", "which"]); expect(m.usb.status.boards).toEqual(["stopwatch", "sticks3"]);
    m.usb.named("sticks3"); await m.usb.install("sticks3", APP, PROGRAM); expect(m.written).toEqual(["sticks3 1"]); expect(states(m.seen).slice(3)).toEqual(["ready", "writing runtime", "writing runtime", "writing app", "writing app", "writing start", "ready"]);
    expect(m.usb.status).toMatchObject({ board: "sticks3", project: "dice" }); m.says("hello"); expect(m.lines).toEqual(["hello"]);
  });
  test("with the runtime on it needs no questions", async () => { const m = make({ probe: async () => ({ chip: "ESP32-P4", runtime: { board: "tab5", version: "1" }, boards: ["tab5"] }) }); await m.usb.connect(); expect(m.usb.status).toMatchObject({ state: "ready", board: "tab5" }); expect(m.left()).toBe(1); m.says("on"); expect(m.lines).toEqual(["on"]); });
  test("another board's runtime does not name it", async () => { const m = make({ probe: async () => ({ chip: "ESP32-S3", runtime: { board: "tab5", version: "1" }, boards: ["sticks3"] }) }); await m.usb.connect(); expect(m.usb.status).toMatchObject({ state: "which", boards: ["sticks3"] }); });
  test("an older runtime is replaced, and that stays a step", async () => {
    const m = make({ probe: async () => ({ chip: "ESP32-P4", runtime: { board: "tab5", version: "1" }, boards: ["tab5"] }) }); await m.usb.connect(); await m.usb.install("tab5", APP, PROGRAM);
    expect(m.seen.filter((s) => s.state === "writing").map((s) => stepsOf(s, "Dice").map((x) => x.is).join(" "))).toEqual(["now next", "now next next", "done now next", "done now next", "done done now"]);
  });
  test("of a build and three more only the last one follows", async () => {
    const m = make(); await m.usb.connect(); m.usb.named("sticks3"); const all = [1, 2, 3, 4].map((n) => m.usb.install("sticks3", APP, { ...PROGRAM, js: "x".repeat(n) })); await Promise.all(all); expect(m.written).toEqual(["sticks3 2", "sticks3 5"]);
  });
  test("nothing chosen is no failure; no click is one", async () => {
    const none = make({}, () => Promise.reject(new DOMException("none", "NotFoundError"))); await none.usb.connect(); expect(none.usb.status).toEqual({ state: "none" });
    const late = make({}, () => Promise.reject(new DOMException("late", "SecurityError"))); await late.usb.connect(); expect(late.usb.status.state).toBe("failed"); expect(late.usb.status.error).toContain("once more");
  });
  test("a failed write says why, lets the port go, and the next Run tries again", async () => {
    let good = false; const m = make({ flash: async () => { if (!good) throw new Error("The board stopped answering."); return { runtime: false }; } }); await m.usb.connect(); m.usb.named("stopwatch"); await m.usb.install("stopwatch", APP, PROGRAM);
    expect(m.usb.status).toMatchObject({ state: "failed", board: "stopwatch", error: "The board stopped answering." }); expect(m.closed()).toBe(1); good = true; await m.usb.install("stopwatch", APP, PROGRAM); expect(m.usb.status.state).toBe("ready"); expect(m.usb.status.error).toBeUndefined();
  });
  test("unplugged and plugged in again it goes on", async () => {
    const m = make(); await m.usb.connect(); m.usb.named("stopwatch"); await m.usb.install("stopwatch", APP, PROGRAM); plug(m, "disconnect"); await Bun.sleep(40); expect(m.usb.status.error).toContain("StopWatch was unplugged"); plug(m, "connect"); await Bun.sleep(1); expect(m.usb.status).toMatchObject({ state: "ready", board: "stopwatch", project: "dice" }); m.says("back"); expect(m.lines).toEqual(["back"]);
  });
  test("a restart, or the same board as another port, is no unplugging", async () => {
    const m = make(); await m.usb.connect(); m.usb.named("stopwatch"); await m.usb.install("stopwatch", APP, PROGRAM); const other = Object.assign(new EventTarget(), { getInfo: m.cable.getInfo });
    plug(m, "disconnect"); plug(m, "connect", other); await Bun.sleep(40); expect(m.usb.status.state).toBe("ready"); m.says("still"); expect(m.lines).toEqual(["still"]);
    plug(m, "disconnect"); await Bun.sleep(40); expect(m.usb.status.state).toBe("failed"); plug(m, "connect", other); await Bun.sleep(1); expect(m.usb.status.state).toBe("ready");
  });
  test("let go, it is gone", async () => { const m = make(); await m.usb.connect(); await m.usb.disconnect(); expect(m.usb.status).toEqual({ state: "none" }); expect(m.closed()).toBe(1); await m.usb.install("stopwatch", APP, PROGRAM); expect(m.written).toEqual([]); });
  test("a browser without Web Serial says so", async () => { const usb = new UsbBoard({ boards: BOARDS, load: () => Promise.reject(new Error("never")), changed() {}, log() {} }); await usb.connect(); expect(usb.status.cannot).toContain("Chrome"); });
});
describe("its words", () => {
  test("the runtime is a step only when it is written", () => {
    expect(stepsOf({ state: "writing", step: "runtime", part: 0.5 }, "Dice").map((s) => s.is)).toEqual(["now", "next", "next"]); expect(stepsOf({ state: "writing", step: "app", part: 0.5 }, "Dice").map((s) => s.is)).toEqual(["done", "now", "next"]); expect(stepsOf({ state: "writing", runtime: "1", step: "start" }, "Dice").map((s) => s.is)).toEqual(["done", "now"]);
    expect(usbWord({ state: "writing", step: "app", part: 0.427 }, "Tab5")).toBe("Writing to the Tab5: 42%");
  });
});
