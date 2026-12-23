import { Index, createMemo, createSignal } from "solid-js";
import { createGesture, type GestureContact } from "@pocketjs/framework/gesture";
import { Text, View } from "@pocketjs/framework/solid/components";
import type { Player } from "./player";
import { BARS, WAVES } from "./tracks";

const LEFT = 41, PITCH = 7, HEIGHT = 52;

const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`;

/** The track as bars. Touch anywhere on it to move the needle. */
export function Waveform(props: { player: Player }) {
  const { index, track, seconds, progress, seek } = props.player;
  const [held, setHeld] = createSignal(false);
  const played = createMemo(() => Math.floor(progress() * BARS));

  const move = (c: GestureContact) => seek((c.x - LEFT) / (BARS * PITCH));
  createGesture({
    region: { rect: () => ({ x: 0, y: 338, w: 480, h: 64 }) },
    onDown: (c) => (setHeld(true), move(c)),
    onMove: move,
    onUp: () => setHeld(false),
    onCancel: () => setHeld(false),
  });
  return (
    <>
      <View class="absolute top-[340] h-[56] flex-row items-center gap-[3]" style={{ insetL: LEFT }}>
        <Index each={WAVES[index()]}>{(level, i) => (
          <View class="w-[4] rounded-[2]" style={{
            height: 4 + Math.round((level() * HEIGHT) / 2) * 2,
            bgColor: i <= played() ? track().accent : "#ffffff",
            opacity: i <= played() ? 1 : 0.22,
          }} />
        )}</Index>
      </View>
      <Text class={held() ? "absolute left-[41] top-[398] text-sm font-bold text-white" : "absolute left-[41] top-[398] text-sm text-[#b9b3c7]"}>{time(seconds())}</Text>
      <View class="absolute left-[340] top-[398] w-[98] flex-row justify-end">
        <Text class="text-sm text-[#b9b3c7]">{time(track().seconds)}</Text>
      </View>
    </>
  );
}
