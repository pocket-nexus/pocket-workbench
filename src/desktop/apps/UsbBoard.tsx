// A real board: connect it, say which one it is, and see what is written to it.
import { createEffect, createMemo, createSignal, For, on, Show, type JSX } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import type { BoardId } from "../../contract.ts";
import { install, openReal, setReal } from "../actions.ts";
import { boardOf, boards, connect, disconnect, projectTitle, usb } from "../bench.ts";
import { Button } from "../kit/Button.tsx";
import { Icon } from "../kit/Icon.tsx";
import { area } from "../kit/input.ts";
import { Label } from "../kit/Part.tsx";
import { Progress } from "../kit/Progress.tsx";
import { wrap } from "../kit/text.ts";
import { stepsOf } from "../lib/usb.ts";
import { color, look, paint } from "../themes/look.ts";
import { close, type Win } from "../windows.ts";
import { boardIcon } from "./BoardPicker.tsx";
import { Part } from "../kit/Part.tsx";

const LEFT = 86, TOP = 18, LINE = 16;
/** "the Tab5, StopWatch and StickS3" */
const listed = (ids: readonly BoardId[]) => { const names = ids.map((id) => boardOf(id)?.name ?? id); return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`; };

export function UsbBoard(p: { win: Win }) {
  const w = p.win.app.size.w, room = w - LEFT - 20, u = usb, name = () => (u().board ? boardOf(u().board!)?.name ?? "" : ""), chip = () => u().chip ?? "USB";
  const [picked, pick] = createSignal<BoardId>(); createEffect(on(() => u().boards, (all) => pick(all?.length === 1 ? all[0] : undefined)));
  const rest = () => boards().filter((b) => !b.flash).map((b) => b.id);
  const says = createMemo((): { title: string; text: string } => {
    const s = u(); if (s.cannot) return { title: "This browser cannot reach a board", text: s.cannot };
    switch (s.state) {
      case "none": return { title: "Run your app on a real board", text: "Connect the board to this computer with a USB cable and choose its port. The browser shows this page only the port you pick." };
      case "asking": return { title: "Choose the board's port", text: "The browser now lists the ports of this computer. The board is often called USB JTAG/serial debug unit. If the list stays empty, try another cable: some of them only charge." };
      case "checking": return { title: "Looking at the board", text: "The page asks the chip what it is and reads what is installed. Nothing is written yet." };
      case "which": { const [one, ...more] = s.boards ?? []; return { title: `${/^[aeiou]/i.test(chip()) ? "An" : "A"} ${chip()}. ${more.length || !one ? "Which board is it?" : `Is it a ${boardOf(one)?.name}?`}`, text: "Installing replaces the firmware that is on the board now; the maker's tool brings that back. Other boards have this chip too: install only if yours is shown here." }; }
      case "writing": return { title: s.step === "start" ? `Starting the ${name()}` : `Writing to the ${name()}`, text: "Leave the cable in until this is done." };
      case "ready": return { title: `The ${name()} is connected`, text: `Run in Code now starts the app here and on the board. What the board prints is in the Console.` };
      case "failed": return { title: "That did not work", text: s.error ?? "The connection stopped." };
    }
  });
  const lines = createMemo(() => wrap(says().text, look().ui.face.body.slot, room)), below = () => TOP + 26 + lines().length * LINE + 12;
  const steps = () => stepsOf(u(), projectTitle(u().project ?? ""));
  const At = (q: { x?: number; y: number; children: JSX.Element }) => <View class="absolute" style={{ insetL: q.x ?? LEFT, insetT: q.y, width: room }}>{q.children}</View>;
  const Buttons = (q: { children: JSX.Element }) => <View class="absolute right-[16] bottom-[14] flex-row gap-2">{q.children}</View>;
  p.win.keys = (e) => { if (e.kind !== "key" || !e.pressed || e.key !== "Enter") return false; const s = u(); if (s.cannot) close(p.win); else if (s.state === "none" || s.state === "failed") connect(); else if (s.state === "which" && picked()) install(picked()!); else if (s.state === "ready") openReal(true); else return false; return true; };
  return (
    <>
      <Icon name="usb" size={48} style={{ posType: 1, insetL: 20, insetT: TOP }} />
      <Label role="strong" width={room} style={{ posType: 1, insetL: LEFT, insetT: TOP }}>{says().title}</Label>
      <For each={lines()}>{(text, i) => <Label tone={u().state === "failed" && !u().cannot ? "bad" : "plain"} style={{ posType: 1, insetL: LEFT, insetT: TOP + 22 + i() * LINE }}>{text}</Label>}</For>

      <Show when={!u().cannot && u().state === "none"}>
        <At y={below()}><View class="flex-row gap-1"><For each={boards().filter((b) => b.flash)}>{(b) => <View class="w-[72] flex-col items-center gap-1"><Icon name={boardIcon(b.id)} size={32} /><Label>{b.name}</Label></View>}</For></View></At>
        <For each={wrap(`The ${listed(rest())} run here only. On your computer, "pocket build --deploy" writes them.`, look().ui.face.body.slot, room)}>{(text, i) => <Label tone="muted" style={{ posType: 1, insetL: LEFT, insetT: below() + 66 + i() * LINE }}>{text}</Label>}</For>
      </Show>
      <Show when={u().state === "which"}>
        <At y={below()}><View class="flex-row gap-2"><For each={u().boards ?? []}>{(id) => (
          <Part part="row" paint={paint("row", { selected: picked() === id })} height={66} class="w-[96] flex-col items-center justify-center gap-1" style={{ radius: look().id === "classic" ? 0 : 4 }} area={{ down: (e) => { pick(id); if (e.clicks === 2) install(id); }, cursor: "default" }}><Icon name={boardIcon(id)} size={32} /><Label>{boardOf(id)?.name ?? ""}</Label></Part>
        )}</For></View></At>
      </Show>
      <Show when={u().state === "writing"}>
        <For each={steps()}>{(s, i) => (
          <>
            <Show when={s.is !== "next"} fallback={<View class="absolute w-[6] h-[6] rounded-[3]" style={{ insetL: LEFT + 5, insetT: below() + 5 + i() * 38, bgColor: color().line }} />}><Icon name={s.is === "done" ? "check" : "run"} size={16} style={{ posType: 1, insetL: LEFT, insetT: below() + i() * 38 }} /></Show>
            <Label role={s.is === "now" ? "strong" : "body"} tone={s.is === "next" ? "muted" : "plain"} width={room - 24} style={{ posType: 1, insetL: LEFT + 22, insetT: below() + 1 + i() * 38 }}>{s.label}</Label>
            <Show when={s.is === "now" && s.part !== undefined}><Progress width={room - 24} value={s.part!} style={{ posType: 1, insetL: LEFT + 22, insetT: below() + 18 + i() * 38 }} /></Show>
          </>
        )}</For>
      </Show>
      <Show when={u().state === "ready"}>
        <Icon name={boardIcon(u().board!)} size={32} style={{ posType: 1, insetL: LEFT, insetT: below() }} />
        <For each={[["Running", u().project ? projectTitle(u().project!) : "Nothing from here yet"], ["Runtime", u().runtime ? "Installed" : "Not installed yet"], ["Chip", chip()]]}>{([what, value], i) => (
          <><Label tone="muted" style={{ posType: 1, insetL: LEFT + 46, insetT: below() + i() * 18 }}>{`${what}:`}</Label><Label width={room - 116} style={{ posType: 1, insetL: LEFT + 112, insetT: below() + i() * 18 }}>{value!}</Label></>
        )}</For>
      </Show>

      <Show when={u().cannot || !["asking", "checking", "writing"].includes(u().state)}><Buttons>
        <Show when={!u().cannot} fallback={<Button label="Close" main press={() => close(p.win)} />}>
          <Show when={u().state === "none" || u().state === "failed"}><Button label={u().state === "none" ? "Choose the Port..." : "Try Again..."} main press={connect} /></Show>
          <Show when={u().state === "which"}><Button label="Install PocketJS" main disabled={!picked()} press={() => install(picked()!)} /></Show>
          <Show when={u().state === "ready"}><Button label="Edit Its Code" main press={() => openReal(true)} /></Show>
          <Show when={u().state === "which" || u().state === "ready"} fallback={<Button label="Close" press={() => { if (u().state === "failed") disconnect(); close(p.win); }} />}><Button label={u().state === "ready" ? "Disconnect" : "Cancel"} press={() => { setReal(false); disconnect(); }} /></Show>
        </Show>
      </Buttons></Show>
    </>
  );
}
