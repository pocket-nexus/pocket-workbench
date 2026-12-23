// The theme and its wallpaper. A click shows it at once.
import { For, Show } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import type { ThemeId } from "../../contract.ts";
import { Button } from "../kit/Button.tsx";
import { area } from "../kit/input.ts";
import { Label } from "../kit/Part.tsx";
import { chooseTheme, chooseWallpaper, wallpaper } from "../settings.ts";
import { LOOKS } from "../themes/index.ts";
import { color, look } from "../themes/look.ts";
import { WALLPAPERS, type Wallpaper } from "../wallpapers.ts";
import { close, type Win } from "../windows.ts";

const SMALL = { w: 128, h: 80 }, LEFT = 18, STEP = 142;
/** The desktop's screen in a frame of `w` pixels. */
function Backdrop(p: { paper: Wallpaper; w: number }) {
  const k = () => p.w / 1024;
  return <View class="absolute left-0 top-0 w-full h-full overflow-hidden" style={{ bgColor: p.paper.color, hitPass: 1 }}><For each={p.paper.tiles}>{(t) => <Image src={t.src} style={{ posType: 1, hitPass: 1, insetL: t.x * k(), insetT: t.y * k(), width: t.width * k(), height: t.height * k() }} />}</For></View>;
}
function Choice(p: { index: number; y: number; on: boolean; label: string; paper: Wallpaper; theme?: ThemeId; press: () => void }) {
  return (
    <View class="absolute" style={{ insetL: LEFT + p.index * STEP, insetT: p.y, width: SMALL.w, height: SMALL.h + 22 }} ref={area({ down: p.press, cursor: "default" })}>
      <View class="absolute" style={{ insetL: -4, insetT: -4, width: SMALL.w + 8, height: SMALL.h + 8, radius: look().id === "classic" ? 0 : 4, bgColor: p.on ? look().code.accent : "#00000000", hitPass: 1 }} />
      <View class="absolute left-0 top-0 overflow-hidden" style={{ width: SMALL.w, height: SMALL.h, borderColor: "#00000060", borderWidth: 1, hitPass: 1 }}><Backdrop paper={p.paper} w={SMALL.w} /><Show when={p.theme} keyed>{(id) => <Shell id={id} />}</Show></View>
      <Label role={p.on ? "strong" : "body"} style={{ posType: 1, insetL: 0, insetT: SMALL.h + 6 }}>{p.label}</Label>
    </View>
  );
}
/** A window and the shell of a theme, a few pixels high. */
function Shell(p: { id: ThemeId }) {
  if (p.id === "aqua") return (
    <View class="absolute left-0 top-0 w-full h-full" style={{ hitPass: 1 }}>
      <View class="absolute left-0 top-0 w-full h-[5] bg-[#f4f4f4]" />
      <View class="absolute left-[26] top-[14] w-[72] h-[42] rounded-[3] bg-white shadow-md" /><View class="absolute left-[26] top-[14] w-[72] h-[8] rounded-[3] bg-gradient-to-b from-[#ffffff] to-[#d0d0d0]" />
      <For each={["#e8382c", "#f0a21c", "#46b32b"]}>{(c, i) => <View class="absolute top-[16] w-[4] h-[4] rounded-[2]" style={{ insetL: 29 + i() * 6, bgColor: c }} />}</For>
      <View class="absolute left-[32] bottom-0 w-[64] h-[12] bg-[#ffffff70]" /><For each={["#5a9be8", "#e8b84a", "#d84a3a", "#4a4a4a", "#58b04a"]}>{(c, i) => <View class="absolute bottom-[2] w-[8] h-[8] rounded-[2]" style={{ insetL: 37 + i() * 11, bgColor: c }} />}</For>
    </View>
  );
  const luna = p.id === "luna";
  return (
    <View class="absolute left-0 top-0 w-full h-full" style={{ hitPass: 1 }}>
      <View class={luna ? "absolute left-[26] top-[12] w-[74] h-[46] rounded-[2] bg-[#0855dd]" : "absolute left-[26] top-[12] w-[74] h-[46] bg-[#c0c0c0] bevel-[#ffffff,#404040]"} />
      <View class={luna ? "absolute left-[28] top-[20] w-[70] h-[36] bg-white" : "absolute left-[28] top-[21] w-[70] h-[35] bg-white"} />
      <View class={luna ? "absolute left-[28] top-[14] w-[60] h-[5] bg-gradient-to-b from-[#3d95ff] to-[#0050e0]" : "absolute left-[28] top-[14] w-[70] h-[6] bg-gradient-to-r from-[#000080] to-[#1084d0]"} />
      <View class={luna ? "absolute left-[93] top-[14] w-[5] h-[5] rounded-[1] bg-[#e0532c]" : "absolute left-[92] top-[15] w-[5] h-[4] bg-[#c0c0c0]"} />
      <View class={luna ? "absolute left-0 bottom-0 w-full h-[8] bg-gradient-to-b from-[#4a8ff0] to-[#2052c8]" : "absolute left-0 bottom-0 w-full h-[8] bg-[#c0c0c0]"} />
      <View class={luna ? "absolute left-0 bottom-0 w-[20] h-[8] rounded-[3] bg-gradient-to-b from-[#6abf66] to-[#2f8a2e]" : "absolute left-[1] bottom-[1] w-[16] h-[6] bg-[#c0c0c0] bevel-[#ffffff,#404040]"} />
    </View>
  );
}

export function Appearance(p: { win: Win }) {
  const papers = () => WALLPAPERS[look().id];
  return (
    <>
      <Label role="strong" style={{ posType: 1, insetL: LEFT, insetT: 14 }}>Theme</Label>
      <For each={LOOKS}>{(l, i) => <Choice index={i()} y={40} on={look().id === l.id} label={l.label} paper={wallpaper(l.id)} theme={l.id} press={() => chooseTheme(l.id)} />}</For>
      <View class="absolute h-[1]" style={{ insetL: LEFT, insetR: LEFT, insetT: 158, bgColor: color().line }} />
      <Label role="strong" style={{ posType: 1, insetL: LEFT, insetT: 170 }}>Background</Label>
      <For each={papers()}>{(w, i) => <Choice index={i()} y={196} on={wallpaper().id === w.id} label={w.name} paper={w} press={() => chooseWallpaper(w.id)} />}</For>
      <Button label="Close" main press={() => close(p.win)} style={{ posType: 1, insetR: LEFT, insetB: 14 }} />
    </>
  );
}
