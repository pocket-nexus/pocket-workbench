// Time travel: the recorded frames of the app from its start, with the input on them. A drag seeks: the page starts the app
// again and replays its tape up to that frame, so the answer takes a moment and the next one waits for it.
import { createMemo, createSignal, For, Index, onCleanup, Show, untrack } from "solid-js";
import { Text, View } from "@pocketjs/framework/solid/components";
import type { PartHandle, PartProps } from "../parts.ts";
import type { DebugClient, TapeEvent } from "./client.ts";
import { CELL } from "./Grid.tsx";

export interface TimelineProps extends Omit<PartProps, "handle" | "onScroll"> {
  client: DebugClient;
  /** guest turns a second of the board */ hz: number;
  /** its keys, with their bits */ keys?: readonly { name: string; bit: number }[];
  /** false for a board without a touch screen */ touch?: boolean;
  handle?: (part: TimelineHandle) => void;
}
export interface TimelineHandle extends PartHandle {
  /** frames forwards, or back */
  step(frames: number): void;
  /** pause, or go on from here */
  toggle(): void;
  /** to the first frame, or to the last recorded one */
  toStart(): void; toEnd(): void;
}
const SIDE = 12, HEAD = 26, FOOT = 20, GAP = 3, /** the track takes the height there is, within these */ LOW = 24, HIGH = 52;
/** The track first holds this many seconds, then twice as many, and so on. */
const SPAN = 10, TICKS = [1, 2, 5, 10, 20, 30, 60, 120, 300], TICK_ROOM = 56;

