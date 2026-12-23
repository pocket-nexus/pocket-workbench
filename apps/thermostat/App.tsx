import { For, createEffect, createSignal } from "solid-js";
import { animate } from "@pocketjs/framework/animation";
import { Focusable, Text, View, type NodeMirror } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { Dial } from "./Dial";
import { ROOMS, STEP, type Mode } from "./rooms";
import { tint } from "./tint";

const ACCENT = "#3fd0e8";
const COLORS: Record<Mode, string> = { Heat: "#ff8f5a", Cool: ACCENT, Auto: "#a5e06a" };
const MODES: Mode[] = ["Heat", "Cool", "Auto"];
/** Frames until the indoor temperature moves by a tenth of a degree. */
const PACE = 90;

const Fact = (props: { x: number; label: string; value: string }) => (
  <View class="absolute top-[304] w-[120] flex-col items-center" style={{ insetL: props.x }}>
    <Text class="text-sm text-[#8f88a3]">{props.label}</Text>
    <Text class="text-lg font-bold text-white">{props.value}</Text>
  </View>
);

export default function App() {
  const [at, setAt] = createSignal(0);
  const room = () => ROOMS[at()]!;
  const color = () => COLORS[room().mode()];

  let frame = 0;
  onFrame(() => {
    if (++frame % PACE === 0) for (const r of ROOMS) r.live();
  });

  let underline!: NodeMirror, chip!: NodeMirror;
  createEffect(() => animate(underline, "translateX", at() * 140, { dur: 320 }));
  createEffect(() => animate(chip, "translateX", MODES.indexOf(room().mode()) * 88, { dur: 260 }));

  return (
    <View class="w-full h-full bg-gradient-to-b from-[#1d1833] to-[#08070d]">
      <View class="absolute left-[110] top-[10] flex-row">
        <For each={ROOMS}>{(r, i) => (
          <Focusable class="w-[140] h-[34] items-center justify-center" onPress={() => setAt(i())}>
            <Text class={at() === i() ? "text-lg font-bold text-white" : "text-lg font-bold text-[#79728f]"}>{r.name}</Text>
          </Focusable>
        )}</For>
        <View ref={underline} class="absolute left-[58] top-[34]">
          <View ref={tint("bgColor", color)} class="w-[24] h-[4] rounded-[2]" />
        </View>
      </View>

      <Dial room={room()} color={color()} />

      <Focusable class="absolute left-[82] top-[142] w-[64] h-[64] rounded-full bg-[#322b4d] active:bg-[#4b4270]"
        onPress={() => room().setTarget(room().target() - STEP)}>
        <View class="absolute left-[20] top-[30] w-[24] h-[4] rounded-[2] bg-white" />
      </Focusable>
      <Focusable ref={tint("bgColor", color)} class="absolute left-[494] top-[142] w-[64] h-[64] rounded-full active:opacity-60"
        onPress={() => room().setTarget(room().target() + STEP)}>
        <View class="absolute left-[20] top-[30] w-[24] h-[4] rounded-[2] bg-[#0b0a10]" />
        <View class="absolute left-[30] top-[20] w-[4] h-[24] rounded-[2] bg-[#0b0a10]" />
      </Focusable>

      <Fact x={54} label="Humidity" value={`${room().humidity}%`} />
      <Fact x={466} label="Air" value={room().air} />

      <View class="absolute left-[184] top-[308] w-[272] h-[40] rounded-[20] bg-[#ffffff12]">
        <View ref={chip} class="absolute left-[4] top-[4]">
          <View ref={tint("bgColor", color)} class="w-[88] h-[32] rounded-[16]" />
        </View>
        <View class="absolute left-[4] top-0 flex-row">
          <For each={MODES}>{(m) => (
            <Focusable class="w-[88] h-[40] items-center justify-center" onPress={() => room().setMode(m)}>
              <Text class={room().mode() === m ? "text-base font-bold text-[#0b0a10]" : "text-base font-bold text-[#a39cb8]"}>{m}</Text>
            </Focusable>
          )}</For>
        </View>
      </View>
    </View>
  );
}
