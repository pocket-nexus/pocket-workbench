import { createSignal, Index } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import { Icon } from "../kit/Icon.tsx";
import { area, type Drag, type Press } from "../kit/input.ts";
import { Label } from "../kit/Part.tsx";
import { picture, textureSide } from "../kit/pixels.ts";
import { Skin } from "../kit/Skin.tsx";
import { widthOf } from "../kit/text.ts";
import { growBox, LIGHT, light, REACH, TITLE_H, windowSkin, type Light } from "../themes/aqua-art.ts";
import { look } from "../themes/look.ts";
import { close, minimize, zoom } from "../windows.ts";
import type { FrameProps } from "./Window.tsx";

const PITCH = 4;
/** The striped ground of a window: two light lines, two darker ones. Plain rectangles: one stretched picture added about 3 ms to every frame of a drag. */
const Stripes = (p: { w: number; h: number }) => (
  <View class="absolute left-0 top-0 overflow-hidden bg-[#f2f2f2]" style={{ width: p.w, height: p.h, hitPass: 1 }}>
    <Index each={Array.from({ length: Math.ceil(p.h / PITCH) })}>{(_, i) => <View class="absolute left-0 right-0 h-[2] bg-[#e9e9e9]" style={{ insetT: i * PITCH + 2, hitPass: 1 }} />}</Index>
  </View>
);

export function AquaFrame(p: FrameProps) {
  const r = p.win.rect, [over, setOver] = createSignal(false), face = () => look().font.caption;
  const title = () => p.win.title(), text = () => Math.min(widthOf(title(), face().slot), r().w - 170), left = () => Math.round((r().w - text() - 21) / 2);
  const Lamp = (q: { x: number; kind: Light; off?: boolean; press: () => void }) => {
    const [held, hold] = createSignal(false);
    const src = () => { const a = light(q.off || !(p.active || over()) ? "gray" : q.kind, over() && !q.off ? q.kind : null, held()); return picture(a.key, LIGHT, LIGHT, a.shader); };
    return (
      <View style={{ posType: 1, insetL: q.x, insetT: 4, width: LIGHT, height: LIGHT }} ref={area({ pressed: hold, click: () => { if (!q.off) q.press(); }, cursor: "default" })}>
        <Image src={src()} style={{ posType: 1, hitPass: 1, insetL: 0, insetT: 0, width: textureSide(LIGHT), height: textureSide(LIGHT) }} />
      </View>
    );
  };
  return (
    <>
      <Skin art={windowSkin(p.active)} w={r().w} h={r().h} grow={REACH[p.active ? "on" : "off"]} />
      <View class="absolute left-0" style={{ insetT: TITLE_H, width: r().w, height: r().h - TITLE_H, hitPass: 1 }}><Stripes w={r().w} h={r().h - TITLE_H} /></View>
      <View class="absolute left-0 top-0 right-0 h-[22]" ref={area(p.caption)}>
        <Icon name={p.win.app.icon} size={16} faint={!p.active} style={{ posType: 1, insetL: left(), insetT: 3 }} />
        <Label face={face()} color={p.active ? "#000000" : "#808080"} width={r().w - 169} style={{ posType: 1, insetL: left() + 21, insetT: 3 }}>{title()}</Label>
        <View class="absolute left-[4] top-0 w-[70] h-[22]" ref={area({ hover: setOver })}>
          <Lamp x={4} kind="close" press={() => close(p.win)} />
          <Lamp x={25} kind="minimize" press={() => minimize(p.win)} />
          <Lamp x={46} kind="zoom" off={p.win.app.fixed} press={() => zoom(p.win)} />
        </View>
      </View>
    </>
  );
}

export const AquaGrow = (p: { down: (e: Press) => Drag }) => (
  <View class="absolute right-0 bottom-0 w-[15] h-[15]" ref={area({ down: p.down, cursor: "nwse-resize" })}>
    <Image src={picture("aqua-grow", 15, 15, growBox)} style={{ posType: 1, hitPass: 1, insetL: 0, insetT: 0, width: textureSide(15), height: textureSide(15) }} />
  </View>
);
