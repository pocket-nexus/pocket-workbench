// How far something is: blocks in the 1990s, blocks of green light after them, then a blue tube.
import { For, Show } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { look } from "../themes/look.ts";
import type { StyleObject } from "./style.ts";

export function Progress(p: { width: number; /** 0 to 1 */ value: number; style?: StyleObject }) {
  const id = () => look().id, value = () => Math.max(0, Math.min(1, p.value)), step = () => (id() === "luna" ? 8 : 10), blocks = () => Math.round((value() * (p.width - 6)) / step());
  return (
    <Show when={id() !== "aqua"} fallback={
      <View class="relative overflow-hidden h-[14] rounded-[7] bg-gradient-to-b from-[#c4c4c4] to-[#f4f4f4]" style={{ width: p.width, borderColor: "#8c8c8c", borderWidth: 1, ...p.style }}>
        <View class="absolute left-0 top-0 h-[12] rounded-[6] bg-gradient-to-b from-[#9fd0fb] via-[#3d92ee] to-[#8fd6ff]" style={{ width: Math.max(12, value() * (p.width - 2)), opacity: value() ? 1 : 0 }} /><View class="absolute left-[5] right-[5] top-[1] h-[4] rounded-[2] bg-[#ffffff70]" />
      </View>
    }>
      <View class={id() === "luna" ? "relative h-[14] rounded-[3] bg-white" : "relative h-[16] bg-[#c0c0c0] bevel-[#808080,#ffffff]"} style={{ width: p.width, ...(id() === "luna" ? { borderColor: "#6d6d6d", borderWidth: 1 } : {}), ...p.style }}>
        <For each={Array.from({ length: blocks() })}>{(_, i) => <View class={id() === "luna" ? "absolute top-[2] w-[6] h-[8] bg-gradient-to-b from-[#b9f0b4] via-[#3fc63d] to-[#7ade76]" : "absolute top-[3] w-[8] h-[10] bg-[#000080]"} style={{ insetL: 3 + i() * step() }} />}</For>
      </View>
    </Show>
  );
}
