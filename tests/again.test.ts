import { expect, test } from "bun:test";
import { again } from "../src/again.ts";
test("a file that is late is asked for again", async () => { let n = 0; expect(await again(async () => { if (++n < 4) throw new Error("404"); return "here"; }, 1)).toBe("here"); expect(n).toBe(4); });
test("one that never comes is an error", async () => { let n = 0; expect(again(async () => { n++; throw new Error("404"); }, 1)).rejects.toThrow("404"); await Bun.sleep(80); expect(n).toBe(6); });
