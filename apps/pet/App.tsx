import { createMemo, createSignal, For, Index, Show } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { BTN } from "@pocketjs/framework/input";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { CLOUD, COLORS, EYES, HEAD, HEART, HINT, HIPS, NIGHT, MOUTHS, PLANTS, SNORE, SUN } from "./art";
import { asleep, look, newPet, plant, step } from "./pet";

const PIXEL = 4;
/** Where its feet stand, in pet pixels from the top. The screen is 32 of them wide and high. */
const FLOOR = 28;

/** One View for every run of equal letters. `x` and `y` count in pixels of `size`. */
function Sprite(p: { art: string[]; x: number; y: number; size?: number }) {
  const size = () => p.size ?? PIXEL;
  const runs = createMemo(() => p.art.flatMap((row, y) =>
    [...row.matchAll(/([^.])\1*/g)].map((run) => ({ x: run.index, y, length: run[0].length, color: COLORS[run[1]!]! }))));
  return (
    <View class="absolute left-0 top-0" style={{ translateX: p.x * size(), translateY: p.y * size() }}>
      <For each={runs()}>
        {(run) => (
          <View class="absolute" style={{
            insetL: run.x * size(), insetT: run.y * size(), width: run.length * size(), height: size(), bgColor: run.color,
          }} />
        )}
      </For>
    </View>
  );
}

function Rain(p: { frame: number }) {
  return (
    <For each={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]}>
      {(i) => (
        <View class="absolute w-[4] h-[8] bg-[#2f7ff0]" style={{
          translateX: (7 + ((i * 7) % 18)) * PIXEL, translateY: (6 + ((p.frame + i * 13) % 23)) * PIXEL,
        }} />
      )}
    </For>
  );
}

export default function App() {
  const [pet, setPet] = createSignal(newPet());
  const [hint, setHint] = createSignal(true);
  // The AtomS3 has one key: its firmware reports a click as CIRCLE and a hold as CROSS, for one frame each.
  onFrame((buttons) => {
    setPet(step(pet(), buttons & BTN.CIRCLE ? "pat" : buttons & BTN.CROSS ? "rain" : undefined));
    if (pet().raining) setHint(false);
  });
  const night = createMemo(() => asleep(pet()));
  const pose = createMemo(() => look(pet()));
  const flower = () => PLANTS[plant(pet())]!;
  const top = () => FLOOR - 16 - pose().lift + pose().sink;

  return (
    <View class={night() ? "w-full h-full overflow-hidden bg-[#20265c] transition-colors duration-700"
      : pet().raining ? "w-full h-full overflow-hidden bg-[#6cc0d0] transition-colors duration-500"
      : "w-full h-full overflow-hidden bg-[#8be3e0] transition-colors duration-300"}>
      <View class={night() ? "absolute left-0 top-0 translate-y-[-60] transition duration-700" : "absolute left-0 top-0 transition duration-300"}>
        <Sprite art={SUN} x={23} y={2} />
      </View>
      <View class={night() ? "absolute left-0 top-0 transition duration-700" : "absolute left-0 top-0 translate-y-[-60] transition duration-300"}>
        <Sprite art={NIGHT} x={4} y={3} />
      </View>
      <View class={night() ? "absolute left-0 top-[100] w-[128] h-[28] bg-[#17483f] transition-colors duration-700"
        : "absolute left-0 top-[100] w-[128] h-[28] bg-[#4fc37a] transition-colors duration-300"} />
      <View class="absolute top-[108] h-[8] bg-[#00000030]" style={{ insetL: (9 + pose().lift / 2) * PIXEL, width: (14 - pose().lift) * PIXEL }} />

      <Show when={pet().raining}>
        <Rain frame={pet().age} />
        <Sprite art={CLOUD} x={6} y={1} />
      </Show>
      <Sprite art={HIPS} x={7} y={FLOOR - 8 - pose().lift} />
      <Sprite art={HEAD} x={7} y={top()} />
      <Sprite art={EYES[pose().eyes]} x={12 + pose().glance} y={top() + 5} />
      <Sprite art={MOUTHS[pose().mouth]} x={11 + pose().glance} y={top() + 8} />
      <Sprite art={flower()} x={12} y={top() + 3 - flower().length} />

      <Show when={night()}>
        <Sprite art={SNORE} x={25} y={13 - Math.floor((pet().age % 80) / 16)} />
      </Show>
      <Index each={pet().hearts}>
        {(heart) => (
          <Show when={heart().age >= 0}>
            <Sprite art={HEART} x={14 + heart().x} y={top() - 1 - Math.floor(heart().age / 3)} />
          </Show>
        )}
      </Index>
      <Show when={hint() && !night()}><Sprite art={HINT} x={9} y={57} size={PIXEL / 2} /></Show>
    </View>
  );
}
