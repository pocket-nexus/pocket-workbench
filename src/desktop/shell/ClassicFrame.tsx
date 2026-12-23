import { createSignal, Show } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { bitmap, type GlyphArt, type GlyphName } from "@pocketjs/framework/ui";
import { Glyph, Mark } from "../kit/Glyph.tsx";
import { Icon } from "../kit/Icon.tsx";
import { area } from "../kit/input.ts";
import { openMenu } from "../kit/menu.ts";
import { Label, Part } from "../kit/Part.tsx";
import { close, minimize, zoom } from "../windows.ts";
import { windowMenu, type FrameProps } from "./Window.tsx";

const RESTORE = bitmap(["..######", "..######", "..#....#", "######.#", "######.#", "#....###", "#....#..", "#....#..", "######.."]);

function CaptionButton(p: { x: number; glyph: GlyphName; art?: GlyphArt; dx: number; dy: number; disabled?: boolean; press: () => void }) {
  const [held, hold] = createSignal(false), sink = () => (held() ? 1 : 0);
  return (
    <Part part="caption.button" state={{ pressed: held(), disabled: p.disabled === true }} height={14} style={{ posType: 1, insetR: p.x, insetT: 2, width: 16 }} area={{ pressed: (on) => hold(on && !p.disabled), click: () => { if (!p.disabled) p.press(); }, cursor: "default" }}>
      <Show when={p.art} fallback={<Glyph name={p.glyph} state={{ disabled: p.disabled === true }} style={{ posType: 1, insetL: p.dx + sink(), insetT: p.dy + sink() }} />}>{(art) => <Mark art={art()} style={{ posType: 1, insetL: p.dx + sink(), insetT: p.dy + sink() }} />}</Show>
    </Part>
  );
}

export function ClassicFrame(p: FrameProps) {
  const width = () => p.win.rect().w - 8;
  return (
    <>
      <View class="absolute left-0 top-0 right-0 bottom-0 bg-[#c0c0c0] bevel-[#dfdfdf,#000000,#ffffff,#808080]" style={{ hitPass: 1 }} />
      <Part part="caption" state={{ active: p.active }} height={18} style={{ posType: 1, insetL: 4, insetT: 4, insetR: 4 }} area={{ ...p.caption, cursor: (x, y) => (typeof p.caption.cursor === "function" ? p.caption.cursor(x + 4, y + 4) : "default"), down: (e) => p.caption.down?.({ ...e, x: e.x + 4, y: e.y + 4 }) }}>
        <View class="absolute left-[2] top-[1] w-[16] h-[16]" ref={area({ down: (e) => { if (e.clicks === 2) close(p.win); else openMenu({ items: windowMenu(p.win), from: { x: e.sx - e.x - 2, y: e.sy - e.y - 1, w: 0, h: 18 } }); } })}><Icon name={p.win.app.icon} size={16} /></View>
        <Label role="strong" width={width() - 84} style={{ posType: 1, insetL: 21, insetT: 2 }}>{p.win.title()}</Label>
        <CaptionButton x={2} glyph="close" dx={4} dy={3} press={() => close(p.win)} />
        <CaptionButton x={20} glyph="zoom" art={p.win.zoomedFrom() ? RESTORE : undefined} dx={3} dy={2} disabled={p.win.app.fixed} press={() => zoom(p.win)} />
        <CaptionButton x={36} glyph="minimize" dx={4} dy={3} press={() => minimize(p.win)} />
      </Part>
    </>
  );
}
