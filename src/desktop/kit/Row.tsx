import { createSignal, Show, type JSX } from "solid-js";
import type { IconName } from "../icon-names.ts";
import { look, paint } from "../themes/look.ts";
import { Icon } from "./Icon.tsx";
import type { Press } from "./input.ts";
import { Label, Part } from "./Part.tsx";

export const ROW = 20;
/** A line of a list: a picture, a name, and what the caller puts at the right. */
export function Row(p: { y: number; width: number; height?: number; indent?: number; label: string; icon?: IconName; on: boolean; press: (e: Press) => void; open?: () => void; menu?: (e: Press) => void; bold?: boolean; tip?: string; /** room at the right for `children` */ keep?: number; children?: JSX.Element }) {
  const [over, setOver] = createSignal(false), h = () => p.height ?? ROW, x = () => 5 + (p.indent ?? 0);
  return (
    <Part part="row" paint={paint("row", { selected: p.on, hovered: over() && look().id !== "classic" })} height={h()} class="absolute left-0 overflow-hidden" style={{ insetT: p.y, width: p.width }}
      area={{ hover: setOver, down: (e) => { if (e.clicks === 2 && p.open) p.open(); else p.press(e); }, menu: p.menu, tip: () => p.tip, cursor: "default" }}>
      <Show when={p.icon}>{(icon) => <Icon name={icon()} size={16} style={{ posType: 1, insetL: x(), insetT: Math.floor((h() - 16) / 2) }} />}</Show>
      <Label role={p.bold ? "strong" : "body"} width={p.width - x() - (p.icon ? 20 : 0) - (p.keep ?? 4)} style={{ posType: 1, insetL: x() + (p.icon ? 20 : 0), insetT: Math.floor((h() - look().ui.face.body.line) / 2) }}>{p.label}</Label>
      {p.children}
    </Part>
  );
}
