// Which picture belongs to which name and size, the same for every set.
import { BOARDS } from "../../src/boards.ts";
import type { ThemeId } from "../../src/contract.ts";
import type { IconName } from "../../src/desktop/icon-names.ts";
import { type Pixels, rasterise, Sheet } from "./kit.ts";
import { aqua } from "./aqua.ts";
import { drawClassic } from "./classic.ts";
import { luna } from "./luna.ts";

export const DENSITY = 2;
const TOOLS: readonly IconName[] = ["run", "pause", "step", "stop", "reboot", "power", "save", "revert", "inspect", "camera", "search", "rewind"], STATES: readonly IconName[] = ["info", "warning", "error", "check"];
const isTool = (n: IconName) => TOOLS.includes(n), isState = (n: IconName) => STATES.includes(n), isBoard = (n: IconName) => BOARDS.some((b) => n === `board-${b.id}`);
export const sizesOf = (theme: ThemeId, n: IconName): number[] => (isTool(n) ? [16, 24] : isState(n) ? [16, 32] : theme === "aqua" && !n.startsWith("f") && !isBoard(n) ? [16, 32, 48, 64] : [16, 32, 48]);
/** Logical side of the square texture that holds an icon: a power of two. */
export const canvasOf = (size: number) => 2 ** Math.ceil(Math.log2(size));

interface SvgSet { big: Partial<Record<IconName, (s: Sheet) => string>>; small: Partial<Record<IconName, (s: Sheet) => string>>; tools: Partial<Record<IconName, (s: Sheet) => string>>; shadow(s: Sheet, art: string, size: number): string }
/** The picture in the middle of its canvas. Classic comes in logical pixels, the others in device pixels. */
export async function draw(theme: ThemeId, name: IconName, size: number): Promise<Pixels> {
  if (theme === "classic") return drawClassic(name, size).pixels(canvasOf(size));
  const set: SvgSet = theme === "luna" ? luna : aqua, s = new Sheet(), tool = set.tools[name], make = tool ?? (size === 16 ? set.small[name] : set.big[name]), space = tool || size === 16 ? 16 : 48; if (!make) throw new Error(`${theme} has no ${name}`);
  const art = make(s), canvas = canvasOf(size);
  return rasterise(s.svg(size, canvas, set.shadow(s, `<g transform="scale(${size / space})">${art}</g>`, size)), canvas * DENSITY);
}
