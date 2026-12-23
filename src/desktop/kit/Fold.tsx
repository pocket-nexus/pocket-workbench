// What opens and closes a branch of a list: a box with a plus on Windows, a triangle on a Mac.
import { Image } from "@pocketjs/framework/solid/components";
import { look } from "../themes/look.ts";
import { box, mix, over, picture, polygon, rgb, textureSide, type Rgba } from "./pixels.ts";
import type { StyleObject } from "./style.ts";

const SIDE = 9;
function mark(open: boolean): string {
  const id = look().id, key = `fold-${id}-${open}`;
  if (id === "aqua") return picture(key, SIDE, SIDE, (x, y) => [90, 90, 90, polygon(x, y, open ? [0.5, 2, 8.5, 2, 4.5, 8] : [2, 0.5, 8, 4.5, 2, 8.5])]);
  const luna = id === "luna", edge = rgb(luna ? "#7898b5" : "#808080");
  return picture(key, SIDE, SIDE, (x, y) => {
    const face: Rgba = luna ? mix(rgb("#ffffff"), rgb("#d2cbc0"), y / SIDE) : rgb("#ffffff"), inside = box(x - 1, y - 1, SIDE - 2, SIDE - 2, 0);
    const sign = Math.max(box(x - 2, y - 4, 5, 1, 0), open ? 0 : box(x - 4, y - 2, 1, 5, 0)), c = over([0, 0, 0, sign], mix(edge, face, inside));
    return [c[0], c[1], c[2], box(x, y, SIDE, SIDE, luna ? 1 : 0)];
  });
}
export const Fold = (p: { open: boolean; style?: StyleObject }) => <Image src={mark(p.open)} style={{ width: textureSide(SIDE), height: textureSide(SIDE), hitPass: 1, ...p.style }} />;
