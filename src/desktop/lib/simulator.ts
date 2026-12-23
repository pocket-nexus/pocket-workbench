// How a board's picture is drawn in its window: its size, and the pieces a picture larger than a texture is cut into.
import type { Board } from "../../contract.ts";

type Screen = Pick<Board, "width" | "height" | "density">;
/** device pixels to a pixel of the desktop */
const DENSITY = 2;
/** the largest side of a texture */
const MOST = 512;
/** What a new window gives the picture. */
const ROOM = { w: 400, h: 380 };

/** The picture's size in `w` x `h`. Where whole pixels fill most of the room they stay square and `sharp`. */
export function pictureSize(b: Screen, w: number, h: number): { w: number; h: number; sharp: boolean } {
  const W = b.width * b.density, H = b.height * b.density, most = Math.max(0.05, Math.min((w * DENSITY) / W, (h * DENSITY) / H)), whole = Math.floor(most), sharp = whole >= 1 && whole / most > 0.8, k = sharp ? whole : most;
  return { w: Math.round(W * k) / DENSITY, h: Math.round(H * k) / DENSITY, sharp };
}
export const naturalSize = (b: Screen) => pictureSize(b, ROOM.w, ROOM.h);

/** `from` and `size` in the picture's pixels; `at` and `show` are where it is seen, in the desktop's device pixels. A piece is larger than what is seen of it, so its edge is smooth. */
export interface Piece { from: number; size: number; at: number; show: number }
/** Cuts a side of `total` pixels that is `shown` device pixels long. A cut lies where both grids nearly meet. */
export function pieces(total: number, shown: number): Piece[] {
  const n = total <= MOST ? 1 : Math.ceil(total / (MOST - 32)), k = shown / total, cuts = [0];
  for (let i = 1; i < n; i++) { const middle = Math.round((total * i) / n); let best = middle, off = 1; for (let c = middle - 12; c <= middle + 12; c++) { const o = Math.abs(c * k - Math.round(c * k)); if (o < off - 1e-6) { best = c; off = o; } } cuts.push(best); }
  cuts.push(total);
  return cuts.slice(0, -1).map((cut, i) => { const from = Math.max(0, cut - 2), at = Math.round(cut * k); return { from, size: Math.min(total, cuts[i + 1]! + 2) - from, at, show: Math.round(cuts[i + 1]! * k) - at }; });
}
/** The side of the texture that holds `n` pixels. */
export const textureOf = (n: number) => { let side = 8; while (side < n) side *= 2; return side; };
/** A piece of a picture as an image entry: size, format, sampling, then the pixels. The texels beside it repeat its edge. */
export function entryOf(picture: { width: number; rgba: Uint8Array }, x: Piece, y: Piece, sharp: boolean, into?: Uint8Array): Uint8Array {
  const w = textureOf(x.size), h = textureOf(y.size), size = 8 + w * h * 4, out = into?.length === size ? into : new Uint8Array(size), row = x.size * 4; out.set([w & 255, w >> 8, h & 255, h >> 8, 0, sharp ? 0 : 2, 0, 0]);
  for (let j = 0; j < y.size; j++) { const from = ((y.from + j) * picture.width + x.from) * 4, to = 8 + j * w * 4; out.set(picture.rgba.subarray(from, from + row), to); if (x.size < w) out.copyWithin(to + row, to + row - 4, to + row); }
  if (y.size < h) out.copyWithin(8 + y.size * w * 4, 8 + (y.size - 1) * w * 4, 8 + y.size * w * 4); return out;
}