export function Timeline(props: TimelineProps) {
  const { client } = untrack(() => props), [drag, setDrag] = createSignal<number>(), [over, setOver] = createSignal<number>(), [focused, setFocused] = createSignal(false);
  client.watchTape(true); onCleanup(() => client.watchTape(false));
  /** The start is no longer on the tape: there is no way back. */
  const lost = () => client.first() > 0, going = () => client.seeking() !== undefined, now = () => drag() ?? client.seeking() ?? client.frame();
  const width = () => Math.max(1, props.width - 2 * SIDE), span = createMemo(() => { let n = SPAN * props.hz; while (n < client.length()) n *= 2; return n; });
  const x = (frame: number) => (frame / span()) * width(), frameAt = (px: number) => Math.max(1, Math.min(client.length(), Math.round(((px - SIDE) / width()) * span())));
  const says = () => {
    if (lost()) return "the tape holds the last ten minutes only"; if (going()) return "replaying"; const past = client.frame() < client.length() - 1;
    return client.paused() ? (past ? "paused in the past" : "paused") : past ? "replaying the tape" : "recording";
  };
  const tick = createMemo(() => TICKS.find((t) => x(t * props.hz) >= TICK_ROOM) ?? TICKS.at(-1)!), ticks = createMemo(() => Array.from({ length: Math.floor(span() / props.hz / tick()) + 1 }, (_, i) => i * tick()));
  /** Events that would touch on the screen are one mark: a long session has more of them than the track has pixels. */
  const marks = (kind: TapeEvent["kind"]) => createMemo(() => {
    const all: { x: number; width: number }[] = [];
    for (const e of client.events()) {
      if (e.kind !== kind) continue; const from = x(e.from), to = Math.max(from + 2, x(e.to + 1)), last = all.at(-1);
      if (last && from <= last.x + last.width + 0.5) last.width = Math.max(last.width, to - last.x); else all.push({ x: from, width: to - from });
    }
    return all;
  });
  const track = () => Math.max(LOW, Math.min(HIGH, props.height - HEAD - FOOT));
  /** Keys go below the touches on a board that has both. */
  const both = () => props.touch !== false && !!props.keys?.length, lane = () => (both() ? (track() - 3 * GAP) / 2 : track() - 2 * GAP);
  const touches = marks("touch"), presses = marks("key");
  /** What is under the pointer. */
  const pointed = () => {
    const f = over(), near = (2 * span()) / width(); if (f === undefined || drag() !== undefined) return undefined; const e = client.events().find((e) => f >= e.from - near && f <= e.to + near); if (!e) return `frame ${f}`;
    return `${e.kind === "touch" ? "touch" : (props.keys ?? []).filter((k) => e.keys & k.bit).map((k) => k.name).join(" + ") || "key"}, frame ${e.from}`;
  };
  const Label = (p: { x: number; y: number; text: string; color: string; right?: boolean }) => <Text class="absolute text-xs font-mono leading-[17]" style={{ insetL: p.right ? p.x - p.text.length * CELL : p.x, insetT: p.y, textColor: p.color }}>{p.text}</Text>;

  const handle: TimelineHandle = {
    pointer(kind, px, py, press) {
      const usable = !lost() && client.length() > 0;
      if (kind === "leave") setOver(); else if (kind === "up") setDrag();
      else if (kind === "hover") setOver(usable && py >= HEAD - 4 && py < HEAD + track() + 4 ? frameAt(px) : undefined);
      else if (usable && !press.right && (kind === "down" ? py >= HEAD - 6 : drag() !== undefined)) { const f = frameAt(px); if (f !== drag()) { setDrag(f); setOver(); client.seek(f); } }
    },
    key(e) {
      if (e.kind !== "key" || !e.pressed) return false; const far = e.key.startsWith("Shift+") ? 10 : 1;
      switch (e.key.replace("Shift+", "")) {
        case "ArrowLeft": handle.step(-far); return true; case "ArrowRight": handle.step(far); return true;
        case "Home": handle.toStart(); return true; case "End": handle.toEnd(); return true; case " ": handle.toggle(); return true;
      }
      return false;
    },
    cursor: (_, y) => (!lost() && y >= HEAD - 6 ? "pointer" : "default"), focus: setFocused,
    step: (n) => client.step(n), toggle: () => (client.paused() ? client.resume() : client.pause()), toStart: () => client.seek(1), toEnd: () => client.seek(client.length()),
  };
  untrack(() => props.handle?.(handle));
  return (
    <View class="absolute left-0 top-0 overflow-hidden contain-strict" style={{ width: props.width, height: props.height, bgColor: props.colors.ground }}>
      <Label x={SIDE} y={2} text={`frame ${now()}`} color={props.colors.text} />
      <Label x={SIDE + (Math.max(5, String(now()).length) + 8) * CELL} y={2} text={`${(now() / props.hz).toFixed(2)} s  ${says()}`} color={props.colors.muted} />
      <Label x={props.width - SIDE} y={2} text={pointed() ?? `${client.length()} recorded`} color={props.colors.muted} right />
      <View class="absolute rounded-sm" style={{ insetL: SIDE - 1, insetT: HEAD, width: width() + 2, height: track(), bgColor: props.colors.gutter, borderColor: focused() ? props.colors.accent : props.colors.line, borderWidth: 1 }} />
      <View class="absolute" style={{ insetL: SIDE, insetT: HEAD + 1, width: x(client.length()), height: track() - 2, bgColor: props.colors.selection, opacity: lost() ? 0.3 : 0.55 }} />
      <Index each={touches()}>{(m) => <View class="absolute" style={{ insetL: SIDE + m().x, insetT: HEAD + GAP, width: m().width, height: lane(), bgColor: props.colors.accent }} />}</Index>
      <Index each={presses()}>{(m) => <View class="absolute" style={{ insetL: SIDE + m().x, insetT: HEAD + track() - GAP - lane(), width: m().width, height: lane(), bgColor: props.colors.good }} />}</Index>
      <For each={ticks()}>{(t) => <>
        <View class="absolute w-[1] h-[4]" style={{ insetL: SIDE + x(t * props.hz), insetT: HEAD + track(), bgColor: props.colors.line }} />
        <Show when={x(t * props.hz) < width() - 20}><Label x={SIDE + x(t * props.hz) + 3} y={HEAD + track() + 1} text={`${t} s`} color={props.colors.gutterText} /></Show>
      </>}</For>
      <Show when={over() !== undefined && drag() === undefined}><View class="absolute w-[1]" style={{ insetL: SIDE + x(over()!), insetT: HEAD, height: track(), bgColor: props.colors.muted }} /></Show>
      <View class="absolute left-0 top-0" style={{ translateX: SIDE + x(now()) }}>
        <View class="absolute left-[-1] w-[2]" style={{ insetT: HEAD - 3, height: track() + 6, bgColor: props.colors.caret }} />
        <View class="absolute left-[-4] w-[8] h-[8] rounded-sm" style={{ insetT: HEAD - 6, bgColor: going() ? props.colors.warning : props.colors.caret }} />
      </View>
    </View>
  );
}
