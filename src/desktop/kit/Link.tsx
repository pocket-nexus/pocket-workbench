import { createSignal } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import type { IconName } from "../icon-names.ts";
import { color, look } from "../themes/look.ts";
import { Icon } from "./Icon.tsx";
import { area } from "./input.ts";
import { Label } from "./Part.tsx";
import type { StyleObject } from "./style.ts";
import { widthOf } from "./text.ts";

/** Words to click on. The line under them shows while the pointer is there; on Windows 98 always. */
export function Link(p: { label: string; press: () => void; icon?: IconName; width?: number; style?: StyleObject }) {
  const [over, setOver] = createSignal(false), ink = () => (look().id === "classic" ? "#0000ff" : over() ? "#428eff" : color().accent), body = () => look().ui.face.body;
  const text = () => Math.min(p.width ?? 999, Math.ceil(widthOf(p.label, body().slot)));
  return (
    <View class="flex-row items-center gap-1" style={{ height: 20, ...p.style }} ref={area({ hover: setOver, click: () => p.press(), cursor: "pointer" })}>
      {p.icon ? <Icon name={p.icon} size={16} style={{ marginR: 2 }} /> : null}
      <View class="relative" style={{ hitPass: 1 }}>
        <Label color={ink()} width={p.width}>{p.label}</Label>
        <View class="absolute left-0 h-[1]" style={{ insetT: body().line - 1, width: text(), bgColor: ink(), opacity: over() || look().id === "classic" ? 1 : 0 }} />
      </View>
    </View>
  );
}
