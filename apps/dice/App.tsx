import { createSignal, Show } from "solid-js";
import { Text, View } from "@pocketjs/framework/solid/components";
import { BTN } from "@pocketjs/framework/input";
import { onButtonPress, onFrame } from "@pocketjs/framework/solid/lifecycle";
import { virtualFrame } from "@pocketjs/framework/clock";
import { Die, type Skin } from "./Die";
import { createRandom, frameAt, pose, THROW_FRAMES } from "./throw";

const PIPS = "#2a0a14";
const IVORY: Skin = { body: [255, 243, 222], pip: PIPS };
const INK: Skin = { body: [58, 16, 30], pip: "#fff3de" };
/** Frames, of 30 a second. */
const SECOND_DIE_LATER = 3, DONE = THROW_FRAMES + SECOND_DIE_LATER;

export default function App() {
  const [two, setTwo] = createSignal(false);
  const [dice, setDice] = createSignal([{ from: 5, to: 5, side: 1 }, { from: 2, to: 2, side: -1 }]);
  const [frame, setFrame] = createSignal(DONE);
  const [hint, setHint] = createSignal(true);
  const landed = () => frame() >= DONE;
  /** The last total stays until it has faded out. */
  const total = () => dice().reduce((sum, die) => sum + (landed() ? die.to : die.from), 0);
  const double = () => two() && landed() && dice()[0]!.to === dice()[1]!.to;

  const roll = () => {
    const random = createRandom(virtualFrame());
    setDice(dice().map((die) => ({ from: die.to, to: 1 + Math.floor(random() * 6), side: random() < 0.5 ? 1 : -1 })));
    setFrame(frameAt(pose(frame(), 1)?.height ?? 0));
  };
  onFrame(() => { if (!landed()) setFrame(frame() + 1); });
  // The AtomS3 has one key: its firmware reports a click as CIRCLE and a hold as CROSS.
  onButtonPress(BTN.CIRCLE, roll);
  onButtonPress(BTN.CROSS, () => { setHint(false); setTwo(!two()); roll(); });

  return (
    <View class={double() ? "w-full h-full bg-[#e58a00] transition-colors duration-200"
      : "w-full h-full bg-[#d3223a] transition-colors duration-500"}>
      <Text class="absolute left-0 top-[108] w-[128] text-center text-xs font-bold text-[#ffffffb0]">
        {hint() && landed() ? "Hold for two" : ""}
      </Text>
      <Show when={two()} fallback={<Die {...dice()[0]!} frame={frame()} x={64} y={hint() ? 54 : 62} size={84} skin={IVORY} />}>
        <Die {...dice()[0]!} frame={frame()} x={34} y={40} size={54} skin={IVORY} />
        <Die {...dice()[1]!} frame={frame() - SECOND_DIE_LATER} x={94} y={40} size={54} skin={INK} />
        <Text class={landed() ? "absolute left-0 top-[78] w-[128] text-center text-4xl font-bold text-white transition duration-200 ease-out-back"
          : "absolute left-0 top-[78] w-[128] text-center text-4xl font-bold text-white opacity-0 translate-y-3 transition duration-100"}>
          {`${total()}`}
        </Text>
      </Show>
    </View>
  );
}
