import { createEffect, createSignal } from "solid-js";
import { animate } from "@pocketjs/framework/animation";
import { createGesture, type GestureContact } from "@pocketjs/framework/gesture";
import { Focusable, Text, View, type NodeMirror } from "@pocketjs/framework/solid/components";
import { COLORS } from "./plant";

interface SwitchProps { x: number; label: string; on: boolean; onChange: (on: boolean) => void }

export function Switch(props: SwitchProps) {
  let track!: NodeMirror, knob!: NodeMirror;
  createEffect(() => {
    animate(track, "bgColor", props.on ? COLORS.good : "#33424f", { dur: 160 });
    animate(knob, "translateX", props.on ? 24 : 0, { dur: 160 });
  });
  return (
    <Focusable class="absolute top-[200] w-[88] h-[88] rounded-[10] bg-[#17212a] active:bg-[#22303c]" style={{ insetL: props.x }}
      onPress={() => props.onChange(!props.on)}>
      <Text class="absolute left-[12] top-[10] text-sm font-bold text-white">{props.label}</Text>
      <View ref={track} class="absolute left-[12] top-[42] w-[56] h-[32] rounded-[16]">
        <View ref={knob} class="absolute left-[3] top-[3] w-[26] h-[26] rounded-full bg-white" />
      </View>
    </Focusable>
  );
}

const LEFT = 312, WIDTH = 184, TRAVEL = 136;

/** Takes any finger, also while other fingers hold other controls. */
export function Slider(props: { label: string; value: number; onChange: (value: number) => void }) {
  const [held, setHeld] = createSignal(false);
  const move = (c: GestureContact) => props.onChange(Math.min(1, Math.max(0, (c.x - LEFT - 24) / TRAVEL)));
  createGesture({
    region: { rect: () => ({ x: LEFT, y: 230, w: WIDTH, h: 58 }) },
    onDown: (c) => (setHeld(true), move(c)),
    onMove: move,
    onUp: () => setHeld(false),
    onCancel: () => setHeld(false),
  });
  return (
    <View class="absolute left-[312] top-[200] w-[184] h-[88] rounded-[10] bg-[#17212a]">
      <Text class="absolute left-[12] top-[10] text-sm font-bold text-white">{props.label}</Text>
      <View class="absolute left-[100] top-[8] w-[72] flex-row justify-end">
        <Text class="text-lg font-bold text-white">{`${Math.round(props.value * 100)}%`}</Text>
      </View>
      <View class="absolute left-[20] top-[54] w-[144] h-[8] rounded-[4] bg-[#33424f]" />
      <View class="absolute left-[20] top-[54] h-[8] rounded-[4]" style={{ bgColor: COLORS.good, width: 8 + props.value * TRAVEL }} />
      <View class="absolute left-[10] top-[44] w-[28] h-[28] rounded-full bg-white" style={{ translateX: props.value * TRAVEL, scale: held() ? 1.15 : 1 }} />
    </View>
  );
}
