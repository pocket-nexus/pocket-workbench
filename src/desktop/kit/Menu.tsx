// Draws the open menus and gives them the mouse and the keyboard.
import { createEffect, createSignal, For, Index, onCleanup, Show } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import { getOps, hostViewport } from "@pocketjs/framework/host";
import type { NodeMirror } from "@pocketjs/framework/native-tree";
import { MENU, MENU_REACH } from "../themes/aqua-art.ts";
import { look } from "../themes/look.ts";
import { Glyph } from "./Glyph.tsx";
import { Icon } from "./Icon.tsx";
import { area, setModal } from "./input.ts";
import { grabKeys } from "./keys.ts";
import { closeMenus, menus, openers, openSub, type MenuItem, type OpenMenu } from "./menu.ts";
import { InkOn, Label, Part } from "./Part.tsx";
import { picture, polygon, rgb, textureSide } from "./pixels.ts";
import { Skin } from "./Skin.tsx";
import { widthOf } from "./text.ts";

const START_ROW = 36, BANNER = 24, KEY_GAP = 26, ARROW = 18;
interface Row { item: MenuItem | null; y: number; h: number }
interface Box { x: number; y: number; w: number; h: number; rows: Row[]; left: number }

/** "Mod+S" as each system writes it. */
export const keyText = (keys: string) => (look().shell === "dock" ? keys.replace("Mod+Alt+", "⌃⌥").replace("Mod+Shift+", "⇧⌘").replace("Mod+", "⌘").replace("Shift+", "⇧").replace("Alt+", "⌥").replace("Enter", "↩") : keys.replace("Mod+", "Ctrl+"));

function layout(menu: OpenMenu): Box {
  const l = look(), slot = l.font.menu.slot, aqua = l.shell === "dock", padY = aqua ? 4 : 3, padX = aqua ? 0 : 3, left = menu.start ? BANNER : 0, gutter = menu.start ? 44 : l.menu.gutter, gap = l.id === "classic" ? 9 : aqua ? 11 : 7;
  let y = padY, label = 0, keys = 0, arrow = 0; const rows: Row[] = [];
  for (const item of menu.items) {
    const h = item === "-" ? gap : menu.start ? START_ROW : l.menu.row; rows.push({ item: item === "-" ? null : item, y, h }); y += h;
    if (item === "-") continue;
    label = Math.max(label, widthOf(item.label, item.bold ? l.ui.face.strong.slot : slot)); if (item.keys) keys = Math.max(keys, KEY_GAP + widthOf(keyText(item.keys), slot)); if (item.sub) arrow = ARROW;
  }
  const w = Math.ceil(Math.max(menu.minWidth ?? 0, padX * 2 + left + gutter + label + Math.max(keys, arrow) + 18)), h = y + padY, screen = hostViewport(getOps()) ?? { w: 1024, h: 640 }, f = menu.from;
  const low = screen.h - look().bottom, x = menu.beside ? (f.x + f.w + w > screen.w ? f.x - w : f.x + f.w) : Math.min(f.x, screen.w - w - 2);
  const below = menu.beside ? f.y : f.y + f.h, top = below + h > (f.h && f.y > low - 40 ? low - 60 : low) ? (menu.beside || !f.h ? Math.max(look().top, Math.min(below, low - h)) : f.y - h) : below;
  return { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(top)), w, h, rows, left };
}
const usable = (r: Row | undefined) => !!r?.item && !r.item.disabled;
/** The black triangle of an item with a submenu. */
const arrowPicture = (ink: string) => picture(`menu-arrow:${ink}`, 5, 9, (x, y) => { const c = rgb(ink); return [c[0], c[1], c[2], polygon(x, y, [0.5, 0.5, 4.5, 4.5, 0.5, 8.5])]; });

