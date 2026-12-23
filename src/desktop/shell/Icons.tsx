// The icons on the desktop: one click selects, two open, a drag moves; arrows and Enter do the same from the keyboard.
import { createEffect, createSignal, For, Show } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import type { IconName } from "../icon-names.ts";
import { Icon } from "../kit/Icon.tsx";
import { area } from "../kit/input.ts";
import { onShortcut } from "../kit/keys.ts";
import { openContext } from "../kit/menu.ts";
import { Label } from "../kit/Part.tsx";
import { widthOf, wrap } from "../kit/text.ts";
import { onCleanup } from "solid-js";
import { look } from "../themes/look.ts";
import { active, desktopTakesKeys, open, type AppId } from "../windows.ts";

interface Shortcut { id: AppId; title: string; mac: string; icon: IconName }
const ICONS: Shortcut[] = [
  { id: "devices", title: "My Boards", mac: "Boards", icon: "computer" }, { id: "explorer", title: "My Projects", mac: "Projects", icon: "folder" }, { id: "code", title: "Code", mac: "Code", icon: "editor" },
  { id: "devtools", title: "DevTools", mac: "DevTools", icon: "devtools" }, { id: "console", title: "Console", mac: "Console", icon: "console" }, { id: "screen", title: "Simulator", mac: "Simulator", icon: "screen" }, { id: "usb", title: "USB Board", mac: "USB Board", icon: "usb" }, { id: "about", title: "Welcome", mac: "Welcome", icon: "help" },
];
export const CELL = { w: 76, h: 72 };
const [places, setPlaces] = createSignal<Readonly<Partial<Record<AppId, { x: number; y: number }>>>>({});
export const arrangeIcons = () => setPlaces({});
const home = (i: number) => (look().shell === "dock" ? { x: 1024 - CELL.w - 10, y: 34 + i * CELL.h } : { x: 4, y: 8 + i * CELL.h });

export function DesktopIcons() {
  const [chosen, choose] = createSignal<AppId | null>(null);
  const where = (s: Shortcut, i: number) => places()[s.id] ?? home(i);
  createEffect(() => { if (active()) choose(null); });
  onCleanup(onShortcut((e) => {
    if (active() || e.kind !== "key" || !e.pressed) return false;
    const i = ICONS.findIndex((s) => s.id === chosen());
    if (e.key === "ArrowDown" || e.key === "ArrowRight") choose(ICONS[Math.min(ICONS.length - 1, i + 1)]!.id); else if (e.key === "ArrowUp" || e.key === "ArrowLeft") choose(ICONS[Math.max(0, i - 1)]!.id);
    else if (e.key === "Enter" && i >= 0) open(ICONS[i]!.id); else return false;
    return true;
  }));
  return <For each={ICONS}>{(s, i) => {
    const at = () => where(s, i()), on = () => chosen() === s.id, face = () => look().font.icon, lines = () => wrap(look().shell === "dock" ? s.mac : s.title, face().slot, CELL.w - 6), id = () => look().id;
    return (
      <View style={{ posType: 1, insetL: at().x, insetT: at().y, width: CELL.w, height: CELL.h - 6 }} ref={area({
        down: (e) => { desktopTakesKeys(); choose(s.id); if (e.clicks === 2) { open(s.id); return; } const from = at(); return { move: (q) => { const x = from.x + q.sx - e.sx, y = from.y + q.sy - e.sy; if (places()[s.id] || Math.hypot(q.sx - e.sx, q.sy - e.sy) > 4) setPlaces((p) => ({ ...p, [s.id]: { x: Math.round(Math.min(1024 - CELL.w, Math.max(0, x))), y: Math.round(Math.min(640 - CELL.h, Math.max(look().top, y))) } })); } }; },
        menu: (e) => { desktopTakesKeys(); choose(s.id); openContext(e.sx, e.sy, [{ label: "Open", bold: true, run: () => open(s.id) }, "-", { label: "Arrange Icons", run: arrangeIcons }]); } })}>
        <Show when={on() && id() === "aqua"}><View style={{ posType: 1, insetL: CELL.w / 2 - 26, insetT: -2, width: 52, height: 48, radius: 5, bgColor: "#00000030", hitPass: 1 }} /></Show>
        <Icon name={s.icon} size={id() === "aqua" ? 48 : 32} style={{ posType: 1, insetL: CELL.w / 2 - (id() === "aqua" ? 24 : 16), insetT: id() === "aqua" ? -2 : 4 }} />
        <For each={lines()}>{(text, n) => {
          const w = () => Math.ceil(widthOf(text, face().slot)), left = () => Math.round((CELL.w - w()) / 2), top = () => (id() === "aqua" ? 47 : 40) + n() * face().line;
          return (
            <>
              <Show when={on()}><View style={{ posType: 1, hitPass: 1, insetL: left() - (id() === "aqua" ? 6 : 3), insetT: top() - 1, width: w() + (id() === "aqua" ? 12 : 5), height: face().line + 1, radius: id() === "aqua" ? 8 : 0, bgColor: id() === "classic" ? "#000080" : id() === "luna" ? "#0b61ff" : "#2a62c8", borderWidth: id() === "classic" ? 1 : 0, borderColor: "#c8c890" }} /></Show>
              <Label face={face()} color="#ffffff" shadow={id() === "classic" ? undefined : "#000000a0"} style={{ posType: 1, insetL: left(), insetT: top() }}>{text}</Label>
            </>
          );
        }}</For>
      </View>
    );
  }}</For>;
}
