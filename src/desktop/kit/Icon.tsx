import { createMemo } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import type { IconName } from "../icon-names.ts";
import { icon } from "../icons.ts";
import { look } from "../themes/look.ts";
import type { StyleObject } from "./style.ts";

/** A picture of the theme, `size` pixels a side. */
export function Icon(p: { name: IconName; size: number; faint?: boolean; style?: StyleObject }) {
  const art = createMemo(() => icon(look().id, p.name, p.size)), inset = () => (p.size - art().box) / 2;
  return (
    <View style={{ width: p.size, height: p.size, shrink: 0, hitPass: 1, opacity: p.faint ? 0.4 : 1, ...p.style }}>
      <Image src={art().src} style={{ posType: 1, hitPass: 1, insetL: inset(), insetT: inset(), width: art().box, height: art().box }} />
    </View>
  );
}
