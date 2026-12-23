// A board as a window: its live screen, which takes the mouse as a finger, and its keys.
import { createEffect, createMemo, createSignal, For, onCleanup, Show, untrack } from "solid-js";
import { getOps } from "@pocketjs/framework/host";
import type { NodeMirror } from "@pocketjs/framework/native-tree";
import { Image, View } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import type { Board, BoardId } from "../../contract.ts";
import { board, debugBoard, onUsb, openBoard, openReal, setReal } from "../actions.ts";
import { boardOf, lookAt, power, press, projectTitle, reboot, status, takePreview, touch, usb, watch } from "../bench.ts";
import { Button, Tool, ToolBar, ToolGap } from "../kit/Button.tsx";
import { area } from "../kit/input.ts";
import { Label, Part } from "../kit/Part.tsx";
import { StatusBar } from "../kit/StatusBar.tsx";
import { entryOf, naturalSize, pictureSize, pieces, textureOf } from "../lib/simulator.ts";
import { firstLine, isAlive, isOn, stateWord, toneOf } from "../lib/words.ts";
import { isThere } from "../lib/usb.ts";
import { contentSize } from "../shell/Window.tsx";
import { look, metric } from "../themes/look.ts";
import { open, type App, type SimId, type Win } from "../windows.ts";
import { boardIcon } from "./BoardPicker.tsx";

const KEYS_H = 36, MARGIN = 12, BEZEL = 11, AROUND = 2 * (MARGIN + BEZEL);
const extra = (b: Board) => look().bar + metric().status + AROUND + (b.keys.length ? KEYS_H : 0);
export const simulatorOf = (id: SimId): App => {
  const b = boardOf(id.slice(4) as BoardId)!;
  return { id, title: b.name, icon: boardIcon(b.id), get size() { const s = naturalSize(b); return { w: Math.max(s.w, 200) + AROUND, h: s.h + extra(b) }; }, min: { w: 210, h: 220 }, at: { x: 600, y: 8 }, view: (p) => <Simulator win={p.win} board={b} /> };
};

function Simulator(p: { win: Win; board: Board }) {
  const b = p.board, mine = () => onUsb() && board() === b.id, state = () => status(b.id), size = createMemo(() => contentSize(p.win)), stageH = () => size().h - look().bar - metric().status - (b.keys.length ? KEYS_H : 0);
  const shown = createMemo(() => pictureSize(b, size().w - AROUND, stageH() - AROUND), undefined, { equals: (x, y) => x.w === y.w && x.h === y.h }), round = () => (b.round ? shown().w / 2 : 0);
  createEffect(() => { if (!p.win.hidden()) watch(b.id, true, shown().w * 2); else watch(b.id, false); }); onCleanup(() => watch(b.id, false));
  createEffect(() => p.win.setTitle(size().w < 260 ? b.name : `${b.name} - ${projectTitle(state()?.project ?? b.project)}`));
  p.win.setMenus(() => (look().shell === "dock" ? [{ label: "Board", items: () => [{ label: "Edit Its Code", icon: "editor", run: () => openBoard(b.id) }, { label: "Debug", icon: "devtools", run: () => debugBoard(b.id) }, { label: "Show Me the Board", icon: "camera", run: () => lookAt(b.id) }, "-", { label: isOn(state()) ? "Turn Off" : "Turn On", icon: "power", run: () => power(b.id, !isOn(state())) }] }] : []));
  // The board's keys: by their letter, the first one also with Space and Enter.
  p.win.keys = (e) => { if (e.kind !== "key" || e.repeat) return false; const name = e.key.toUpperCase(), key = b.keys.find((k) => k.name === name) ?? (e.key === " " || e.key === "Enter" ? b.keys[0] : undefined); if (key) press(b.id, key.bit, e.pressed); return !!key; };
  const at = (e: { x: number; y: number }) => [(e.x * b.width) / shown().w, (e.y * b.height) / shown().h] as const;
  const finger = b.touch
    ? (e: { x: number; y: number }) => { touch(b.id, "down", ...at(e)); let last = at(e); return { move: (q: { x: number; y: number }) => { last = at(q); touch(b.id, "move", ...last); }, end: () => touch(b.id, "up", ...last) }; }
    : () => { const k = b.keys[0]; if (!k) return; press(b.id, k.bit, true); return { move() {}, end: () => press(b.id, k.bit, false) }; };
  return (
    <>
      <ToolBar>
        <Tool icon={isOn(state()) ? "stop" : "power"} press={() => power(b.id, !isOn(state()))} tip={isOn(state()) ? "Turn the board off" : "Turn the board on"} />
        <Tool icon="reboot" press={() => reboot(b.id)} disabled={!isOn(state())} tip="Reboot the board" />
        <ToolGap />
        <Tool icon="editor" label={size().w > 330 ? "Code" : undefined} press={() => openBoard(b.id)} tip="Edit what runs on it" />
        <Tool icon="devtools" press={() => debugBoard(b.id)} tip="Look inside the app" />
        <Tool icon="camera" press={() => lookAt(b.id)} tip="Show me the board on the bench" />
        <Show when={b.flash}><Tool icon="usb" on={mine()} press={() => { if (!isThere(usb()) || usb().board !== b.id) open("usb"); else if (mine()) setReal(false); else openReal(); }} tip={mine() ? `Run sends the app to your ${b.name} too` : `Run it on a real ${b.name}`} /></Show>
      </ToolBar>
      <View class="absolute left-0 right-0 flex-col items-center justify-center" style={{ insetT: look().bar, height: stageH() }}>
        <View class="relative" style={{ width: shown().w + 2 * BEZEL, height: shown().h + 2 * BEZEL, radius: round() ? round() + BEZEL : 12, bgColor: "#17181c", borderColor: "#4a4c55", borderWidth: 1 }}>
          <View class="absolute overflow-hidden bg-black" style={{ insetL: BEZEL - 1, insetT: BEZEL - 1, width: shown().w, height: shown().h, radius: round() }} ref={area({ down: finger, cursor: "pointer" })}>
            <Show when={isAlive(state())} fallback={<Stopped board={b} width={shown().w} />}><Picture board={b} w={shown().w} h={shown().h} sharp={shown().sharp} /></Show>
          </View>
        </View>
      </View>
      <Show when={b.keys.length}>
        <View class="absolute left-0 right-0 flex-row items-center justify-center gap-2" style={{ insetT: look().bar + stageH() - 4, height: KEYS_H }}>
          <For each={b.keys}>{(key) => <Key name={key.name} hold={!!key.hold} set={(down) => press(b.id, key.bit, down)} />}</For>
        </View>
      </Show>
      <StatusBar cells={[{ text: stateWord(state()), tone: toneOf(state()) === "bad" ? "bad" : undefined }, { text: `${b.width * b.density} x ${b.height * b.density}`, width: 78 }, { text: `${state()?.fps ?? 0} fps`, width: 50 }]} />
    </>
  );
}

