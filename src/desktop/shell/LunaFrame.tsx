import { createSignal } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import { Icon } from "../kit/Icon.tsx";
import { area } from "../kit/input.ts";
import { openMenu } from "../kit/menu.ts";
import { Label } from "../kit/Part.tsx";
import { picture, textureSide } from "../kit/pixels.ts";
import { Skin } from "../kit/Skin.tsx";
import { look } from "../themes/look.ts";
import { BUTTON, CAPTION_H, captionButton, windowSkin, type CaptionButton } from "../themes/luna-art.ts";
import { close, minimize, zoom } from "../windows.ts";
import { windowMenu, type FrameProps } from "./Window.tsx";

function Button(p: { x: number; kind: CaptionButton; active: boolean; press: () => void }) {
  const [over, setOver] = createSignal(false), [held, hold] = createSignal(false);
  const src = () => { const a = captionButton(p.kind, held() ? "pressed" : over() ? "hover" : p.active ? "rest" : "off"); return picture(a.key, BUTTON, BUTTON, a.shader); };
  return (
    <View style={{ posType: 1, insetR: p.x, insetT: 5, width: BUTTON, height: BUTTON }} ref={area({ hover: setOver, pressed: hold, click: p.press, cursor: "default" })}>
      <Image src={src()} style={{ posType: 1, hitPass: 1, insetL: 0, insetT: 0, width: textureSide(BUTTON), height: textureSide(BUTTON) }} />
    </View>
  );
}

export function LunaFrame(p: FrameProps) {
  const r = p.win.rect;
  return (
    <>
      <Skin art={windowSkin(p.active)} w={r().w} h={r().h} />
      <View style={{ posType: 1, insetL: 0, insetT: 0, insetR: 0, height: CAPTION_H }} ref={area(p.caption)}>
        <View class="absolute left-[6] top-[7] w-[16] h-[16]" ref={area({ down: (e) => { if (e.clicks === 2) close(p.win); else openMenu({ items: windowMenu(p.win), from: { x: e.sx - e.x, y: e.sy - e.y, w: 0, h: 20 } }); } })}><Icon name={p.win.app.icon} size={16} /></View>
        <Label face={look().font.caption} color={p.active ? "#ffffff" : "#d8e4f8"} shadow={p.active ? "#0a1883" : "#7488c8"} width={r().w - 118} style={{ posType: 1, insetL: 26, insetT: 6 }}>{p.win.title()}</Label>
        <Button x={6} kind="close" active={p.active} press={() => close(p.win)} />
        {p.win.app.fixed ? null : <Button x={29} kind={p.win.zoomedFrom() ? "restore" : "maximize"} active={p.active} press={() => zoom(p.win)} />}
        <Button x={p.win.app.fixed ? 29 : 52} kind="minimize" active={p.active} press={() => minimize(p.win)} />
      </View>
    </>
  );
}
