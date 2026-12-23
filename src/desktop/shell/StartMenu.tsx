import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import type { IconName } from "../icon-names.ts";
import { boards, lookAt, send, status } from "../bench.ts";
import { openBoard } from "../actions.ts";
import { Icon } from "../kit/Icon.tsx";
import { area, setModal } from "../kit/input.ts";
import { grabKeys } from "../kit/keys.ts";
import { openMenu, opener, openers, type MenuEntry } from "../kit/menu.ts";
import { Label } from "../kit/Part.tsx";
import { Skin } from "../kit/Skin.tsx";
import { look } from "../themes/look.ts";
import { FOOT_H, HEAD_H, START_MENU } from "../themes/luna-art.ts";
import { allApps, open, type AppId } from "../windows.ts";
import { Logo } from "./Logo.tsx";

const SITE = "https://pocketjs.dev";
export const boardItems = (): MenuEntry[] => boards().map((b) => ({ label: b.name, icon: `board-${b.id}` as IconName, checked: false, disabled: !status(b.id), run: () => openBoard(b.id) }));
const appItems = (): MenuEntry[] => allApps().map((a) => ({ label: a.title, icon: a.icon, run: () => open(a.id) }));

/** Windows 98: one column, large pictures. */
const classicItems = (): MenuEntry[] => [
  { label: "Programs", icon: "folder", sub: appItems },
  { label: "Boards", icon: "devices", sub: boardItems },
  { label: "Projects", icon: "folder-open", run: () => open("explorer") },
  { label: "Connect a Board...", icon: "usb", run: () => open("usb") },
  { label: "Settings", icon: "settings", sub: () => [{ label: "Appearance", icon: "appearance", run: () => open("appearance") }, { label: "Device Manager", icon: "devices", run: () => open("devices") }] },
  { label: "Help", icon: "help", run: () => open("about") },
  { label: "pocketjs.dev", icon: "globe", run: () => send({ t: "link", url: SITE }) },
  "-",
  { label: "Show the Bench...", icon: "power", run: () => lookAt("bench") },
];

/** Windows XP: a panel of its own, so it is not one of the menus. */
const [panel, setPanel] = createSignal(false);
export function toggleStart() {
  if (look().id === "classic") openMenu({ items: classicItems(), from: { x: 2, y: 616, w: 56, h: 22 }, start: true, minWidth: 170 }, "start");
  else setPanel((on) => !on);
}
export const startOpen = () => panel() || opener() === "start";

const W = 380, ROW = 40, RIGHT_ROW = 30, LEFT = 192;
interface Entry { title: string; about?: string; icon: IconName; run: () => void; bold?: boolean }
const START: { id: AppId; about: string }[] = [{ id: "code", about: "Edit an app and run it" }, { id: "devtools", about: "Look inside a running app" }, { id: "screen", about: "A board in a window" }, { id: "console", about: "What the boards print" }];

