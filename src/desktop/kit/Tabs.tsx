// Tabs over a sheet. The tab that is open is higher and joins the sheet below it.
import { createSignal, For, Show } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import type { IconName } from "../icon-names.ts";
import { look } from "../themes/look.ts";
import { Glyph } from "./Glyph.tsx";
import { Icon } from "./Icon.tsx";
import { area } from "./input.ts";
import { Label, Part } from "./Part.tsx";
import { widthOf } from "./text.ts";

export interface Tab { id: string; label: string; icon?: IconName }
export function Tabs(p: { tabs: readonly Tab[]; value: string; choose: (id: string) => void; close?: (id: string) => void; width: number; style?: object }) {
  const l = () => look().tabs, face = () => look().ui.face.body, strong = () => look().ui.face.strong;
  const widthFor = (t: Tab) => Math.ceil(widthOf(t.label, (look().id === "classic" ? strong() : face()).slot)) + 18 + (t.icon ? 19 : 0) + (p.close ? 16 : 0);
  const most = () => Math.floor((p.width - 6) / Math.max(1, p.tabs.length));
  return (
    <Part part="canvas" paint={l().strip} height={l().height} class="overflow-hidden" style={{ width: p.width, ...p.style }}>
      <View class="absolute left-0 right-0 h-[1]" style={{ insetT: l().height - 1, bgColor: l().line, hitPass: 1 }} />
      <For each={p.tabs}>{(t, i) => {
        const [over, setOver] = createSignal(false), [held, hold] = createSignal(false), [cross, setCross] = createSignal(false), on = () => p.value === t.id;
        const w = () => Math.min(most(), widthFor(t)), x = () => 3 + p.tabs.slice(0, i()).reduce((sum, o) => sum + Math.min(most(), widthFor(o)) - 1, 0), up = () => (on() ? 1 : 3);
        return (
          <Part part="segment" paint={look().tab({ hovered: over(), pressed: held(), on: on(), disabled: false })} height={l().height + 6} class="absolute" area={{ down: () => p.choose(t.id), hover: setOver, pressed: hold, cursor: "default" }}
            style={{ insetL: x() - (on() ? 1 : 0), insetT: up(), width: w() + (on() ? 2 : 0), zIndex: on() ? 1 : 0 }}>
            <Show when={t.icon}>{(icon) => <Icon name={icon()} size={16} style={{ posType: 1, insetL: 7, insetT: 2 }} />}</Show>
            <Label width={w() - 16 - (t.icon ? 19 : 0) - (p.close ? 16 : 0)} style={{ posType: 1, insetL: 9 + (t.icon ? 17 : 0), insetT: 3 }}>{t.label}</Label>
            <Show when={p.close && (on() || over())}>
              <View class="absolute right-[4] top-[3] w-[14] h-[14] items-center justify-center" style={{ radius: look().id === "aqua" ? 7 : look().id === "luna" ? 2 : 0, bgColor: cross() ? (look().id === "aqua" ? "#8a8a8a" : "#00000018") : "#00000000" }} ref={area({ click: () => p.close!(t.id), hover: setCross })}>
                <Glyph name="close" size={7} color={cross() && look().id === "aqua" ? "#ffffff" : "#404040"} />
              </View>
            </Show>
          </Part>
        );
      }}</For>
    </Part>
  );
}
