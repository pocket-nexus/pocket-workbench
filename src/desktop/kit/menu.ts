// What a menu holds, and which menus are open. Drawing is in Menu.tsx.
import { createSignal } from "solid-js";
import type { IconName } from "../icon-names.ts";

export interface MenuItem {
  label: string;
  run?: () => void;
  icon?: IconName;
  /** shown at the right: "Ctrl+S" */
  keys?: string;
  checked?: boolean;
  disabled?: boolean;
  /** what a double click would do */
  bold?: boolean;
  sub?: () => MenuEntry[];
}
export type MenuEntry = MenuItem | "-";
export interface MenuTitle { label: string; items: () => MenuEntry[] }

export interface OpenMenu {
  items: MenuEntry[];
  /** opens below this rectangle, or above it when there is no room; a point is a rectangle without a size */
  from: { x: number; y: number; w: number; h: number };
  /** beside the item that opened it, not below */
  beside?: boolean;
  /** large icons and the banner of a Start menu */
  start?: boolean;
  minWidth?: number;
}
const [menus, setMenus] = createSignal<readonly OpenMenu[]>([]);
/** The open menu and its submenus. */
export { menus };
/** Who opened it: a menu bar's title stays lit, the Start button stays pressed. */
const [opener, setOpener] = createSignal<string | null>(null);
export { opener };
let closed: (() => void) | undefined;

export function openMenu(menu: OpenMenu, by: string | null = null, onClose?: () => void) { closed?.(); closed = onClose; setOpener(by); setMenus([menu]); }
export const openSub = (level: number, menu: OpenMenu | null) => setMenus((all) => (menu ? [...all.slice(0, level + 1), menu] : all.length > level + 1 ? all.slice(0, level + 1) : all));
export function closeMenus() { if (!menus().length) return; const after = closed; closed = undefined; setOpener(null); setMenus([]); after?.(); }
export const openContext = (x: number, y: number, items: MenuEntry[]) => openMenu({ items, from: { x, y, w: 0, h: 0 } }, "context");

/** Nodes that keep working while a menu is open: the other titles of a menu bar, the Start button. */
export const openers = new Set<unknown>();
