import { createMemo, createSignal, Show } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { BTN } from "@pocketjs/framework/input";
import { simulationHz } from "@pocketjs/framework/clock";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { Cheer, Face } from "./Face";
import { lengthOrSkip, newTimer, paused, startOrPause, tick, total, type Phase } from "./timer";

const FOCUS = "#ff7a1f";
const HEIGHT = 240;
const THEMES: Record<Phase, { color: string; paused: string; dark: string }> = {
  focus: { color: FOCUS, paused: "#a8562a", dark: "#1c0f08" },
  break: { color: "#3fdc9a", paused: "#33936c", dark: "#06180f" },
  rest: { color: "#62b0ff", paused: "#3f73a6", dark: "#07121f" },
};

export default function App() {
  const [timer, setTimer] = createSignal(newTimer());
  const [keys, setKeys] = createSignal(0);
  /** The column follows the time with a little ease, so a new length or phase flows in. */
  const [level, setLevel] = createSignal(0);
  onFrame((buttons) => {
    const pressed = buttons & ~keys();
    setKeys(buttons);
    if (pressed & BTN.CIRCLE) setTimer(startOrPause);
    if (pressed & BTN.CROSS) setTimer(lengthOrSkip);
    setTimer((t) => tick(t, 1 / simulationHz()));
    const target = timer().cheer > 0 ? 0 : timer().left / total(timer()), gap = target - level();
    if (gap !== 0) setLevel(Math.abs(gap) < 0.002 ? target : level() + gap * 0.12);
  });
  const theme = () => THEMES[timer().phase];
  const surface = createMemo(() => Math.round((1 - level()) * HEIGHT));

  // The same face twice: bright on the dark ground, and dark inside the column, which cuts it off at its surface.
  return (
    <View class="w-full h-full overflow-hidden" style={{ bgColor: theme().dark }}>
      <Show when={timer().cheer > 0} fallback={<Face timer={timer()} keys={keys()} ink={theme().color} paper={theme().dark} />}>
        <Cheer timer={timer()} color={theme().color} />
      </Show>
      <View class="absolute left-0 top-0 w-[135] h-[240] overflow-hidden" style={{
        translateY: surface(), bgColor: paused(timer()) ? theme().paused : theme().color,
      }}>
        <View class="absolute left-0 top-0 w-[135] h-[240]" style={{ translateY: -surface() }}>
          <Face timer={timer()} keys={keys()} ink={theme().dark} paper={theme().color} />
        </View>
      </View>
    </View>
  );
}
