import { createEffect, For, onCleanup, Show, untrack } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { board, debugBoard, openBoard, simOf } from "./actions.ts";
import { APPS } from "./apps/index.tsx";
import { simulatorOf } from "./apps/Simulator.tsx";
import { fullScreen, hello, kept, onShow, onTheme, poll } from "./bench.ts";
import { area, listenWheel, pump } from "./kit/input.ts";
import { chord, focusOn, listenKeys, onShortcut } from "./kit/keys.ts";
import { Menus } from "./kit/Menu.tsx";
import { openContext, type MenuEntry } from "./kit/menu.ts";
import { Pointer } from "./kit/Pointer.tsx";
import { Tooltip } from "./kit/Tooltip.tsx";
import { chooseTheme, restore } from "./settings.ts";
import { Dock } from "./shell/Dock.tsx";
import { arrangeIcons, DesktopIcons } from "./shell/Icons.tsx";
import { MacBar } from "./shell/MacBar.tsx";
import { StartMenu } from "./shell/StartMenu.tsx";
import { Taskbar } from "./shell/Taskbar.tsx";
import { Wallpaper } from "./shell/Wallpaper.tsx";
import { Window } from "./shell/Window.tsx";
import { look } from "./themes/look.ts";
import { active, cascade, close, desktopTakesKeys, followFocus, minimize, nextWindow, open, registerApps, showDesktop, windows, zoom, type Win } from "./windows.ts";

registerApps(APPS, { make: simulatorOf, current: () => simOf(board()) });
const desktopMenu = (): MenuEntry[] => [
  { label: "Arrange Icons", run: arrangeIcons }, { label: "Cascade Windows", run: cascade }, { label: "Show the Desktop", run: showDesktop }, "-",
  { label: "Open Code", icon: "editor", run: () => open("code") }, { label: "Open DevTools", icon: "devtools", run: () => open("devtools") }, "-",
  { label: "Appearance...", icon: "appearance", run: () => open("appearance") }, { label: "Full Screen", run: fullScreen },
];

/** Combinations the browser leaves alone. With Alt a Mac types other characters: its W is "∑". */
const closeActive = (w?: Win) => { if (w) close(w); };
const WINDOW_KEYS: Readonly<Record<string, (w?: Win) => void>> = {
  F1: () => open("about"), F6: nextWindow,
  "Mod+Alt+w": closeActive, "Mod+Alt+∑": closeActive, "Mod+Alt+ArrowDown": (w) => { if (w) minimize(w); }, "Mod+Alt+Enter": (w) => { if (w) zoom(w); },
};

export default function Desktop() {
  onFrame(() => { poll(); pump(); });
  onCleanup(listenWheel()); followFocus();
  onCleanup(listenKeys((e) => { const run = WINDOW_KEYS[chord(e)]; run?.(active()); return !!run; }));
  onCleanup(onShortcut((e) => active()?.keys?.(e) ?? false));
  // The page may ask for a board before the last visit's settings are here.
  onCleanup(onShow(({ id, app }) => (app === "code" ? openBoard(id) : debugBoard(id))));
  onCleanup(onTheme(chooseTheme)); let restored = false;
  createEffect(() => { const k = kept(); if (!k || restored) return; restored = true; untrack(() => { restore(k); if (!windows().length) openBoard(board()); }); });
  hello();
  return (
    <View class="relative w-full h-full overflow-hidden bg-black">
      <View class="absolute left-0 top-0 right-0 bottom-0" ref={area({ down: () => { desktopTakesKeys(); focusOn(null); }, menu: (e) => { desktopTakesKeys(); openContext(e.sx, e.sy, desktopMenu()); } })}><Wallpaper /></View>
      <DesktopIcons />
      <View class="absolute left-0 top-0 right-0 bottom-0" style={{ hitPass: 1 }}><For each={windows()}>{(w) => <Window win={w} />}</For></View>
      <Show when={look().shell === "dock"} fallback={<Taskbar />}><Dock /><MacBar /></Show>
      <StartMenu />
      <View class="absolute left-0 top-0 right-0 bottom-0" style={{ hitPass: 1 }}><Menus /></View>
      <Tooltip />
      <Pointer />
    </View>
  );
}
