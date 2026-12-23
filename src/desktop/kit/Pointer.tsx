// The mouse pointer. The core draws it over everything, so moving it lays out and repaints nothing else.
import { createEffect } from "solid-js";
import { getOps } from "@pocketjs/framework/host";
import { resolveTexture } from "@pocketjs/framework/native-tree";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { CURSORS } from "../cursors.ts";
import { look } from "../themes/look.ts";
import { at, cursor } from "./input.ts";

export function Pointer() {
  createEffect(() => { const c = CURSORS[look().id][cursor()], texture = resolveTexture(c.src); if (texture !== undefined) getOps().setCursor?.(texture, c.x, c.y, c.box, c.box); });
  let x = NaN, y = NaN;
  onFrame(() => { if (at.x !== x || at.y !== y) { x = at.x; y = at.y; getOps().setCursorPos?.(x, y); } });
  return null;
}
