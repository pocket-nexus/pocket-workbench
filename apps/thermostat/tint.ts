import { createEffect } from "solid-js";
import { animate } from "@pocketjs/framework/animation";
import type { NodeMirror } from "@pocketjs/framework/solid/components";

/** `ref={tint("bgColor", color)}`: the node's colour glides whenever `color()` changes. */
export const tint = (prop: "bgColor" | "textColor", color: () => string) => (node: NodeMirror) => {
  createEffect(() => animate(node, prop, color(), { dur: 250 }));
};
