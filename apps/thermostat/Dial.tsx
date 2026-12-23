import { createEffect, createSignal, on } from "solid-js";
import { animate, jump } from "@pocketjs/framework/animation";
import { createGesture, type GestureContact } from "@pocketjs/framework/gesture";
import { Image, Text, View, type NodeMirror } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { MAX, MIN, type Room } from "./rooms";
import { tint } from "./tint";

/** The dial's box on the screen, and the middle of its groove. */
const LEFT = 192, TOP = 46, SIZE = 256, CENTER = SIZE / 2, GROOVE = 105;
/** The scale opens at the bottom: degrees, clockwise from twelve o'clock. */
const START = 225, SWEEP = 270;
const EASE = 0.14;

const sweepOf = (t: number) => ((t - MIN) / (MAX - MIN)) * SWEEP;
/** Where a mark of `size` pixels goes to sit in the groove at temperature `t`. */
function place(t: number, size: number) {
  const a = ((START + sweepOf(t)) * Math.PI) / 180;
  return { translateX: CENTER + GROOVE * Math.sin(a) - size / 2, translateY: CENTER - GROOVE * Math.cos(a) - size / 2 };
}

export function Dial(props: { room: Room; color: string }) {
  const [shown, setShown] = createSignal(MIN);
  const [held, setHeld] = createSignal(false);
  let words!: NodeMirror;

  onFrame(() => {
    const gap = props.room.target() - shown();
    if (held() || gap === 0) return;
    setShown(Math.abs(gap) < 0.01 ? props.room.target() : shown() + gap * EASE);
  });

  const angle = (c: GestureContact) => {
    const a = (Math.atan2(c.x - LEFT - CENTER, TOP + CENTER - c.y) * 180) / Math.PI;
    const sweep = (a - START + 720) % 360;
    return sweep <= SWEEP ? sweep : sweep < (SWEEP + 360) / 2 ? SWEEP : 0;
  };
  const turn = (c: GestureContact) => {
    const t = MIN + (angle(c) / SWEEP) * (MAX - MIN);
    if (held() && Math.abs(t - shown()) > (MAX - MIN) / 2) return; // no jump across the opening
    setShown(t);
    props.room.setTarget(t);
  };
  createGesture({
    region: { rect: () => ({ x: LEFT, y: TOP, w: SIZE, h: SIZE }) },
    onDown(c) {
      if (Math.hypot(c.x - LEFT - CENTER, c.y - TOP - CENTER) < 80) return;
      turn(c);
      setHeld(true);
    },
    onMove: (c) => held() && turn(c),
    onUp: () => setHeld(false),
    onCancel: () => setHeld(false),
  });

  // Another room: its words come in while the arc turns.
  createEffect(on(() => props.room, () => {
    jump(words, "opacity", 0);
    jump(words, "translateX", 24);
    animate(words, "opacity", 1, { dur: 450 });
    animate(words, "translateX", 0, { dur: 450 });
  }, { defer: true }));

  const color = () => props.color;
  const work = () => props.room.work();
  /** From the target to the indoor temperature. A sweep of 0 would fill the whole box. */
  const gap = () => sweepOf(props.room.indoor()) - sweepOf(shown()) || 0.1;
  const half = () => Math.round(shown() * 2);
  return (
    <View class="absolute w-[256] h-[256]" style={{ insetL: LEFT, insetT: TOP }}>
      <View class="absolute left-[15] top-[15] w-[226] h-[226] bg-[#0b0914] arc-start-[225] arc-sweep-[270] arc-width-[16]" />
      <View ref={tint("bgColor", color)} class="absolute left-[15] top-[15] w-[226] h-[226] arc-width-[16]"
        style={{ opacity: work() ? 0.3 : 0, arcStart: START + sweepOf(shown()), arcSweep: gap() }} />
      <View ref={tint("bgColor", color)} class="absolute left-[15] top-[15] w-[226] h-[226] arc-start-[225] arc-width-[16]"
        style={{ arcSweep: Math.max(0.5, sweepOf(shown())) }} />
      <Image src="dial.svg" class="absolute left-0 top-0 w-[256] h-[256]" />
      <View class="absolute w-[6] h-[6] rounded-full bg-white" style={place(props.room.indoor(), 6)} />
      <View class="absolute w-[24] h-[24] rounded-full bg-white" style={{ ...place(shown(), 24), scale: held() ? 1.25 : 1 }} />
      <View ref={words} class="absolute left-0 top-[62] w-[256] flex-col items-center">
        <Text ref={tint("textColor", color)} class="text-base font-bold">{work() > 0 ? "Heating to" : work() < 0 ? "Cooling to" : "Set to"}</Text>
        <View class="flex-row items-center h-[80]">
          <View class="w-[34]" />
          <Text class="text-[72px] font-bold text-white">{Math.floor(half() / 2)}</Text>
          <View class="w-[34] h-[56] pl-[2] flex-col justify-between">
            <Text class="text-2xl font-bold text-white">°</Text>
            <Text class="text-2xl font-bold text-white">{half() % 2 ? ".5" : ""}</Text>
          </View>
        </View>
        <Text class="text-base text-[#a39cb8]">{`Indoor ${props.room.indoor().toFixed(1)}°`}</Text>
      </View>
    </View>
  );
}
