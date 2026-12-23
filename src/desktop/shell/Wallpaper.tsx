import { For } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import { wallpaper } from "../settings.ts";

export function Wallpaper() {
  return (
    <View class="absolute left-0 top-0 right-0 bottom-0" style={{ hitPass: 1, bgColor: wallpaper().color }}>
      <For each={wallpaper().tiles}>{(t) => <Image src={t.src} style={{ posType: 1, hitPass: 1, insetL: t.x, insetT: t.y, width: t.width, height: t.height }} />}</For>
    </View>
  );
}
