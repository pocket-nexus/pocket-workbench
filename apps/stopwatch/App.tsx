import { createMemo } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { createGesture } from "@pocketjs/framework/gesture";
import { BTN } from "@pocketjs/framework/input";
import { createScroller } from "@pocketjs/framework/kinetics";
import { onButtonPress, onFrame } from "@pocketjs/framework/solid/lifecycle";
import { Stopwatch } from "./Stopwatch";
import { WatchFace, createHabits } from "./WatchFace";
import { createTimer } from "./timer";

const ACCENT = "#ff9f43";
const WIDTH = 466;

export default function App() {
  const timer = createTimer();
  const habits = createHabits();

  // Two pages side by side: they follow the finger and come to rest on one of them.
  const pages = createScroller({ max: () => WIDTH, extent: () => WIDTH, overscroll: 80, snap: (x) => Math.round(x / WIDTH) * WIDTH });
  onFrame(() => pages.step());
  createGesture({
    axis: "x",
    onPanStart: () => pages.beginDrag(),
    onPanMove: (c) => pages.drag(-c.fdx),
    onPanEnd: (c) => pages.endDrag(-c.vx),
    onCancel: () => pages.endDrag(0),
  });
  const onFace = createMemo(() => pages.offset() > WIDTH / 2);

  onButtonPress(BTN.CIRCLE, () => (onFace() ? habits.add() : timer.toggle())); // key A
  onButtonPress(BTN.CROSS, () => (onFace() ? habits.next() : timer.lapOrReset())); // key B

  return (
    <View class="w-full h-full bg-black overflow-hidden">
      <View class="absolute left-0 top-0 w-[932] h-[466]" style={{ translateX: -pages.offset() }}>
        <Stopwatch timer={timer} accent={ACCENT} />
        <WatchFace habits={habits} timer={timer} accent={ACCENT} active={onFace()} />
      </View>
      <View class="absolute left-[221] top-[388] flex-row gap-[8]">
        <View class={onFace() ? "w-[8] h-[8] rounded-full bg-[#4a4a54]" : "w-[8] h-[8] rounded-full bg-white"} />
        <View class={onFace() ? "w-[8] h-[8] rounded-full bg-white" : "w-[8] h-[8] rounded-full bg-[#4a4a54]"} />
      </View>
    </View>
  );
}
