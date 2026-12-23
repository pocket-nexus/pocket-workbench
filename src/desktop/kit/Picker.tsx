// A pop-up button: shows the choice, opens a menu of all of them.
import { createSignal, Show } from "solid-js";
import type { NodeMirror } from "@pocketjs/framework/native-tree";
import { View } from "@pocketjs/framework/solid/components";
import type { IconName } from "../icon-names.ts";
import { look, metric } from "../themes/look.ts";
import { Glyph } from "./Glyph.tsx";
import { Icon } from "./Icon.tsx";
import { originOf, sizeOf } from "./input.ts";
import { closeMenus, openMenu, opener, openers } from "./menu.ts";
import { Label, Part } from "./Part.tsx";
import type { StyleObject } from "./style.ts";

export interface Choice<T extends string> { id: T; label: string; icon?: IconName }
let made = 0;
export function Picker<T extends string>(p: { value: T; choices: readonly (Choice<T> | "-")[]; choose: (id: T) => void; width: number; tip?: string; style?: StyleObject }) {
  const name = `picker:${++made}`, now = () => p.choices.find((c): c is Choice<T> => c !== "-" && c.id === p.value), aqua = () => look().id === "aqua", h = () => metric().control, cap = () => (aqua() ? 20 : h() - 4), edge = () => (look().id === "luna" ? 1 : aqua() ? 1 : 2);
  const [over, setOver] = createSignal(false); let node: NodeMirror;
  const show = () => {
    if (opener() === name) return closeMenus();
    const [x, y] = originOf(node), s = sizeOf(node);
    openMenu({ items: p.choices.map((c) => (c === "-" ? c : { label: c.label, icon: c.icon, checked: aqua() && c.id === p.value, bold: !aqua() && c.id === p.value, run: () => p.choose(c.id) })), from: { x, y, w: s.w, h: s.h }, minWidth: s.w }, name);
  };
  return (
    <Part part="picker" state={{ pressed: opener() === name, hovered: over() }} height={h()} class="relative overflow-hidden" node={(n) => { node = n; openers.add(n); }} area={{ down: show, hover: setOver, tip: () => p.tip, cursor: "default" }} style={{ width: p.width, shrink: 0, ...p.style }}>
      <Show when={now()?.icon}>{(icon) => <Icon name={icon()} size={16} style={{ posType: 1, insetL: aqua() ? 9 : 4, insetT: Math.floor((h() - 16) / 2) }} />}</Show>
      <Label width={p.width - cap() - (now()?.icon ? 30 : 12)} style={{ posType: 1, insetL: (aqua() ? 10 : 5) + (now()?.icon ? 19 : 0), insetT: Math.floor((h() - look().ui.face.body.line) / 2) }}>{now()?.label ?? ""}</Label>
      <Part part="picker.button" state={{ pressed: opener() === name, hovered: over() }} height={h() - 2 * edge()} style={{ posType: 1, insetR: edge(), insetT: edge(), width: cap() - (look().id === "luna" ? 2 : 0), hitPass: 1 }}>
        <View class="absolute left-0 top-0 right-0 bottom-0 items-center justify-center"><Glyph name={aqua() ? "updown" : "down"} size={aqua() ? 10 : 8} /></View>
      </Part>
    </Part>
  );
}