export function StartMenu() {
  const close = () => setPanel(false), go = (run: () => void) => { close(); run(); };
  return <Show when={panel() && look().id === "luna"}>{(() => {
    const mine = new Set<unknown>(), [hot, setHot] = createSignal("");
    const left = (): Entry[] => START.map(({ id, about }) => { const a = allApps().find((x) => x.id === id)!; return { title: a.title, about, icon: a.icon, bold: true, run: () => open(id) }; });
    const right: (Entry | "-")[] = [
      { title: "My Boards", icon: "devices", bold: true, run: () => open("devices") }, { title: "My Projects", icon: "folder", bold: true, run: () => open("explorer") }, { title: "Connect a Board", icon: "usb", run: () => open("usb") }, "-",
      { title: "Appearance", icon: "appearance", run: () => open("appearance") }, { title: "Help and About", icon: "help", run: () => open("about") }, "-",
      { title: "pocketjs.dev", icon: "globe", run: () => send({ t: "link", url: SITE }) }, { title: "Source on GitHub", icon: "file-code", run: () => send({ t: "link", url: "https://github.com/pocket-nexus/pocketjs" }) },
    ];
    const H = HEAD_H + 6 * ROW + 12 + FOOT_H;
    createEffect(() => setModal({ allows: (path) => path.some((n) => mine.has(n) || openers.has(n)), outside: close })); onCleanup(() => setModal(null));
    onCleanup(grabKeys((e) => { if (e.kind === "key" && e.pressed && e.key === "Escape") close(); }));
    const Item = (q: { entry: Entry; x: number; y: number; w: number; h: number; big: boolean }) => {
      const on = () => hot() === q.entry.title, room = () => q.w - (q.big ? 46 : 36);
      return (
        <View style={{ posType: 1, insetL: q.x, insetT: q.y, width: q.w, height: q.h, bgColor: on() ? "#2f71cd" : "#00000000" }} ref={area({ hover: (v) => setHot(v ? q.entry.title : ""), click: () => go(q.entry.run), drop: () => go(q.entry.run) })}>
          <Icon name={q.entry.icon} size={q.big ? 32 : 24} style={{ posType: 1, insetL: 5, insetT: (q.h - (q.big ? 32 : 24)) / 2 }} />
          <Label role={q.entry.bold ? "strong" : "body"} color={on() ? "#ffffff" : q.big ? "#373738" : "#0a246a"} width={room()} style={{ posType: 1, insetL: q.big ? 43 : 34, insetT: q.entry.about ? 6 : (q.h - 14) / 2 }}>{q.entry.title}</Label>
          <Show when={q.entry.about}>{(about) => <Label role="body" color={on() ? "#ffffff" : "#7c7c7c"} width={room()} style={{ posType: 1, insetL: 43, insetT: 20 }}>{about()}</Label>}</Show>
        </View>
      );
    };
    let y = 8;
    return (
      <View style={{ posType: 1, insetL: 0, insetB: 30, width: W, height: H, shadow: 3, bgColor: "#2f75da", radius: 7 }} ref={(n) => { mine.add(n); area({ cursor: "default" })(n); }}>
        <Skin art={START_MENU} w={W} h={H} />
        <View class="absolute left-[8] top-[6] w-[42] h-[42] rounded-[4] bg-white" /><View class="absolute left-[10] top-[8] w-[38] h-[38] rounded-[3] bg-gradient-to-b from-[#dcebff] to-[#8fb8f0]" />
        <Logo kind="large" size={34} style={{ posType: 1, insetL: 12, insetT: 10 }} />
        <Label face={look().font.caption} color="#ffffff" shadow="#0c3a8c" style={{ posType: 1, insetL: 60, insetT: 19 }}>Pocket Workbench</Label>
        <View style={{ posType: 1, insetL: 2, insetT: HEAD_H, width: LEFT - 2, height: H - HEAD_H - FOOT_H, bgColor: "#ffffff" }}>
          <For each={left()}>{(entry, i) => <Item entry={entry} x={4} y={6 + i() * ROW} w={LEFT - 10} h={ROW - 2} big />}</For>
          <View style={{ posType: 1, insetL: 10, insetR: 10, insetT: 6 + 4 * ROW + 3, height: 1, gradFrom: "#ffffff", gradVia: "#c8ccd4", gradViaPos: 0.5, gradTo: "#ffffff", gradDir: 3 }} />
          <For each={boards().slice(0, 2)}>{(b, i) => <Item entry={{ title: b.name, icon: `board-${b.id}` as IconName, about: b.soc, run: () => openBoard(b.id) }} x={4} y={6 + 4 * ROW + 8 + i() * ROW} w={LEFT - 10} h={ROW - 2} big />}</For>
        </View>
        <View style={{ posType: 1, insetL: LEFT, insetT: HEAD_H, width: W - LEFT - 2, height: H - HEAD_H - FOOT_H, bgColor: "#d3e5fa" }}>
          <View class="absolute left-0 top-0 w-[1] bottom-0 bg-[#95bdee]" />
          <For each={right}>{(entry) => {
            const at = y; y += entry === "-" ? 9 : RIGHT_ROW;
            return entry === "-" ? <View style={{ posType: 1, insetL: 10, insetR: 10, insetT: at + 4, height: 1, gradFrom: "#d3e5fa", gradVia: "#8fb3e2", gradViaPos: 0.5, gradTo: "#d3e5fa", gradDir: 3 }} /> : <Item entry={entry} x={5} y={at} w={W - LEFT - 12} h={RIGHT_ROW - 2} big={false} />;
          }}</For>
        </View>
        <View style={{ posType: 1, insetR: 12, insetB: 5, width: 130, height: 26, radius: 3, bgColor: hot() === "bench" ? "#ffffff30" : "#00000000" }} ref={area({ hover: (v) => setHot(v ? "bench" : ""), click: () => go(() => lookAt("bench")) })}>
          <Icon name="power" size={24} style={{ posType: 1, insetL: 4, insetT: 1 }} /><Label role="body" color="#ffffff" style={{ posType: 1, insetL: 34, insetT: 6 }}>Show the Bench</Label>
        </View>
      </View>
    );
  })()}</Show>;
}
