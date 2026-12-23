import { describe, expect, test } from "bun:test";
import { BOARDS } from "../../src/boards.ts";
import { entryOf, naturalSize, pictureSize, pieces, textureOf } from "../../src/desktop/lib/simulator.ts";
import { contained } from "../../src/page/box.ts";

describe("a board's picture in its window", () => {
  test("keeps its shape and fits", () => { for (const b of BOARDS) { const s = naturalSize(b); expect(s.w).toBeLessThanOrEqual(400); expect(s.h).toBeLessThanOrEqual(380); expect(Math.abs(s.w / s.h - b.width / b.height)).toBeLessThan(0.01); } });
  test("small screens show whole, square pixels", () => { const b = BOARDS.find((x) => x.id === "atoms3")!, s = pictureSize(b, 330, 330); expect(s.sharp).toBe(true); expect((s.w * 2) % (b.width * b.density)).toBe(0); });
  test("pieces fit a texture, touch each other and cover all", () => {
    for (const b of BOARDS) for (let width = 90; width < 700; width += 7) {
      const total = b.width * b.density, shown = Math.round(width * 2), all = pieces(total, shown); let at = 0;
      for (const p of all) { expect(p.size).toBeLessThanOrEqual(512); expect(p.at).toBe(at); at += p.show; const k = shown / total; expect((p.from + p.size) * k).toBeGreaterThanOrEqual(at - 1); expect(p.from * k).toBeLessThanOrEqual(p.at + 1); } expect(at).toBe(shown);
    }
  });
  test("a piece that does not fill its texture repeats its edge", () => {
    const rgba = new Uint8Array(3 * 3 * 4).map((_, i) => (i % 4 === 3 ? 255 : i >> 2)), e = entryOf({ width: 3, rgba }, { from: 1, size: 2, at: 0, show: 2 }, { from: 0, size: 3, at: 0, show: 3 }, true); expect(textureOf(2)).toBe(8);
    expect([...e.subarray(0, 4)]).toEqual([8, 0, 8, 0]); const at = (x: number, y: number) => e[8 + (y * 8 + x) * 4]; expect([at(0, 0), at(1, 0), at(2, 0), at(0, 2), at(1, 2), at(0, 3)]).toEqual([1, 2, 2, 7, 8, 7]);
  });
});
describe("full screen", () => {
  test("leaves black beside or above, as a video does", () => {
    expect(contained(1024, 640, { w: 1920, h: 1080 })).toEqual({ x: 96, y: 0, w: 1728, h: 1080 });
    expect(contained(1024, 640, { w: 390, h: 844 }, 2)).toEqual({ x: 0, y: 300, w: 390, h: 244 });
    expect(contained(1024, 640, { w: 1280, h: 800 })).toEqual({ x: 0, y: 0, w: 1280, h: 800 });
  });
});
