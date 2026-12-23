// The theme and its wallpaper, remembered by the page.
import { createSignal } from "solid-js";
import type { ThemeId } from "../contract.ts";
import { keep } from "./bench.ts";
import { closeMenus } from "./kit/menu.ts";
import { applyLook, lookOf, LOOKS } from "./themes/index.ts";
import { look } from "./themes/look.ts";
import { WALLPAPERS, type Wallpaper } from "./wallpapers.ts";
import { refit } from "./windows.ts";

const [chosen, setChosen] = createSignal<Readonly<Partial<Record<ThemeId, string>>>>({});
/** Each theme has its own wallpapers, and remembers which one it shows. */
export const wallpaper = (theme: ThemeId = look().id): Wallpaper => WALLPAPERS[theme].find((w) => w.id === chosen()[theme]) ?? WALLPAPERS[theme][0]!;
export function chooseWallpaper(id: string) { const theme = look().id; setChosen((all) => ({ ...all, [theme]: id })); keep(`wallpaper:${theme}`, id); }

function show(id: ThemeId) { if (id !== look().id) { closeMenus(); refit(applyLook(id).frame); } }
export function chooseTheme(id: ThemeId) { show(id); keep("theme", id); }
/** What the last visit left. */
export function restore(kept: Readonly<Record<string, string>>) {
  setChosen(Object.fromEntries(LOOKS.map((l) => [l.id, kept[`wallpaper:${l.id}`]])));
  const id = lookOf(kept.theme)?.id; if (id) show(id);
}
