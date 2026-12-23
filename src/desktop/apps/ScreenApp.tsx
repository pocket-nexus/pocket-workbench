// The live picture of a board, with its keys below.
import { createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { getOps } from "@pocketjs/framework/host";
import type { NodeMirror } from "@pocketjs/framework/native-tree";
import { Image, View } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import type { Board } from "../../contract.ts";
import { board, openBoard, pickBoard } from "../actions.ts";
import { boardOf, lookAt, power, press, status, takePreview, watch } from "../bench.ts";
import { Button, Tool, ToolBar } from "../kit/Button.tsx";
import { Label, Part } from "../kit/Part.tsx";
import { picture } from "../kit/pixels.ts";
import { StatusBar } from "../kit/StatusBar.tsx";
import { isAlive, isOn, stateWord, toneOf } from "../lib/words.ts";
import { contentSize } from "../shell/Window.tsx";
import { look, metric } from "../themes/look.ts";
import type { Win } from "../windows.ts";
import { BoardPicker } from "./BoardPicker.tsx";

const BEZEL = "#17181c", KEYS_H = 40, MARGIN = 12, SMOOTH = 2;
/** The pixels as an image entry: size, format RGBA8, sampled smoothly. */
function entryOf(w: number, h: number, rgba: Uint8Array): Uint8Array {
  const blob = new Uint8Array(8 + rgba.length); blob.set([w & 255, w >> 8, h & 255, h >> 8, 0, SMOOTH, 0, 0]); blob.set(rgba, 8);
  return blob;
}
/** What lies outside a round screen, a quarter of it at a time as one picture. */
const roundEdge = () => picture("round-screen", 128, 128, (x, y) => [23, 24, 28, Math.min(1, Math.max(0, (Math.hypot(x - 64, y - 64) - 63.4) * 2))]);

export function ScreenApp(p: { win: Win }) {
  const target = createMemo(() => boardOf(board()));
  onCleanup(() => watch(null));
  return <Show when={target()} keyed>{(b) => <Live win={p.win} board={b} />}</Show>;
}

function Live(p: { win: Win; board: Board }) {
  const b = p.board, state = () => status(b.id), size = createMemo(() => contentSize(p.win)), stageH = () => size().h - look().bar - metric().status - (b.keys.length ? KEYS_H : 0);
  const [shot, setShot] = createSignal<{ w: number; h: number; tw: number; th: number } | undefined>(undefined, { equals: (x, y) => x?.w === y?.w && x?.h === y?.h && x?.tw === y?.tw });
  let node: NodeMirror | undefined, texture = -1;
  onMount(() => watch(b.id));
  onFrame(() => {
    const next = takePreview(); if (!next || next.id !== b.id || !node) return;
    const old = texture; texture = getOps().uploadImgEntry?.(entryOf(next.textureWidth, next.textureHeight, next.rgba)) ?? -1;
    getOps().setImage(node.id, texture); if (old >= 0) getOps().freeTexture?.(old);
    setShot({ w: next.width, h: next.height, tw: next.textureWidth, th: next.textureHeight });
  });
  onCleanup(() => { if (texture >= 0) getOps().freeTexture?.(texture); });
  // As large as fits, and never more than twice the size it has on the board.
  const scale = () => Math.min((size().w - 2 * MARGIN) / b.width, (stageH() - 2 * MARGIN) / b.height, 2), w = () => Math.round(b.width * scale()), h = () => Math.round(b.height * scale());
  p.win.setMenus(() => [{ label: "Board", items: () => [{ label: "Edit Its Code", icon: "editor", run: () => openBoard(b.id) }, { label: "Show Me the Board", icon: "camera", run: () => lookAt(b.id) }, "-", { label: isOn(state()) ? "Turn Off" : "Turn On", icon: "power", run: () => power(b.id, !isOn(state())) }] }]);
  return (
    <>
      <ToolBar>
        <BoardPicker value={b.id} choose={pickBoard} />
        <Tool icon="editor" label="Code" press={() => openBoard(b.id)} tip="Edit what runs on it" />
        <Tool icon="camera" press={() => lookAt(b.id)} tip="Show me the board" />
      </ToolBar>
      <View class="absolute left-0 right-0 flex-col items-center justify-center" style={{ insetT: look().bar, height: stageH(), bgColor: BEZEL }}>
        <View class="relative overflow-hidden" style={{ width: w(), height: h(), bgColor: "#000000", display: isAlive(state()) ? 0 : 1 }}>
          <Image src="" ref={(n) => { node = n; }} class="absolute left-0 top-0" style={{ width: shot() ? (w() * shot()!.tw) / shot()!.w : 0, height: shot() ? (h() * shot()!.th) / shot()!.h : 0 }} />
          <Show when={b.round}><Image src={roundEdge()} class="absolute left-0 top-0 w-full h-full" /></Show>
        </View>
        <Show when={!isAlive(state())}><Label color="#9a9ca6">{`${b.name}: ${stateWord(state()).toLowerCase()}`}</Label><Button label={isOn(state()) ? "Start Again" : "Turn On"} main press={() => power(b.id, true)} style={{ marginT: 10 }} /></Show>
      </View>
      <Show when={b.keys.length}>
        <Part part="canvas" height={KEYS_H} class="absolute left-0 right-0 flex-row items-center justify-center gap-2" paint={{}} style={{ insetT: look().bar + stageH() }}>
          <Label tone="muted">{b.keys.length > 1 ? "Keys:" : "Key:"}</Label>
          <For each={b.keys}>{(key) => <Key name={key.name} set={(down) => press(b.id, key.bit, down)} />}</For>
        </Part>
      </Show>
      <StatusBar cells={[{ text: `${b.width} x ${b.height}${b.density > 1 ? ` at ${b.density}x` : ""}` }, { text: `${state()?.fps ?? 0} fps`, width: 70 }, { text: stateWord(state()), width: 120, tone: toneOf(state()) === "bad" ? "bad" : undefined }]} />
    </>
  );
}

/** Down as long as it is held, as the key on the board. */
function Key(p: { name: string; set: (down: boolean) => void }) {
  const [held, hold] = createSignal(false);
  return (
    <Part part="button" state={{ pressed: held() }} height={metric().control} class="items-center justify-center" style={{ minW: 56 }} area={{ cursor: "default", down: () => { hold(true); p.set(true); return { move: () => {}, end: () => { hold(false); p.set(false); } }; } }}><Label>{p.name}</Label></Part>
  );
}
