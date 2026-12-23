import { Image, View } from "@pocketjs/framework/solid/components";
import { lookAt } from "../bench.ts";
import { openContext, type MenuEntry, type MenuTitle } from "../kit/menu.ts";
import { MenuTitles } from "../kit/MenuBar.tsx";
import { InkOn, Label } from "../kit/Part.tsx";
import { area } from "../kit/input.ts";
import { picture, textureSide } from "../kit/pixels.ts";
import { Skin } from "../kit/Skin.tsx";
import { MENU_BAR, screenCorner } from "../themes/aqua-art.ts";
import { look } from "../themes/look.ts";
import { active, allApps, cascade, close, minimize, nextWindow, open, showDesktop, windows, zoom } from "../windows.ts";
import { createClock } from "./clock.ts";
import { Logo } from "./Logo.tsx";
import { boardItems } from "./StartMenu.tsx";

/** What the bar shows when no window has the keyboard: the desktop's own menus. */
const FINDER: MenuTitle[] = [{ label: "File", items: () => [{ label: "New Window", icon: "folder", run: () => open("explorer") }, { label: "Open Code", icon: "editor", run: () => open("code") }] }];

export function MacBar() {
  const clock = createClock(), name = () => active()?.app.title ?? "Finder";
  const pocket: MenuTitle = { label: " ", items: () => [{ label: "About This Bench", run: () => open("about") }, "-", { label: "Appearance...", icon: "appearance", run: () => open("appearance") }, { label: "Boards", icon: "devices", sub: boardItems }, { label: "Applications", icon: "folder", sub: () => allApps().map((a) => ({ label: a.title, icon: a.icon, run: () => open(a.id) })) }, "-", { label: "Show the Bench...", run: () => lookAt("bench") }] };
  const own = (): MenuTitle => ({ label: name(), items: () => { const w = active(); return w ? [{ label: `About ${name()}`, run: () => open("about") }, "-", { label: `Hide ${name()}`, keys: "Mod+H", run: () => minimize(w) }, { label: "Hide All", run: showDesktop }, "-", { label: `Quit ${name()}`, run: () => close(w) }] : [{ label: "About This Bench", run: () => open("about") }]; } });
  const windowMenu: MenuTitle = { label: "Window", items: () => { const w = active(), all: MenuEntry[] = windows().map((x) => ({ label: x.title(), checked: x === w, run: () => open(x.app.id) })); return [{ label: "Close", keys: "Mod+Alt+W", disabled: !w, run: () => w && close(w) }, { label: "Minimize", disabled: !w, run: () => w && minimize(w) }, { label: "Zoom", disabled: !w || !!w.app.fixed, run: () => w && zoom(w) }, "-", { label: "Next Window", run: nextWindow }, { label: "Cascade", run: cascade }, ...(all.length ? ["-" as const, ...all] : [])]; } };
  const titles = () => [own(), ...(active() ? active()!.menus() : FINDER), windowMenu];
  const corner = () => picture("aqua-screen-corner", 8, 8, screenCorner);
  return (
    <View class="absolute left-0 top-0 right-0 h-[22]" ref={area({ menu: (e) => openContext(e.sx, e.sy, [{ label: "Appearance...", run: () => open("appearance") }]) })}>
      <Skin art={MENU_BAR} w={1024} h={26} />
      <InkOn ink={look().ui.color}>
        <View class="absolute left-[8] top-0 h-[22] flex-row">
          <View class="relative h-[22] flex-row"><MenuTitles id="mac" titles={[pocket]} height={21} /><Logo kind="menu" style={{ posType: 1, insetL: 3, insetT: 1 }} /></View>
          <MenuTitles id="mac" titles={titles()} height={21} boldFirst />
        </View>
        <Label face={look().font.menu} style={{ posType: 1, insetR: 16, insetT: 2 }}>{`${clock().day} ${clock().time}`}</Label>
      </InkOn>
      <Image src={corner()} style={{ posType: 1, insetL: 0, insetT: 0, width: textureSide(8), height: textureSide(8), hitPass: 1 }} />
      <Image src={corner()} style={{ posType: 1, insetR: 0, insetT: 0, width: textureSide(8), height: textureSide(8), scaleX: -1, hitPass: 1 }} />
    </View>
  );
}
