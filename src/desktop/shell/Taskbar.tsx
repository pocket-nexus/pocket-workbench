import { createSignal, For, Show } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import { checker } from "../kit/checker.ts";
import { Icon } from "../kit/Icon.tsx";
import { area, type Press } from "../kit/input.ts";
import { closeMenus, openContext, openers } from "../kit/menu.ts";
import { InkOn, Label } from "../kit/Part.tsx";
import { Skin } from "../kit/Skin.tsx";
import { look } from "../themes/look.ts";
import { START_W, startSkin, TASKBAR, taskSkin, TRAY } from "../themes/luna-art.ts";
import { devices } from "../bench.ts";
import { active, cascade, open, showDesktop, toggle, windows, type Win } from "../windows.ts";
import { createClock } from "./clock.ts";
import { Logo } from "./Logo.tsx";
import { startOpen, toggleStart } from "./StartMenu.tsx";
import { windowMenu } from "./Window.tsx";

const running = () => Object.values(devices()).filter((d) => d.state === "running" || d.state === "paused").length;
const barMenu = (e: Press) => openContext(e.sx, e.sy, [{ label: "Cascade Windows", run: cascade }, { label: "Show the Desktop", run: showDesktop }, "-", { label: "Appearance...", icon: "appearance", run: () => open("appearance") }]);
const taskWidth = (room: number, most: number) => Math.min(most, Math.floor(room / Math.max(1, windows().length)));

export function Taskbar() {
  return <Show when={look().id === "luna"} fallback={<Classic />}><Luna /></Show>;
}

function Classic() {
  const clock = createClock(), [held, hold] = createSignal(false), down = () => held() || startOpen(), sink = () => (down() ? 1 : 0);
  const Task = (p: { win: Win }) => {
    const on = () => active() === p.win, [press, setPress] = createSignal(false), inside = () => on() || press(), w = () => taskWidth(1024 - 62 - 92, 160) - 3;
    return (
      <View class={inside() ? "relative h-[22] bevel-[#000000,#ffffff,#808080,#dfdfdf] overflow-hidden" : "relative h-[22] bg-[#c0c0c0] bevel-[#ffffff,#000000,#dfdfdf,#808080] overflow-hidden"} style={{ width: w(), marginR: 3 }}
        ref={area({ click: () => toggle(p.win), pressed: setPress, menu: (e) => openContext(e.sx, e.sy, windowMenu(p.win)), tip: () => p.win.title() })}>
        <Show when={on()}><View class="absolute left-[2] top-[2] right-[2] bottom-[2] overflow-hidden"><Image src={checker()} class="absolute left-0 top-0 w-[256] h-[256]" /></View></Show>
        <Icon name={p.win.app.icon} size={16} style={{ posType: 1, insetL: 4 + (inside() ? 1 : 0), insetT: 3 + (inside() ? 1 : 0) }} />
        <Label role={on() ? "strong" : "body"} color="#000000" width={w() - 30} style={{ posType: 1, insetL: 23 + (inside() ? 1 : 0), insetT: 4 + (inside() ? 1 : 0) }}>{p.win.title()}</Label>
      </View>
    );
  };
  return (
    <View class="absolute left-0 right-0 bottom-0 h-[28] bg-[#c0c0c0]" ref={area({ menu: barMenu })}>
      <View class="absolute left-0 right-0 top-[1] h-[1] bg-white" style={{ hitPass: 1 }} />
      <View class={down() ? "absolute left-[2] top-[4] w-[56] h-[22] bg-[#c0c0c0] bevel-[#000000,#ffffff,#808080,#dfdfdf]" : "absolute left-[2] top-[4] w-[56] h-[22] bg-[#c0c0c0] bevel-[#ffffff,#000000,#dfdfdf,#808080]"}
        ref={(n) => { openers.add(n); area({ pressed: hold, down: () => { if (startOpen()) closeMenus(); else toggleStart(); } })(n); }}>
        <Logo kind="menu" style={{ posType: 1, insetL: 4 + sink(), insetT: 3 + sink() }} />
        <Label role="strong" color="#000000" style={{ posType: 1, insetL: 23 + sink(), insetT: 4 + sink() }}>Start</Label>
      </View>
      <View class="absolute left-[62] top-[4] h-[22] flex-row" style={{ hitPass: 1 }}><For each={windows()}>{(w) => <Task win={w} />}</For></View>
      <View class="absolute right-[2] top-[4] w-[86] h-[22] bevel-[#808080,#ffffff]" ref={area({ click: () => open("devices"), tip: () => `${running()} boards running` })}>
        <Icon name="devices" size={16} style={{ posType: 1, insetL: 5, insetT: 3 }} />
        <Label role="body" color="#000000" style={{ posType: 1, insetR: 7, insetT: 4 }}>{clock().time}</Label>
      </View>
    </View>
  );
}

function Luna() {
  const clock = createClock(), [over, setOver] = createSignal(false), start = () => (startOpen() ? "pressed" : over() ? "hover" : "rest");
  const Task = (p: { win: Win }) => {
    const [on, setOn] = createSignal(false), w = () => taskWidth(1024 - 106 - 96, 162) - 2, now = () => active() === p.win;
    return (
      <View class="relative h-[23] overflow-hidden" style={{ width: w(), marginR: 2 }} ref={area({ click: () => toggle(p.win), hover: setOn, menu: (e) => openContext(e.sx, e.sy, windowMenu(p.win)), tip: () => p.win.title() })}>
        <Skin art={taskSkin(now() ? "active" : on() ? "hover" : "rest")} w={w()} h={23} />
        <Icon name={p.win.app.icon} size={16} style={{ posType: 1, insetL: 7, insetT: 3 }} />
        <Label role="body" color="#ffffff" width={w() - 34} style={{ posType: 1, insetL: 27, insetT: 4 }}>{p.win.title()}</Label>
      </View>
    );
  };
  return (
    <View class="absolute left-0 right-0 bottom-0 h-[30]" ref={area({ menu: barMenu })}>
      <InkOn ink={{ text: "#ffffff" }}>
        <Skin art={TASKBAR} w={1024} h={30} />
        <View class="absolute left-0 top-0 h-[30]" style={{ width: START_W }} ref={(n) => { openers.add(n); area({ hover: setOver, down: toggleStart })(n); }}>
          <Skin art={startSkin(start())} w={START_W} h={30} />
          <Logo kind="menu" style={{ posType: 1, insetL: 7, insetT: 3 }} />
          <Label role="title" face={{ slot: 9, size: 16, line: 20, bold: true }} shadow="#1b4a1c" style={{ posType: 1, insetL: 34, insetT: 4, skewX: -9 }}>start</Label>
        </View>
        <View class="absolute left-[106] top-[4] h-[23] flex-row" style={{ hitPass: 1 }}><For each={windows()}>{(w) => <Task win={w} />}</For></View>
        <View class="absolute right-0 top-0 h-[30] w-[92]" ref={area({ click: () => open("devices"), tip: () => `${running()} boards running` })}>
          <Skin art={TRAY} w={92} h={30} />
          <Icon name="devices" size={16} style={{ posType: 1, insetL: 12, insetT: 7 }} />
          <Label role="body" style={{ posType: 1, insetR: 10, insetT: 8 }}>{clock().time}</Label>
        </View>
      </InkOn>
    </View>
  );
}
