// A screen's picture and its smaller copies, one after the other in one buffer. The worker makes the copies: a GPU that
// makes them itself between two frames may show them half done.
export interface Level { /** first byte */ at: number; width: number; height: number }
export function levels(width: number, height: number): Level[] {
  const out: Level[] = []; for (let at = 0; ; at += width * height * 4, width >>= 1, height >>= 1) { if (!width || !height || out.length > 5) return out; out.push({ at, width, height }); }
}
export const total = (l: readonly Level[]): number => { const last = l.at(-1)!; return last.at + last.width * last.height * 4; };
/** Fills every level from the first: means of two by two pixels, four channels in two additions each. */
export function reduce(buffer: ArrayBuffer, l: readonly Level[]): void {
  const px = new Uint32Array(buffer), M = 0x00ff00ff, HALF = 0x00020002;
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1]!, b = l[i]!, w = a.width; let to = b.at >> 2;
    for (let y = 0; y < b.height; y++) for (let x = 0, p = (a.at >> 2) + y * 2 * w; x < b.width; x++, p += 2) {
      const q = px[p]!, r = px[p + 1]!, s = px[p + w]!, t = px[p + w + 1]!;
      px[to++] = q === r && q === s && q === t ? q : ((((q & M) + (r & M) + (s & M) + (t & M) + HALF) >>> 2) & M) | ((((((q >>> 8) & M) + ((r >>> 8) & M) + ((s >>> 8) & M) + ((t >>> 8) & M) + HALF) >>> 2) & M) << 8);
    }
  }
}
