// The PocketJS mark, as each system would have drawn it.
import { Image, View } from "@pocketjs/framework/solid/components";
import { LOGOS } from "../icons.ts";
import type { StyleObject } from "../kit/style.ts";
import { look } from "../themes/look.ts";

/** `menu` for the Start button and the menu bar, `large` for a window. As wide as `size`, or as it was drawn. */
export function Logo(p: { kind: "menu" | "large"; size?: number; style?: StyleObject }) {
  const art = () => LOGOS[look().id][p.kind], size = () => p.size ?? art().size, box = () => (art().box * size()) / art().size;
  return (
    <View style={{ width: size(), height: size(), hitPass: 1, shrink: 0, ...p.style }}>
      <Image src={art().src} style={{ posType: 1, hitPass: 1, insetL: (size() - box()) / 2, insetT: (size() - box()) / 2, width: box(), height: box() }} />
    </View>
  );
}
