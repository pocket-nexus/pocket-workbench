import { For, Show, createEffect } from "solid-js";
import { animate } from "@pocketjs/framework/animation";
import { Focusable, Image, Text, View, type NodeMirror } from "@pocketjs/framework/solid/components";
import { Digits } from "./Digits";
import { MINUTE, clock, hundredths, type Lap, type Timer } from "./timer";

const BEST = "#5ee08a";
const SLOWEST = "#ff6b6b";
const ROWS = 3;

export function Stopwatch(props: { timer: Timer; accent: string }) {
  const { elapsed, running, laps, lapTime, toggle, lapOrReset } = props.timer;
  const turns = () => elapsed() / MINUTE;
  const angle = () => (turns() % 1) * 360;
  // One minute fills the ring, the next one empties it.
  const filling = () => Math.floor(turns()) % 2 === 0;

  const lengths = () => laps().map((l) => l.length);
  const note = (lap: Lap) => {
    if (laps().length < 2) return "";
    return lap.length === Math.min(...lengths()) ? "best" : lap.length === Math.max(...lengths()) ? "slowest" : "";
  };

  const Row = (p: { lap: Lap; at: number }) => {
    let row!: NodeMirror;
    createEffect(() => {
      animate(row, "translateY", p.at * 24, { dur: 220 });
      animate(row, "opacity", p.at < ROWS ? 1 : 0, { dur: 220 });
    });
    return (
      <View ref={row} class="absolute left-0 top-0 w-[230] h-[24] flex-row items-center opacity-0" style={{ translateY: -10 }}>
        <Text class="w-[64] text-base text-[#8b8b94]">{`Lap ${p.lap.number}`}</Text>
        <Text class="w-[96] text-base font-bold text-white">{clock(p.lap.length) + hundredths(p.lap.length)}</Text>
        <Text class="text-base" style={{ textColor: note(p.lap) === "best" ? BEST : SLOWEST }}>{note(p.lap)}</Text>
      </View>
    );
  };

  return (
    <View class="absolute left-0 top-0 w-[466] h-[466] overflow-hidden">
      <View class="absolute left-[10] top-[10] w-[446] h-[446] bg-[#26262d] arc-start-[0] arc-sweep-[360] arc-width-[16]" />
      <View class="absolute left-[10] top-[10] w-[446] h-[446] arc-width-[16]"
        style={{ bgColor: props.accent, arcStart: filling() ? 0 : angle(), arcSweep: (filling() ? angle() : 360 - angle()) || 0.1 }} />
      <Image src="dial.png" class="absolute left-[-23] top-[-23] w-[512] h-[512]" />
      <For each={laps().slice(-12)}>{(lap) => (
        <View class="absolute left-[14] top-[14] w-[438] h-[438] bg-white arc-sweep-[0.1] arc-width-[6]" style={{ arcStart: ((lap.end / MINUTE) % 1) * 360 }} />
      )}</For>
      <View class="absolute left-[8] top-[8] w-[450] h-[450] bg-white arc-sweep-[0.1] arc-width-[18]" style={{ arcStart: angle() }} />

      <View class="absolute left-[133] top-[88] w-[200] flex-col items-center">
        <Text class="text-base text-[#8b8b94]">{laps().length ? `Lap ${laps().length + 1}` : "Stopwatch"}</Text>
        <Show when={laps().length}>
          <View class="w-[92]">
            <Text class="text-xl font-bold" style={{ textColor: props.accent }}>{clock(lapTime()) + hundredths(lapTime())}</Text>
          </View>
        </Show>
      </View>

      <Focusable class="absolute left-[72] top-[150] w-[330] h-[100] flex-row" onPress={toggle}>
        <Digits text={clock(elapsed())} />
        <Text class="mt-[42] text-4xl font-bold text-[#c9c9d2]">{hundredths(elapsed())}</Text>
      </Focusable>

      <View class="absolute left-[118] top-[256] w-[230] h-[72]">
        <For each={laps().slice(-ROWS - 1).reverse()} fallback={
          <View class="w-[230] flex-col items-center gap-1 pt-[8]">
            <Text class="text-base text-[#8b8b94]">Key A starts and stops</Text>
            <Text class="text-base text-[#8b8b94]">Key B takes a lap</Text>
          </View>
        }>{(lap, i) => <Row lap={lap} at={i()} />}</For>
      </View>

      <Focusable class="absolute left-[129] top-[336] w-[100] h-[44] rounded-[22] bg-[#26262d] active:bg-[#44444e] items-center justify-center" onPress={lapOrReset}>
        <Text class="text-lg font-bold text-white">{running() || !elapsed() ? "Lap" : "Reset"}</Text>
      </Focusable>
      <Focusable class="absolute left-[237] top-[336] w-[100] h-[44] rounded-[22] active:opacity-60 items-center justify-center"
        style={{ bgColor: running() ? "#ffffff" : props.accent }} onPress={toggle}>
        <Text class="text-lg font-bold text-black">{running() ? "Stop" : elapsed() ? "Resume" : "Start"}</Text>
      </Focusable>
    </View>
  );
}
