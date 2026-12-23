import { Index, Show, createSignal } from "solid-js";
import { Text, View } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { COLORS, MAX, PRESSURE_LIMIT, type Plant } from "./plant";

/** One sample is one column of the graph. */
const COLUMN = 2, COLUMNS = 181, HEIGHT = 38;
const FRAMES_PER_SAMPLE = 6;

interface Sample { at: number; from: number; to: number }
interface TrendProps { y: number; label: string; text: string; value: number; max: number; limit?: number; color: string }

function Trend(props: TrendProps) {
  const height = () => Math.min(1, props.value / props.max) * HEIGHT;
  // The oldest column becomes the newest one, and the strip under the window moves on.
  const start = Array.from({ length: COLUMNS }, (_, i) => ({ at: i - COLUMNS, from: height(), to: height() }));
  const [samples, setSamples] = createSignal<Sample[]>(start);
  const [frame, setFrame] = createSignal(0);
  onFrame(() => {
    const at = frame() / FRAMES_PER_SAMPLE;
    if (Number.isInteger(at)) {
      setSamples((all) => all.with(at % COLUMNS, { at, from: all.at((at - 1) % COLUMNS)!.to, to: height() }));
    }
    setFrame((f) => f + 1);
  });
  return (
    <View class="absolute left-0 w-[512] h-[44]" style={{ insetT: props.y }}>
      <View class="absolute left-[16] top-[6] w-[4] h-[32] rounded-[2]" style={{ bgColor: props.color }} />
      <Text class="absolute left-[28] top-[2] text-xs text-[#8fa0b0]">{props.label}</Text>
      <Text class="absolute left-[28] top-[17] text-lg font-bold text-white">{props.text}</Text>
      <View class="absolute left-[116] top-[2] w-[360] h-[40] bg-[#0f161d] overflow-hidden">
        <View class="absolute left-[360] top-0 h-[40]" style={{ translateX: -COLUMN * (frame() / FRAMES_PER_SAMPLE) }}>
          <Index each={samples()}>{(s) => (
            <View class="absolute top-0 w-[2] h-[40]" style={{ translateX: s().at * COLUMN }}>
              <View class="absolute left-0 w-[2] opacity-20" style={{ bgColor: props.color, insetT: HEIGHT - s().to, height: s().to + 2 }} />
              <View class="absolute left-0 w-[2]" style={{ bgColor: props.color, insetT: HEIGHT - Math.max(s().from, s().to), height: 2 + Math.abs(s().from - s().to) }} />
            </View>
          )}</Index>
        </View>
        <Show when={props.limit}>{(limit) => (
          <View class="absolute left-0 w-[360] h-[1] bg-[#ff5b5b] opacity-60" style={{ insetT: HEIGHT * (1 - limit() / props.max) }} />
        )}</Show>
      </View>
      <Text class="absolute left-[482] top-0 text-2xs text-[#8fa0b0]">{props.max}</Text>
      <Text class="absolute left-[482] top-[30] text-2xs text-[#8fa0b0]">0</Text>
    </View>
  );
}

export function Trends(props: { plant: Plant }) {
  const { level, inflow, pressure } = props.plant;
  return (
    <View class="absolute left-[512] top-0 w-[512] h-[144]">
      <Trend y={0} label="Pressure" text={`${pressure().toFixed(1)} bar`} value={pressure()} max={MAX.pressure} limit={PRESSURE_LIMIT} color={COLORS.pressure} />
      <Trend y={48} label="Flow in" text={`${inflow().toFixed(0)} m³/h`} value={inflow()} max={MAX.flow} color={COLORS.flow} />
      <Trend y={96} label="Level" text={`${Math.round(level())}%`} value={level()} max={MAX.level} color={COLORS.level} />
    </View>
  );
}
