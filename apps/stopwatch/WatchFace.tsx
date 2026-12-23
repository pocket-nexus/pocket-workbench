import { For, Show, createEffect, createSignal } from "solid-js";
import { animate, jump } from "@pocketjs/framework/animation";
import { createGesture } from "@pocketjs/framework/gesture";
import { Image, Text, View, type NodeMirror } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { clock, type Timer } from "./timer";

/** The rings, outermost first. A tap on a ring counts one more. */
const HABITS = [
  { name: "Water", unit: "glasses", goal: 8, start: 5, color: "#3fd0e8", dim: "#3fd0e830" },
  { name: "Walks", unit: "rounds", goal: 6, start: 4, color: "#ffd23f", dim: "#ffd23f30" },
  { name: "Focus", unit: "sessions", goal: 4, start: 1, color: "#ff5f9e", dim: "#ff5f9e30" },
];
const RADIUS = [223, 204, 185];

/** From "Wed Dec 23 2026 10:08:00 ...". */
function now() {
  const [weekday, month, day, , time = ""] = new Date().toString().split(" ");
  return { time: time.slice(0, 5), date: `${weekday} ${Number(day)} ${month}` };
}

export function createHabits() {
  const [counts, setCounts] = createSignal(HABITS.map((h) => h.start));
  const [picked, setPicked] = createSignal(0);
  return {
    counts, picked,
    next: () => setPicked((i) => (i + 1) % HABITS.length),
    add(i = picked()) {
      setPicked(i);
      setCounts((all) => all.map((n, k) => (k === i ? (n + 1) % (HABITS[k]!.goal + 1) : n)));
    },
  };
}

export function WatchFace(props: { habits: ReturnType<typeof createHabits>; timer: Timer; accent: string; active: boolean }) {
  const { counts, picked, add } = props.habits;
  const [today, setToday] = createSignal(now(), { equals: (a, b) => a.time === b.time });
  let frame = 0;
  onFrame(() => {
    if (++frame % 30 === 0) setToday(now());
  });

  createGesture({
    region: { rect: () => (props.active ? { x: 0, y: 0, w: 466, h: 466 } : null) },
    onTap(c) {
      const r = Math.hypot(c.x - 233, c.y - 233);
      add(r > 205 ? 0 : r > 186 ? 1 : r > 150 ? 2 : undefined);
    },
  });

  const Ring = (p: { index: number }) => {
    const habit = HABITS[p.index]!, size = RADIUS[p.index]! * 2;
    const box = { insetL: 233 - size / 2, insetT: 233 - size / 2, width: size, height: size };
    let ring!: NodeMirror;
    // The rings fill up each time the face comes into view.
    createEffect((before: boolean) => {
      const sweep = (counts()[p.index]! / habit.goal) * 360;
      if (props.active && !before) jump(ring, "arcSweep", 0.1);
      if (props.active) animate(ring, "arcSweep", sweep || 0.1, { dur: 700 });
      return props.active;
    }, false);
    return (
      <>
        <View class="absolute arc-start-[0] arc-sweep-[360] arc-width-[16]" style={{ ...box, bgColor: habit.dim }} />
        <View ref={ring} class="absolute arc-start-[0] arc-sweep-[0.1] arc-width-[16]" style={{ ...box, bgColor: habit.color }} />
      </>
    );
  };

  const habit = () => HABITS[picked()]!;
  return (
    <View class="absolute left-[466] top-0 w-[466] h-[466] overflow-hidden">
      <For each={HABITS}>{(_, i) => <Ring index={i()} />}</For>
      <Image src="rings.png" class="absolute left-[-23] top-[-23] w-[512] h-[512]" />
      <View class="absolute left-[133] top-[106] w-[200] flex-col items-center">
        <Show when={props.timer.elapsed()}>
          <Text class="text-xl font-bold" style={{ textColor: props.accent }}>{clock(props.timer.elapsed())}</Text>
        </Show>
      </View>
      <View class="absolute left-0 top-[144] w-[466] flex-col items-center">
        <Text class="text-[92px] font-display-bold text-white">{today().time}</Text>
        <Text class="mt-[4] text-xl text-[#c9c9d2]">{today().date}</Text>
      </View>
      <View class="absolute left-[133] top-[312] w-[200] flex-col items-center">
        <Text class="text-lg font-bold" style={{ textColor: habit().color }}>{habit().name}</Text>
        <Text class="text-base text-[#8b8b94]">{`${counts()[picked()]} of ${habit().goal} ${habit().unit}`}</Text>
      </View>
    </View>
  );
}
