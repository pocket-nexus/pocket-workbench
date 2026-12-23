// A window: the theme's frame around content that stays where it is in the tree, so a change of theme moves nothing inside.
import { createMemo, Match, Show, Switch } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { edgesAt, resized, type Edges, type Size } from "../lib/geometry.ts";
import { area, shifted, type Area, type CursorName, type Press } from "../kit/input.ts";
import { closeMenus, openContext } from "../kit/menu.ts";
import { MenuTitles } from "../kit/MenuBar.tsx";
import { Part } from "../kit/Part.tsx";
import { look, metric } from "../themes/look.ts";
import { active, close, depth, minimize, minimum, moveTo, raise, unzoom, workArea, zoom, type Win } from "../windows.ts";
import { AquaFrame, AquaGrow } from "./AquaFrame.tsx";
import { ClassicFrame } from "./ClassicFrame.tsx";
import { LunaFrame } from "./LunaFrame.tsx";

/** The part outside a window's edge that still resizes it. */
const OUTSIDE = 3;
const CURSORS: Record<Edges, CursorName> = { "": "default", n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize", ne: "nesw-resize", sw: "nesw-resize", nw: "nwse-resize", se: "nwse-resize" };

export interface FrameProps { win: Win; active: boolean; caption: Area }
/** The width and height left for the application. */
export function contentSize(win: Win): Size {
  const r = win.rect(), f = look().frame;
  return { w: r.w - f.l - f.r, h: r.h - f.t - f.b - menuBar(win) };
}
const menuBar = (win: Win) => (look().shell === "taskbar" && win.menus().length ? metric().menubar : 0);

export function Window(p: { win: Win }) {
  const win = p.win, rect = win.rect, isActive = createMemo(() => active() === win), size = createMemo(() => contentSize(win), undefined, { equals: (a, b) => a.w === b.w && a.h === b.h });
  const grip = () => (win.app.fixed || win.zoomedFrom() ? 0 : look().shell === "dock" ? OUTSIDE + 1 : OUTSIDE + 4);
  const edges = (press: { x: number; y: number }): Edges => (grip() ? edgesAt(press.x + OUTSIDE, press.y + OUTSIDE, { w: rect().w + 2 * OUTSIDE, h: rect().h + 2 * OUTSIDE }, grip()) : "");
  const resize = (side: Edges, from: Press) => { const start = rect(); return { move: (q: Press) => { win.moved = true; win.setRect(resized(start, side, q.sx - from.sx, q.sy - from.sy, minimum(win), workArea())); } }; };
  const drag = (from: Press) => { const start = rect(); return { move: (q: Press) => { if (win.zoomedFrom()) { if (look().shell === "taskbar") return; unzoom(win); } moveTo(win, start.x + q.sx - from.sx, start.y + q.sy - from.sy); } }; };
  const caption: Area = {
    cursor: (x, y) => CURSORS[edges({ x, y })],
    down: (e) => { const side = edges(e); if (side) return resize(side, e); if (e.clicks === 2) return void zoom(win); return drag(e); },
    menu: (e) => openContext(e.sx, e.sy, windowMenu(win)),
  };
  return (
    <View style={{ posType: 1, insetL: 0, insetT: 0, width: rect().w, height: rect().h, translateX: rect().x, translateY: rect().y, zIndex: depth(win.app.id), display: win.hidden() ? 1 : 0 }}
      debugName={win.app.title} ref={(n) => { shifted(n, () => [rect().x, rect().y]); area({ touch: () => raise(win), cursor: "default" })(n); }}>
      <View style={{ posType: 1, insetL: -OUTSIDE, insetT: -OUTSIDE, insetR: -OUTSIDE, insetB: -OUTSIDE, hitPass: grip() ? 0 : 1 }}
        ref={area({ cursor: (x, y) => CURSORS[edges({ x: x - OUTSIDE, y: y - OUTSIDE })], down: (e) => { const side = edges({ x: e.x - OUTSIDE, y: e.y - OUTSIDE }); if (side) return resize(side, e); } })} />
      <Switch>
        <Match when={look().id === "classic"}><ClassicFrame win={win} active={isActive()} caption={caption} /></Match>
        <Match when={look().id === "luna"}><LunaFrame win={win} active={isActive()} caption={caption} /></Match>
        <Match when={look().id === "aqua"}><AquaFrame win={win} active={isActive()} caption={caption} /></Match>
      </Switch>
      <Show when={menuBar(win)}>
        <Part part="menubar" height={metric().menubar} class="absolute flex-row items-center" style={{ insetL: look().frame.l, insetR: look().frame.r, insetT: look().frame.t }}>
          <MenuTitles id={win.app.id} titles={win.menus()} height={metric().menubar - 2} />
        </Part>
      </Show>
      <View class="absolute overflow-hidden" style={{ insetL: look().frame.l, insetT: look().frame.t + menuBar(win), width: size().w, height: size().h, bgColor: look().id === "aqua" ? "#00000000" : look().ground }} ref={area({})}>
        {win.app.view({ win })}
      </View>
      <Show when={look().shell === "dock" && !win.app.fixed}><AquaGrow down={(e) => { closeMenus(); unzoom(win); return resize("se", e); }} /></Show>
    </View>
  );
}

export const windowMenu = (win: Win) => [
  { label: "Restore", disabled: !win.zoomedFrom(), run: () => zoom(win) },
  { label: "Minimize", run: () => minimize(win) },
  { label: "Maximize", disabled: !!win.zoomedFrom() || !!win.app.fixed, run: () => zoom(win) },
  "-" as const,
  { label: "Close", bold: true, keys: "Mod+Alt+W", run: () => close(win) },
];
