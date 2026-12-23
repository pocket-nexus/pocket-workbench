import { describe, expect, test } from "bun:test";
import { actionOf, readKey } from "../../src/desktop/code/keys.ts";
import { layoutRow, numberAt, stepNumber } from "../../src/desktop/code/rows.ts";
import { Syntax } from "../../src/desktop/code/tokens.ts";

const row = (text: string) => layoutRow(text, new Syntax([text], "tsx").line(0), 7, () => 12);
describe("a line's texts", () => {
  test("one for a colour, with spaces where the others are", () => { const pieces = row("const a = 1;").pieces; expect(pieces.find((p) => p.kind === "keyword")).toEqual({ x: 0, text: "const", kind: "keyword" }); expect(pieces.length).toBe(new Set(pieces.map((p) => p.kind)).size); });
  test("a column's place and back", () => { const r = row("abc"); expect(r.x(2)).toBe(14); expect([r.col(10), r.col(11), r.col(11, true), r.col(99)]).toEqual([1, 2, 1, 3]); });
  test("a character of another width moves what follows", () => { const r = row("// 日本 x"); expect([r.x(3), r.x(4), r.x(5), r.width]).toEqual([21, 33, 45, 59]); expect(r.col(34)).toBe(4); });
  test("a colour gets room for its swatch", () => { const r = row('c = "#ff8800";'); expect(r.swatches.map((s) => [s.start, s.x])).toEqual([[5, 35]]); expect(r.x(5)).toBe(49); expect(layoutRow('c = "#ff8800";', new Syntax(['c = "#ff8800";'], "tsx").line(0), 7, () => 7, false).x(5)).toBe(35); });
});

const step = (text: string, col: number, steps: number) => { const n = numberAt(text, col); return n && text.slice(0, n.start) + stepNumber(text, n, steps) + text.slice(n.end); };
describe("numbers", () => {
  test("in a class and in code", () => { expect(step("left-[208]", 7, 2)).toBe("left-[210]"); expect(step("x = 1.50", 5, -1)).toBe("x = 1.49"); expect(step("x = -3", 5, 4)).toBe("x = 1"); expect(step("a-3", 2, 1)).toBe("a-4"); });
  test("not in a name or a colour", () => { expect(numberAt("#ff8800", 4)).toBeUndefined(); expect(numberAt("item12", 5)).toBeUndefined(); expect(numberAt("a 12", 0)).toBeUndefined(); });
  test("the next shade there is", () => { expect(step("bg-slate-900", 10, 1)).toBe("bg-slate-950"); expect(step("bg-slate-100", 10, -1)).toBe("bg-slate-50"); expect(step("bg-slate-50", 10, -1)).toBe("bg-slate-50"); });
  test("a gap is never less than nothing", () => { expect(step("gap-1", 4, -3)).toBe("gap-0"); });
});

describe("keys", () => {
  const does = (key: string, shift?: boolean) => actionOf(readKey(key, shift));
  test("of a Mac and of Windows", () => { expect(does("Meta+ArrowLeft")).toEqual({ move: "home", extend: false }); expect(does("Control+Shift+ArrowRight")).toEqual({ move: "wordRight", extend: true }); expect(does("Alt+Backspace")).toEqual({ erase: "word", forward: false }); expect(does("Meta+z", true)).toBe("redo"); expect(does("Control+Z")).toBe("redo"); expect(does("Control+y")).toBe("redo"); });
  test("AltGr types", () => { expect(does("Control+Alt+c")).toBeUndefined(); });
  test("not the letters themselves, and not Enter to run", () => { expect(does("a")).toBeUndefined(); expect(does("Meta+Enter")).toBeUndefined(); expect(does("+")).toBeUndefined(); });
});
