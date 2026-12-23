import { describe, expect, test } from "bun:test";
import { dockLayout } from "../../src/desktop/lib/dock.ts";
import { entry, pressed, selection, typed } from "../../src/desktop/lib/field.ts";
import { appended, counts, KEEP, type Line } from "../../src/desktop/lib/log.ts";
import { furthest, thumbOf, topAt } from "../../src/desktop/lib/scroll.ts";
import { firstLine, firstSetting, isAlive, placeIn, sizeWord } from "../../src/desktop/lib/words.ts";
import type { DeviceState, DeviceStatus } from "../../src/contract.ts";

const line = (text: string, board = "Tab5", level: Line["level"] = "log") => ({ board, level, text, frame: 1 });
const all = (...rows: Omit<Line, "count">[]) => rows.reduce<readonly Line[]>(appended, []);

describe("the console's lines", () => {
  test("the same line again counts up and leaves the old list alone", () => {
    const once = all(line("a")), twice = appended(once, { ...line("a"), frame: 9 });
    expect(twice).toEqual([{ ...line("a"), frame: 9, count: 2 }]);
    expect(once[0]!.count).toBe(1);
  });
  test("another board or level is another line", () => expect(all(line("a"), line("a", "AtomS3"), line("a", "AtomS3", "warn"))).toHaveLength(3));
  test("the oldest lines go when there are too many", () => {
    const rows = all(...Array.from({ length: KEEP * 2 + 1 }, (_, i) => line(`${i}`)));
    expect(rows.length).toBeLessThanOrEqual(KEEP);
    expect(rows.at(-1)!.text).toBe(`${KEEP * 2}`);
  });
  test("counts repeats, by board", () => {
    const rows = all(line("x", "Tab5", "error"), line("x", "Tab5", "error"), line("y", "AtomS3", "error"), line("z", "Tab5", "warn"));
    expect(counts(rows)).toEqual({ log: 0, warn: 1, error: 3 });
    expect(counts(rows, "AtomS3")).toEqual({ log: 0, warn: 0, error: 1 });
  });
});

describe("a scroll bar", () => {
  const long = { top: 0, total: 1000, view: 250 };
  test("needs no thumb when everything shows", () => expect(thumbOf({ top: 0, total: 100, view: 250 }, 200, 16)).toBeNull());
  test("the thumb is as large as the part that shows, and reaches both ends", () => {
    expect(thumbOf(long, 200, 16)).toEqual({ at: 0, size: 50 });
    expect(thumbOf({ ...long, top: furthest(long) }, 200, 16)).toEqual({ at: 150, size: 50 });
    expect(thumbOf({ ...long, total: 1e6 }, 200, 16)!.size).toBe(16);
  });
  test("a dragged thumb gives the position it stands for", () => {
    const thumb = thumbOf(long, 200, 16)!;
    expect(topAt(long, 200, thumb, 75)).toBe(375);
    expect(topAt(long, 200, thumb, -40)).toBe(0);
    expect(topAt(long, 200, thumb, 999)).toBe(furthest(long));
  });
});

describe("a field", () => {
  const keys = (text: string, ...names: string[]) => names.reduce((e, name) => pressed(e, name) ?? e, entry(text));
  test("types over the selection", () => expect(typed(keys("one two", "Control+Shift+ArrowLeft"), "2")).toEqual({ text: "one 2", caret: 5, anchor: 5 }));
  test("selects by character and word", () => {
    expect(selection(keys("one two", "Shift+ArrowLeft"))).toBe("o");
    expect(selection(keys("one two", "Control+a"))).toBe("one two");
  });
  test("an arrow leaves the selection at its end", () => expect(keys("abc", "Control+a", "ArrowLeft").caret).toBe(0));
  test("deletes to both sides", () => {
    expect(keys("abc", "ArrowLeft", "Backspace").text).toBe("ac");
    expect(keys("abc", "Home", "Delete").text).toBe("bc");
    expect(keys("one two", "Control+Backspace").text).toBe("one ");
  });
  test("leaves other keys to the window", () => expect(pressed(entry("a"), "F8")).toBeNull());
});

describe("the dock", () => {
  const at = (pointer: number, grown: number) => dockLayout({ count: 9, split: 8, pointer, grown, screen: 1024 });
  test("rests in the middle of the screen", () => { const d = at(-1, 0); expect(d.left + d.width / 2).toBe(512); expect(new Set(d.items.map((i) => i.size)).size).toBe(1); });
  test("the icon under the pointer is the largest", () => {
    const rest = at(-1, 0), third = rest.items[2]!, d = at(third.x + third.size / 2, 1), sizes = d.items.map((i) => i.size);
    expect(sizes.indexOf(Math.max(...sizes))).toBe(2);
    expect(third.x + third.size / 2).toBeGreaterThan(d.items[2]!.x);
    expect(third.x + third.size / 2).toBeLessThan(d.items[2]!.x + d.items[2]!.size);
  });
  test("icons never overlap", () => { for (let x = 0; x < 1024; x += 16) { const { items } = at(x, 1); for (let i = 1; i < items.length; i++) expect(items[i]!.x).toBeGreaterThanOrEqual(items[i - 1]!.x + items[i - 1]!.size); } });
});

describe("words", () => {
  const status = (state: DeviceState): DeviceStatus => ({ id: "tab5", state, project: "thermostat", fps: 0, ms: 0, memory: 0, frame: 0 });
  test("a paused board is alive, a crashed one is not", () => { expect(isAlive(status("paused"))).toBe(true); expect(isAlive(status("failed"))).toBe(false); expect(isAlive(status("off"))).toBe(false); expect(isAlive(undefined)).toBe(false); });
  test("finds the first color to change", () => expect(firstSetting('import x from "x";\nconst PACE = 90;\nexport const ACCENT: Color = "#3fd0e8";')).toEqual({ name: "ACCENT", line: 3, column: 30, isColor: true }));
  test("takes another plain value without one, but not the screen's size", () => {
    expect(firstSetting("const WIDTH = 466;\nconst THEMES = { a: 1 };\nconst PIXEL = 4;")).toEqual({ name: "PIXEL", line: 3, column: 15, isColor: false });
    expect(firstSetting("const HEIGHT = 240;")).toBeUndefined();
  });
  test("reads the project's own place out of a stack trace", () => {
    const trace = "Error: boom\n    at guest_call (/lib/wasm-ops.js:66:163)\n    at <anonymous> (parts/Dial.tsx:8:16)\n    at R (App.tsx:2:1)";
    expect(firstLine(trace)).toBe("Error: boom");
    expect(placeIn(trace, ["App.tsx", "parts/Dial.tsx"])).toEqual({ file: "parts/Dial.tsx", line: 8, column: 16 });
    expect(placeIn(trace, ["main.tsx"])).toBeUndefined();
  });
  test("sizes", () => expect([900, 2048, 3 * 1024 * 1024].map(sizeWord)).toEqual(["900 B", "2 KB", "3.0 MB"]));
});
