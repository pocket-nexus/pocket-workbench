// A picture that stretches: corners at their own size, sides along one axis, the middle both ways.
import { For, createMemo } from "solid-js";
import { Image } from "@pocketjs/framework/solid/components";
import { picture, textureSide, type Shader } from "./pixels.ts";

export interface SkinArt {
  key: string;
  /** the natural size, in points */
  w: number; h: number;
  /** what does not stretch: left, top, right, bottom */
  cut: readonly [number, number, number, number];
  paint: Shader;
  /** leave out the middle: something opaque covers it */
  hollow?: boolean;
}
interface Tile { src: string; col: 0 | 1 | 2; row: 0 | 1 | 2; tw: number; th: number }

const cuts = new Map<string, Tile[]>();
/** Side tiles are 4 points long, all the same along that axis, so they stretch without a seam. */
const RUN = 4;

function tilesOf(art: SkinArt): Tile[] {
  let tiles = cuts.get(art.key);
  if (tiles) return tiles;
  tiles = [];
  const [l, t, r, b] = art.cut, xs = [[0, l], [(art.w - RUN + l - r) / 2, RUN], [art.w - r, r]] as const, ys = [[0, t], [(art.h - RUN + t - b) / 2, RUN], [art.h - b, b]] as const;
  for (const row of [0, 1, 2] as const) for (const col of [0, 1, 2] as const) {
    const [x, w] = xs[col], [y, h] = ys[row];
    if (!w || !h || (art.hollow && row === 1 && col === 1)) continue;
    // A stretched axis fills its texture, so no clear texel is sampled at the far end.
    const tw = col === 1 ? textureSide(RUN) : textureSide(w), th = row === 1 ? textureSide(RUN) : textureSide(h);
    const paint: Shader = (px, py) => art.paint(col === 1 ? x + RUN / 2 : x + px, row === 1 ? y + RUN / 2 : y + py);
    tiles.push({ src: picture(`skin:${art.key}:${row}${col}`, col === 1 ? tw : w, row === 1 ? th : h, paint), col, row, tw, th });
  }
  cuts.set(art.key, tiles);
  return tiles;
}

/** `grow` paints that much outside the given rectangle on each side (a shadow): left, top, right, bottom. */
export function Skin(p: { art: SkinArt; w: number; h: number; x?: number; y?: number; grow?: readonly [number, number, number, number] }) {
  const tiles = createMemo(() => tilesOf(p.art));
  const place = (tile: Tile) => {
    const [l, t, r, b] = p.art.cut, g = p.grow ?? [0, 0, 0, 0], x = (p.x ?? 0) - g[0], y = (p.y ?? 0) - g[1], w = p.w + g[0] + g[2], h = p.h + g[1] + g[3];
    return {
      posType: 1, hitPass: 1,
      insetL: x + (tile.col === 0 ? 0 : tile.col === 1 ? l : w - r), insetT: y + (tile.row === 0 ? 0 : tile.row === 1 ? t : h - b),
      width: tile.col === 1 ? Math.max(0, w - l - r) : tile.tw, height: tile.row === 1 ? Math.max(0, h - t - b) : tile.th,
    };
  };
  return <For each={tiles()}>{(tile) => <Image src={tile.src} style={place(tile)} />}</For>;
}
