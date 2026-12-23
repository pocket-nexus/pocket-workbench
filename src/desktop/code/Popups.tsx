// What opens over the text: the message of a mark, and a dozen colours.
import { For, Show } from "solid-js";
import { Text, View } from "@pocketjs/framework/solid/components";
import type { PartColors } from "../parts.ts";

export const PALETTE = ["#ef4444", "#f97316", "#f5b83d", "#84cc16", "#22c55e", "#14b8a6", "#3fd0e8", "#3b82f6", "#8b5cf6", "#ec4899", "#ffffff", "#1d1833"];
const SIDE = 20, GAP = 4, PAD = 8, COLUMNS = 6;
export const PALETTE_W = COLUMNS * (SIDE + GAP) - GAP + 2 * PAD, PALETTE_H = 2 * (SIDE + GAP) - GAP + 2 * PAD;
/** The colour at a place inside the palette. */
export function paletteAt(x: number, y: number): string | undefined {
  const column = Math.floor((x - PAD + GAP / 2) / (SIDE + GAP)), row = Math.floor((y - PAD + GAP / 2) / (SIDE + GAP));
  return column >= 0 && column < COLUMNS && row >= 0 && row < 2 ? PALETTE[row * COLUMNS + column] : undefined;
}

export function Palette(props: { x: number; y: number; current: string; over: string | undefined; colors: PartColors }) {
  return (
    <View class="absolute rounded shadow-md" style={{ insetL: props.x, insetT: props.y, width: PALETTE_W, height: PALETTE_H, bgColor: props.colors.ground, borderColor: props.colors.line, borderWidth: 1 }}>
      <For each={PALETTE}>{(color, i) => (
        <View class="absolute rounded" style={{ insetL: PAD + (i() % COLUMNS) * (SIDE + GAP) - 2, insetT: PAD + Math.floor(i() / COLUMNS) * (SIDE + GAP) - 2, width: SIDE + 4, height: SIDE + 4, bgColor: color === props.current ? props.colors.accent : color === props.over ? props.colors.line : "#00000000" }}>
          <View class="absolute left-[1] top-[1] rounded" style={{ width: SIDE + 2, height: SIDE + 2, bgColor: props.colors.ground }} />
          <View class="absolute left-[2] top-[2] rounded-sm" style={{ width: SIDE, height: SIDE, bgColor: color, borderColor: props.colors.line, borderWidth: color === "#ffffff" ? 1 : 0 }} />
        </View>
      )}</For>
    </View>
  );
}

export interface Note { x: number; y: number; /** it opens upwards from y */ above: boolean; width: number; wrap: boolean; text: string; tone: "error" | "warning" }
export function NoteBox(props: { note: Note | undefined; bottom: number; colors: PartColors }) {
  return (
    <Show when={props.note}>{(note) => (
      <View class="absolute px-2 py-[5] flex-row rounded-sm shadow-md" style={{ insetL: note().x, width: note().width, ...(note().above ? { insetB: props.bottom - note().y } : { insetT: note().y }), bgColor: props.colors.ground, borderColor: props.colors[note().tone], borderWidth: 1 }}>
        <Text class={note().wrap ? "grow text-xs font-mono leading-[16] text-wrap" : "text-xs font-mono leading-[16]"} style={{ textColor: props.colors.text }}>{note().text}</Text>
      </View>
    )}</Show>
  );
}
