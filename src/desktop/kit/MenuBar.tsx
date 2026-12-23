// The titles of a window's menus, in the window (Windows) or at the top of the screen (Mac).
import { For, onCleanup } from "solid-js";
import type { NodeMirror } from "@pocketjs/framework/native-tree";
import { look } from "../themes/look.ts";
import { originOf, sizeOf } from "./input.ts";
import { closeMenus, openMenu, opener, openers, type MenuTitle } from "./menu.ts";
import { Label, Part } from "./Part.tsx";

/** `id` tells the bars of two windows apart. */
export function MenuTitles(p: { id: string; titles: MenuTitle[]; height: number; /** the first title is the application's own name */ boldFirst?: boolean }) {
  return <For each={p.titles}>{(title, i) => {
    let node: NodeMirror | undefined; const name = () => `${p.id}:${title.label}`, lit = () => opener() === name();
    const show = () => { const [x, y] = originOf(node!), s = sizeOf(node!); openMenu({ items: title.items(), from: { x, y, w: s.w, h: s.h } }, name()); };
    onCleanup(() => openers.delete(node));
    return (
      <Part part="menubar.item" state={{ selected: lit() }} height={p.height} class="flex-row items-center" style={{ paddingL: look().shell === "dock" ? 10 : 7, paddingR: look().shell === "dock" ? 10 : 7, shrink: 0 }}
        node={(n) => { node = n; openers.add(n); }}
        area={{ down: () => { if (lit()) closeMenus(); else show(); }, hover: (on) => { if (on && opener()?.startsWith(`${p.id}:`) && !lit()) show(); } }}>
        <Label face={p.boldFirst && i() === 0 ? { ...look().font.menu, slot: look().ui.face.title.slot } : look().font.menu}>{title.label}</Label>
      </Part>
    );
  }}</For>;
}
