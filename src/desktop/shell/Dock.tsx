import { createMemo, createSignal, For, Show } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import type { IconName } from "../icon-names.ts";
import { send } from "../bench.ts";
import { Icon } from "../kit/Icon.tsx";
import { area } from "../kit/input.ts";
import { openContext } from "../kit/menu.ts";
import { Label } from "../kit/Part.tsx";
import { picture, textureSide } from "../kit/pixels.ts";
import { Skin } from "../kit/Skin.tsx";
import { widthOf } from "../kit/text.ts";
import { dockLayout } from "../lib/dock.ts";
import { DOCK, runningMark } from "../themes/aqua-art.ts";
import { look } from "../themes/look.ts";
import { appOf, close, minimize, open, windowOf, windows, type AppId } from "../windows.ts";

const APPS: AppId[] = ["explorer", "code", "devtools", "console", "screen", "devices", "appearance", "about"];
interface Item { key: string; title: string; icon: IconName; app?: AppId; run: () => void }
/** Frames an icon jumps for when its application starts. */
const BOUNCE = 44;
const EASE = 0.28;
/** The sizes the pictures are drawn at: the larger one once an icon grows past the smaller. */
const DRAWN = 48, DRAWN_LARGE = 64;

export function Dock() {
  const items = (): Item[] => [...APPS.map((id) => { const a = appOf(id); return { key: id, title: a.title, icon: a.icon, app: id, run: () => { if (!windowOf(id)) setJump({ id, frame: 0 }); open(id); } }; }), { key: "site", title: "pocketjs.dev", icon: "globe" as const, run: () => send({ t: "link", url: "https://pocketjs.dev" }) }];
  const [pointer, setPointer] = createSignal(-1), [inside, setInside] = createSignal(false), [grown, setGrown] = createSignal(0), [jump, setJump] = createSignal<{ id: AppId; frame: number } | null>(null), [over, setOver] = createSignal(-1);
  const layout = createMemo(() => dockLayout({ count: items().length, split: APPS.length, pointer: pointer(), grown: grown(), screen: 1024 }));
  onFrame(() => {
    const to = inside() ? 1 : 0, now = grown(); if (now !== to) setGrown(Math.abs(to - now) < 0.02 ? to : now + (to - now) * EASE);
    const j = jump(); if (j) setJump(j.frame >= BOUNCE ? null : { id: j.id, frame: j.frame + 1 });
  });
  const lift = (item: Item) => { const j = jump(); return j && j.id === item.app ? Math.abs(Math.sin((j.frame / BOUNCE) * Math.PI * 2)) * 22 * (1 - j.frame / BOUNCE / 1.6) : 0; };
  return (
    <View class="absolute left-0 right-0 bottom-0 h-[84]" style={{ hitPass: 1 }}>
      <View class="absolute bottom-0" style={{ insetL: layout().left, width: layout().width, height: layout().height }} ref={area({ hover: (on) => { setInside(on); if (!on) setOver(-1); }, move: (e) => { setPointer(e.sx); setOver(layout().items.findIndex((i) => e.sx >= i.x && e.sx < i.x + i.size)); }, cursor: "default" })}>
        <Skin art={DOCK} w={layout().width} h={54} y={layout().height - 54} />
        <View class="absolute w-[1] bg-[#ffffffa0]" style={{ insetL: layout().rule - layout().left, insetB: 6, height: 40 }} />
        <For each={items()}>{(item, i) => {
          const at = () => layout().items[i()]!, x = () => at().x - layout().left, drawn = () => (at().size > DRAWN ? DRAWN_LARGE : DRAWN), inset = () => (at().size - drawn()) / 2;
          return (
            <>
              <View style={{ posType: 1, insetL: x(), insetB: 9 + lift(item), width: at().size, height: at().size }} ref={area({
                click: item.run, menu: (e) => { const w = item.app && windowOf(item.app); openContext(e.sx, e.sy, w ? [{ label: w.title(), bold: true, run: item.run }, "-", { label: "Hide", run: () => minimize(w) }, { label: "Quit", run: () => close(w) }] : [{ label: "Open", run: item.run }]); } })}>
                <Icon name={item.icon} size={drawn()} style={{ posType: 1, insetL: inset(), insetT: inset(), scale: at().size / drawn() }} />
              </View>
              <Show when={item.app && windows().some((w) => w.app.id === item.app)}><Image src={picture("aqua-running", 8, 6, runningMark)} style={{ posType: 1, hitPass: 1, insetL: x() + at().size / 2 - 4, insetB: 2 - (textureSide(6) - 6), width: textureSide(8), height: textureSide(6) }} /></Show>
              <Show when={over() === i()}><Label role="strong" color="#ffffff" shadow="#000000b0" style={{ posType: 1, insetL: Math.round(x() + at().size / 2 - widthOf(item.title, look().ui.face.strong.slot) / 2), insetB: 14 + at().size }}>{item.title}</Label></Show>
            </>
          );
        }}</For>
      </View>
    </View>
  );
}
