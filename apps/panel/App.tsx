import { For, createEffect, createSignal } from "solid-js";
import { animate } from "@pocketjs/framework/animation";
import { Focusable, Text, View, type NodeMirror } from "@pocketjs/framework/solid/components";
import { Slider, Switch } from "./Controls";
import { Overview } from "./Overview";
import { Trends } from "./Trends";
import { COLORS, createPlant } from "./plant";

const TITLE = "Pump station";
const PAGES = ["Overview", "Trends"];

export default function App() {
  const plant = createPlant();
  const [page, setPage] = createSignal(0);
  let pages!: NodeMirror, tab!: NodeMirror;
  createEffect(() => {
    animate(pages, "translateX", page() * -512, { dur: 380, easing: "in-out" });
    animate(tab, "translateX", page() * 72, { dur: 380, easing: "in-out" });
  });
  const [first, second] = plant.pumps;

  return (
    <View class="w-full h-full bg-[#0a0e13] overflow-hidden">
      <View class="absolute left-[16] top-[12] flex-row items-center gap-[6]">
        <Text class="text-base font-bold text-white">{TITLE}</Text>
        <Text class="text-xs text-[#8fa0b0]">(simulated)</Text>
      </View>
      <View class="absolute left-[204] top-[10] h-[24] flex-row items-center gap-[6]">
        <View class="w-[8] h-[8] rounded-full" style={{ bgColor: plant.alarm() ? COLORS.alarm : COLORS.good }} />
        <Text class="text-xs font-bold" style={{ textColor: plant.alarm() ? COLORS.alarm : "#b9c6d2" }}>{plant.alarm() || "Normal"}</Text>
      </View>
      <View class="absolute left-[348] top-[8] w-[148] h-[28] rounded-[14] bg-[#17212a]">
        <View ref={tab} class="absolute left-[2] top-[2] w-[72] h-[24] rounded-[12] bg-[#33424f]" />
        <View class="absolute left-[2] top-0 flex-row">
          <For each={PAGES}>{(name, i) => (
            <Focusable class="w-[72] h-[28] items-center justify-center" onPress={() => setPage(i())}>
              <Text class={page() === i() ? "text-xs font-bold text-white" : "text-xs font-bold text-[#8fa0b0]"}>{name}</Text>
            </Focusable>
          )}</For>
        </View>
      </View>

      <View ref={pages} class="absolute left-0 top-[46] w-[1024] h-[144]">
        <Overview plant={plant} />
        <Trends plant={plant} />
      </View>

      <Switch x={16} label="Pump 1" on={first[0]()} onChange={first[1]} />
      <Switch x={112} label="Pump 2" on={second[0]()} onChange={second[1]} />
      <Switch x={208} label="Drain" on={plant.drain()} onChange={plant.setDrain} />
      <Slider label="Speed" value={plant.speed()} onChange={plant.setSpeed} />
    </View>
  );
}