/** The newest pixels, in as many textures as they need. */
function Picture(p: { board: Board; w: number; h: number; sharp: boolean }) {
  const id = p.board.id, [source, setSource] = createSignal<{ w: number; h: number } | undefined>(undefined, { equals: (a, b) => a?.w === b?.w && a?.h === b?.h });
  const parts = createMemo(() => { const s = source(); if (!s) return []; const xs = pieces(s.w, p.w * 2), ys = pieces(s.h, p.h * 2); return ys.flatMap((y) => xs.map((x) => ({ x, y, node: undefined as NodeMirror | undefined, texture: -1, entry: undefined as Uint8Array | undefined }))); });
  let last: ReturnType<typeof takePreview>; const free = (list: ReturnType<typeof parts>) => { for (const q of list) if (q.texture >= 0) { getOps().freeTexture?.(q.texture); q.texture = -1; } };
  const draw = () => { if (!last) return; for (const q of parts()) { if (!q.node) continue; q.entry = entryOf(last, q.x, q.y, p.sharp, q.entry); const old = q.texture; q.texture = getOps().uploadImgEntry?.(q.entry) ?? -1; getOps().setImage(q.node.id, q.texture); if (old >= 0) getOps().freeTexture?.(old); } };
  onFrame(() => { const next = takePreview(id); if (!next) return; last = next; setSource({ w: next.width, h: next.height }); draw(); });
  // Another size cuts the picture elsewhere: its new pieces start with the pixels that are here.
  createEffect((before: ReturnType<typeof parts> | undefined) => { const now = parts(); void p.sharp; if (before && before !== now) free(before); untrack(draw); return now; }); onCleanup(() => free(untrack(parts)));
  return <For each={parts()}>{(q) => {
    const kx = () => (p.w * 2) / source()!.w, ky = () => (p.h * 2) / source()!.h;
    return <View class="absolute overflow-hidden" style={{ insetL: q.x.at / 2, insetT: q.y.at / 2, width: q.x.show / 2, height: q.y.show / 2, hitPass: 1 }}><Image src="" ref={(n) => { q.node = n; }} style={{ posType: 1, insetL: 0, insetT: 0, translateX: (q.x.from * kx() - q.x.at) / 2, translateY: (q.y.from * ky() - q.y.at) / 2, width: (textureOf(q.x.size) * kx()) / 2, height: (textureOf(q.y.size) * ky()) / 2, hitPass: 1 }} /></View>;
  }}</For>;
}

function Stopped(p: { board: Board; width: number }) {
  const s = () => status(p.board.id);
  return <View class="absolute left-0 top-0 right-0 bottom-0 flex-col items-center justify-center"><Label color="#c9cbd4">{stateWord(s())}</Label><Show when={s()?.error}>{(e) => <Label color="#ff9c8a" width={p.width - 24} style={{ marginT: 4 }}>{firstLine(e())}</Label>}</Show><Button label={isOn(s()) ? "Start Again" : "Turn On"} main press={() => power(p.board.id, true)} style={{ marginT: 10 }} /></View>;
}

/** Down as long as it is held, as the key on the board. */
function Key(p: { name: string; hold: boolean; set: (down: boolean) => void }) {
  const [held, hold] = createSignal(false);
  return <Part part="button" state={{ pressed: held() }} height={metric().control} class="items-center justify-center" style={{ minW: 56 }} area={{ cursor: "default", tip: () => (p.hold ? "A short press, or hold it" : undefined), down: () => { hold(true); p.set(true); return { move() {}, end: () => { hold(false); p.set(false); } }; } }}><Label>{p.name}</Label></Part>;
}
