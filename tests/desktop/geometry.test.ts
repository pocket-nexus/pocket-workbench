import { describe, expect, test } from "bun:test";
import { cascaded, edgesAt, fitted, moved, placed, resized } from "../../src/desktop/lib/geometry.ts";
import { front, lowered, raised, removed } from "../../src/desktop/lib/stack.ts";

const area = { x: 0, y: 22, w: 1024, h: 560 }, min = { w: 200, h: 120 }, start = { x: 100, y: 100, w: 400, h: 300 };

describe("moving", () => {
  test("follows the pointer", () => expect(moved(start, 140.4, 90, area)).toEqual({ x: 140, y: 90, w: 400, h: 300 }));
  test("keeps the caption on the screen", () => {
    expect(moved(start, -900, -50, area)).toEqual({ x: -336, y: 22, w: 400, h: 300 });
    expect(moved(start, 5000, 5000, area)).toEqual({ x: 960, y: 562, w: 400, h: 300 });
  });
});

describe("resizing", () => {
  test("moves only the dragged sides", () => {
    expect(resized(start, "se", 50, 20, min, area)).toEqual({ x: 100, y: 100, w: 450, h: 320 });
    expect(resized(start, "nw", 50, 20, min, area)).toEqual({ x: 150, y: 120, w: 350, h: 280 });
  });
  test("stops at the least size with the other side in place", () => {
    expect(resized(start, "w", 900, 0, min, area)).toEqual({ x: 300, y: 100, w: 200, h: 300 });
    expect(resized(start, "n", 0, 900, min, area)).toEqual({ x: 100, y: 280, w: 400, h: 120 });
  });
  test("stops at the work area", () => {
    expect(resized(start, "se", 5000, 5000, min, area)).toEqual({ x: 100, y: 100, w: 924, h: 482 });
    expect(resized(start, "n", 0, -5000, min, area)).toEqual({ x: 100, y: 22, w: 400, h: 378 });
  });
  test("finds the side under the pointer", () => {
    const size = { w: 400, h: 300 };
    expect(edgesAt(1, 150, size, 4)).toBe("w");
    expect(edgesAt(200, 299, size, 4)).toBe("s");
    expect(edgesAt(2, 8, size, 4)).toBe("nw");
    expect(edgesAt(395, 298, size, 4)).toBe("se");
    expect(edgesAt(200, 150, size, 4)).toBe("");
  });
});

describe("placing", () => {
  test("shrinks and moves a window into the work area", () => expect(fitted({ x: 900, y: 0, w: 2000, h: 700 }, area, min)).toEqual({ x: 0, y: 22, w: 1024, h: 560 }));
  test("steps aside when the corner is taken", () => {
    const first = placed({ w: 400, h: 300 }, { x: 60, y: 40 }, [], area, min), second = placed({ w: 400, h: 300 }, { x: 60, y: 40 }, [first], area, min);
    expect(first).toEqual({ x: 60, y: 40, w: 400, h: 300 });
    expect(second).toEqual({ x: 86, y: 66, w: 400, h: 300 });
  });
  test("a cascade stays inside", () => { for (const r of cascaded(Array.from({ length: 12 }, () => ({ w: 700, h: 500 })), area, min)) expect(fitted(r, area, min)).toEqual(r); });
});

describe("order", () => {
  test("raise, remove, front", () => {
    expect(raised(["a", "b", "c"], "a")).toEqual(["b", "c", "a"]);
    expect(removed(["a", "b", "c"], "b")).toEqual(["a", "c"]);
    expect(front(["a", "b", "c"], (id) => id === "c")).toBe("b");
    expect(front(["a"], () => true)).toBeUndefined();
  });
  test("nothing changes when it is in front already", () => { const order = ["a", "b"]; expect(raised(order, "b")).toBe(order); });
  test("lowering walks through all windows", () => { let o: readonly string[] = ["a", "b", "c"]; const seen: string[] = []; for (let i = 0; i < 3; i++) { seen.push(o.at(-1)!); o = lowered(o, o.at(-1)!); } expect(seen).toEqual(["c", "b", "a"]); });
});