function Level(p: { menu: OpenMenu; level: number; node: (n: NodeMirror) => void }) {
  const box = layout(p.menu), [hot, setHot] = createSignal(-1), aqua = () => look().shell === "dock";
  const show = (i: number) => {
    setHot(i); const row = box.rows[i], sub = usable(row) ? row!.item!.sub : undefined;
    openSub(p.level, sub ? { items: sub(), from: { x: box.x + 3, y: box.y + row!.y - 3, w: box.w - 6, h: 0 }, beside: true } : null);
  };
  const choose = (i: number) => { const row = box.rows[i]; if (!usable(row)) return; if (row!.item!.sub) { show(i); return; } const run = row!.item!.run; closeMenus(); run?.(); };
  const step = (by: number) => { for (let i = hot() < 0 && by < 0 ? 0 : hot(), n = 0; n < box.rows.length; n++) { i = (i + by + box.rows.length) % box.rows.length; if (usable(box.rows[i])) { setHot(i); return; } } };
  onCleanup(grabKeys((e) => {
    if (e.kind === "commit") { const c = e.text.toLowerCase(), i = box.rows.findIndex((r, n) => n > hot() && usable(r) && r.item!.label.toLowerCase().startsWith(c)); if (i >= 0) setHot(i); return; }
    if (e.kind !== "key" || !e.pressed) return;
    if (e.key === "ArrowDown") step(1); else if (e.key === "ArrowUp") step(-1);
    else if (e.key === "ArrowRight") { if (hot() >= 0 && box.rows[hot()]!.item?.sub) show(hot()); }
    else if (e.key === "ArrowLeft") { if (p.level) openSub(p.level - 1, null); }
    else if (e.key === "Escape") { if (p.level) openSub(p.level - 1, null); else closeMenus(); }
    else if (e.key === "Enter" && hot() >= 0) choose(hot());
  }));
  const Rows = () => (
    <For each={box.rows}>{(row, i) => (
      <Show when={row.item} fallback={
        <View style={{ posType: 1, insetL: box.left + (aqua() ? 1 : 4), insetR: aqua() ? 1 : 4, insetT: row.y + Math.floor(row.h / 2) - 1, height: look().id === "classic" ? 2 : 1, bgColor: look().id === "classic" ? "#808080" : aqua() ? "#d2d2d2" : "#aca899" }}>
          <Show when={look().id === "classic"}><View class="absolute left-0 right-0 top-[1] h-[1] bg-white" /></Show>
        </View>}>{(item) => {
        const lit = () => hot() === i() && !item().disabled, big = () => p.menu.start === true, gutter = () => (big() ? 44 : look().menu.gutter);
        return (
          <Part part="menu.item" state={{ selected: lit(), disabled: item().disabled === true }} height={row.h} class="absolute flex-row items-center"
            style={{ insetL: box.left + (aqua() ? 0 : 3), insetR: aqua() ? 0 : 3, insetT: row.y }}
            area={{ hover: (on) => { if (on) show(i()); else if (!box.rows[i()]!.item?.sub) setHot(-1); }, click: () => choose(i()), drop: () => choose(i()) }}>
            <View style={{ width: gutter(), height: row.h, shrink: 0, flexDir: 0, align: 1, justify: 1, hitPass: 1 }}>
              <Show when={item().checked} fallback={<Show when={item().icon}>{(name) => <Icon name={name()} size={big() ? 32 : 16} faint={item().disabled} />}</Show>}><Glyph name="check" size={9} /></Show>
            </View>
            <Label face={item().bold ? look().ui.face.strong : look().font.menu} style={{ grow: 1 }}>{item().label}</Label>
            <Show when={item().keys}>{(keys) => <Label face={look().font.menu} style={{ marginR: 12 }}>{keyText(keys())}</Label>}</Show>
            <Show when={item().sub}><Image src={arrowPicture(lit() ? "#ffffff" : "#000000")} style={{ width: textureSide(5), height: textureSide(9), marginR: 4, translateY: 3.5, hitPass: 1 }} /></Show>
          </Part>
        );
      }}</Show>
    )}</For>
  );
  return (
    <View style={{ posType: 1, insetL: box.x, insetT: box.y, width: box.w, height: box.h, zIndex: p.level }} ref={(n) => { p.node(n); area({ cursor: "default" })(n); }}>
      <Show when={aqua()} fallback={
        <Part part="menu" class="absolute left-0 top-0" style={{ width: box.w, height: box.h, shadow: look().id === "luna" ? 2 : 0 }}><Rows /></Part>}>
        <Skin art={MENU} w={box.w} h={box.h} grow={MENU_REACH} />
        <InkOn ink={look().ui.color}><Rows /></InkOn>
      </Show>
      <Show when={p.menu.start}>
        <View class="absolute left-[3] top-[3] w-[21] bottom-[3] bg-gradient-to-t from-[#000080] to-[#1084d0] overflow-hidden">
          <View class="absolute left-0 bottom-0 w-[21] h-[21]">
            <Label face={{ slot: 9, size: 16, line: 20, bold: true }} color="#ffffff" style={{ posType: 1, insetL: 4, insetT: 0, rotate: -90, originX: -0.5, originY: 0, translateX: 6 }}>Pocket Workbench</Label>
          </View>
        </View>
      </Show>
    </View>
  );
}

export function Menus() {
  const nodes = new Set<unknown>();
  createEffect(() => {
    if (!menus().length) return setModal(null);
    setModal({ allows: (path) => path.some((n) => nodes.has(n) || openers.has(n)), outside: closeMenus });
  });
  return <Index each={menus()}>{(menu, i) => <Show when={menu()} keyed>{(m) => { let mine: NodeMirror | undefined; onCleanup(() => nodes.delete(mine)); return <Level menu={m} level={i} node={(n) => { mine = n; nodes.add(n); }} />; }}</Show>}</Index>;
}
