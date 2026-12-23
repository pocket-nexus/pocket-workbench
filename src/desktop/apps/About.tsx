import { For, Show } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { openBoard } from "../actions.ts";
import { send } from "../bench.ts";
import { Button } from "../kit/Button.tsx";
import { Link } from "../kit/Link.tsx";
import { Label } from "../kit/Part.tsx";
import { wrap } from "../kit/text.ts";
import { Logo } from "../shell/Logo.tsx";
import { color, look } from "../themes/look.ts";
import { close, type Win } from "../windows.ts";

const VERSION = "0.18.0", SITE = "https://pocketjs.dev", SOURCE = "https://github.com/pocket-nexus/pocketjs";
const TEXT = [
  "Eight development boards and this laptop, each running a PocketJS app in your browser.",
  "Open an app in Code, change it and press Run: the board beside it starts again with your version. With a cable, a real one does too.",
  "DevTools looks inside a running app, stops its time and turns it back.",
];
const HEAD = 72, PAD = 22, PITCH = 16;
export function About(p: { win: Win }) {
  const w = () => p.win.app.size.w, body = () => look().ui.face.body, aqua = () => look().id === "aqua";
  const lines = () => TEXT.flatMap((t) => [...wrap(t, body().slot, w() - 2 * PAD), ""]);
  return (
    <>
      <Show when={!aqua()}><View class={look().id === "luna" ? "absolute left-0 top-0 w-full bg-gradient-to-r from-[#5a7edc] to-[#a9c4f5]" : "absolute left-0 top-0 w-full bg-gradient-to-r from-[#000080] to-[#1084d0]"} style={{ height: HEAD }} /></Show>
      <Logo kind="large" size={48} style={{ posType: 1, insetL: PAD - 4, insetT: 12 }} />
      <Label face={{ slot: 9, size: 16, line: 20, bold: true }} color={aqua() ? "#000000" : "#ffffff"} style={{ posType: 1, insetL: PAD + 54, insetT: 17 }}>Pocket Workbench</Label>
      <Label color={aqua() ? color().muted : "#e4ecff"} style={{ posType: 1, insetL: PAD + 54, insetT: 38 }}>{`PocketJS ${VERSION}. The bench is rendered with three.js.`}</Label>
      <For each={lines()}>{(text, i) => <Label style={{ posType: 1, insetL: PAD, insetT: HEAD + 18 + i() * PITCH }}>{text}</Label>}</For>
      <Link label="pocketjs.dev" icon="globe" press={() => send({ t: "link", url: SITE })} style={{ posType: 1, insetL: PAD, insetB: 40 }} />
      <Link label="Source on GitHub" icon="file-code" press={() => send({ t: "link", url: SOURCE })} style={{ posType: 1, insetL: PAD, insetB: 16 }} />
      <Button label="Close" press={() => close(p.win)} style={{ posType: 1, insetR: PAD, insetB: 16 }} />
      <Button label="Start With the Tab5" main press={() => { close(p.win); openBoard("tab5"); }} style={{ posType: 1, insetR: PAD + 82, insetB: 16 }} />
    </>
  );
}
