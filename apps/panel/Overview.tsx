import { For, createSignal } from "solid-js";
import { Image, Text, View } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { COLORS, MAX, PRESSURE_LIMIT, type Plant } from "./plant";

const START = 225, SWEEP = 270;

interface GaugeProps { x: number; label: string; unit: string; value: number; digits: number; max: number; limit?: number; color: string }

function Gauge(props: GaugeProps) {
  const sweep = (v: number) => Math.min(1, v / props.max) * SWEEP;
  /** The bead at the end of the arc. */
  const bead = () => {
    const a = ((START + sweep(props.value)) * Math.PI) / 180;
    return { translateX: 58.5 + 53.5 * Math.sin(a), translateY: 58.5 - 53.5 * Math.cos(a) };
  };
  const over = () => props.limit !== undefined && props.value > props.limit;
  return (
    <View class="absolute top-[6] w-[128] h-[128]" style={{ insetL: props.x }}>
      <View class="absolute left-[5] top-[5] w-[118] h-[118] bg-[#05080b] arc-start-[225] arc-sweep-[270] arc-width-[11]" />
      <View class="absolute left-[5] top-[5] w-[118] h-[118] bg-[#ff5b5b] arc-width-[11]"
        style={{ opacity: props.limit ? 0.35 : 0, arcStart: START + sweep(props.limit ?? 0), arcSweep: SWEEP - sweep(props.limit ?? 0) }} />
      <View class="absolute left-[5] top-[5] w-[118] h-[118] arc-start-[225] arc-width-[11]"
        style={{ bgColor: over() ? COLORS.alarm : props.color, arcSweep: Math.max(0.1, sweep(props.value)) }} />
      <Image src="gauge.svg" class="absolute left-0 top-0 w-[128] h-[128]" />
      <View class="absolute left-0 top-0 w-[11] h-[11] rounded-full bg-white" style={bead()} />
      <View class="absolute left-0 top-[38] w-[128] flex-col items-center">
        <Text class="text-4xl font-bold text-white">{props.value.toFixed(props.digits)}</Text>
        <Text class="text-xs text-[#8fa0b0]">{props.unit}</Text>
      </View>
      <View class="absolute left-0 top-[104] w-[128] flex-col items-center">
        <Text class="text-sm font-bold text-white">{props.label}</Text>
      </View>
    </View>
  );
}

/** A pipe with water moving to the right. `flow` is 0 to 1. */
function Pipe(props: { x: number; y: number; width: number; flow: number }) {
  const [phase, setPhase] = createSignal(0);
  onFrame(() => setPhase((p) => (p + props.flow * 1.4) % 12));
  return (
    <View class="absolute h-[8] bg-[#2a3743] overflow-hidden" style={{ insetL: props.x, insetT: props.y, width: props.width }}>
      <View class="absolute left-[-12] top-[2] flex-row gap-[5]" style={{ translateX: phase(), opacity: Math.min(1, props.flow * 6) }}>
        <For each={[0, 1, 2, 3, 4, 5]}>{() => <View class="w-[7] h-[4] rounded-[2] bg-[#4a94ec]" />}</For>
      </View>
    </View>
  );
}

function Pump(props: { y: number; name: string; turning: number }) {
  const [angle, setAngle] = createSignal(0);
  onFrame(() => setAngle((a) => (a + props.turning * 14) % 360));
  return (
    <View class="absolute left-0 w-[44] h-[44] rounded-full bg-[#2a3743]" style={{ insetT: props.y }}>
      <Image src="pump.svg" class="absolute left-[6] top-[6] w-[32] h-[32]" style={{ rotate: angle() }} />
      <Text class="absolute left-[14] top-[46] text-xs text-[#8fa0b0]">{props.name}</Text>
    </View>
  );
}

const TANK_HEIGHT = 112;

export function Overview(props: { plant: Plant }) {
  const { turning, level, inflow, outflow, pressure } = props.plant;
  const surface = () => 4 + TANK_HEIGHT * (1 - level() / 100);
  return (
    <View class="absolute left-0 top-0 w-[512] h-[144]">
      <Gauge x={16} label="Pressure" unit="bar" value={pressure()} digits={1} max={MAX.pressure} limit={PRESSURE_LIMIT} color={COLORS.pressure} />
      <Gauge x={158} label="Flow in" unit="m³/h" value={inflow()} digits={0} max={MAX.flow} color={COLORS.flow} />
      <View class="absolute left-[312] top-[6] w-[184] h-[132]">
        <Pipe x={40} y={18} width={52} flow={turning()[0]!} />
        <Pipe x={40} y={86} width={52} flow={turning()[1]!} />
        <Pipe x={160} y={106} width={24} flow={outflow() / 75} />
        <Pump y={0} name="P1" turning={turning()[0]!} />
        <Pump y={68} name="P2" turning={turning()[1]!} />
        <View class="absolute left-[88] top-0 w-[76] h-[120] rounded-[10] bg-[#05080b] border-2 border-[#3a4a58]">
          <View class="absolute left-[4] w-[68] rounded-[6] bg-gradient-to-b from-[#4a94ec] to-[#1d4f94]"
            style={{ insetT: surface(), height: (TANK_HEIGHT * level()) / 100 }} />
          <View class="absolute left-[4] top-[15] w-[10] h-[1] bg-[#ff5b5b]" />
          <View class="absolute left-[4] top-[105] w-[10] h-[1] bg-[#ff5b5b]" />
          <View class="absolute left-0 w-[76] flex-col items-center" style={{ insetT: surface() + (level() > 30 ? 6 : -28) }}>
            <Text class="text-xl font-bold text-white">{`${Math.round(level())}%`}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}
