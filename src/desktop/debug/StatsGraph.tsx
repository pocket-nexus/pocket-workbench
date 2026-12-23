// What a turn of the app costs, over the last 120 measurements. The scale starts at zero and holds the budget line; a click
// zooms to the measurements, which the scale then says.
import { createMemo, createSignal, Index, Show, untrack } from "solid-js";
import { Text, View } from "@pocketjs/framework/solid/components";
import type { PartHandle, PartProps } from "../parts.ts";
import { SAMPLES, type DebugClient } from "./client.ts";
import { CELL } from "./Grid.tsx";

export interface StatsGraphProps extends PartProps { client: DebugClient; /** guest turns a second the board asks for: a turn may take 1000 / hz */ hz: number }
/** Above the plot for the numbers · right of it for the scale */
const HEAD = 24, SCALE = 52, LEFT = 10, FOOT = 8;
const STEPS = [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
const ms = (n: number) => (n < 10 ? n.toFixed(2) : n.toFixed(1)), short = (n: number) => String(Math.round(n * 10) / 10);

export function StatsGraph(props: StatsGraphProps) {
  const [zoomed, setZoomed] = createSignal(false), [over, setOver] = createSignal<number>();
  const budget = () => 1000 / props.hz, samples = () => props.client.samples(), peak = createMemo(() => Math.max(0, ...samples().map((s) => s.ms)));
  /** The top of the scale. */
  const most = createMemo(() => { const least = Math.max(zoomed() ? 0 : budget(), peak()) * 1.05; return STEPS.find((s) => s >= least) ?? least; });
  // Whole pixels for every bar, so that all of them are the same.
  const bar = () => Math.max(1, Math.floor((props.width - LEFT - SCALE) / SAMPLES * 2) / 2), plotW = () => bar() * SAMPLES, plotH = () => props.height - HEAD - FOOT, y = (n: number) => HEAD + plotH() * (1 - n / most());
  const shown = () => { const i = over(), all = samples(); return i === undefined ? all.at(-1) : all[i - (SAMPLES - all.length)]; };
  const Label = (p: { x: number; y: number; text: string; color: string; right?: boolean }) => <Text class="absolute text-xs font-mono leading-[17]" style={{ insetL: p.right ? p.x - p.text.length * CELL : p.x, insetT: p.y, textColor: p.color }}>{p.text}</Text>;
  const Rule = (p: { y: number; color: string }) => <View class="absolute h-[1]" style={{ insetL: LEFT, insetT: Math.round(p.y), width: plotW(), bgColor: p.color }} />;

  const handle: PartHandle = {
    pointer(kind, x) { if (kind === "leave") setOver(); else if (kind === "hover") { const i = Math.floor((x - LEFT) / bar()); setOver(i >= SAMPLES - samples().length && i < SAMPLES ? i : undefined); } else if (kind === "down") setZoomed(!zoomed()); },
    cursor: () => "pointer",
  };
  untrack(() => props.handle?.(handle));
  return (
    <View class="absolute left-0 top-0 overflow-hidden contain-strict" style={{ width: props.width, height: props.height, bgColor: props.colors.ground }}>
      <Show when={shown()} fallback={<Label x={LEFT} y={4} text="No measurements yet" color={props.colors.muted} />}>{(s) => <>
        <Label x={LEFT} y={4} text={`${ms(s().ms)} ms`} color={props.colors.text} />
        <Label x={LEFT + 9 * CELL} y={4} text="a turn" color={props.colors.muted} />
        <Label x={LEFT + plotW()} y={4} text={`${s().fps} turns/s`} color={props.colors.muted} right />
      </>}</Show>
      <Rule y={HEAD} color={props.colors.currentLine} /><Label x={LEFT + plotW() + 6} y={HEAD - 8} text={`${short(most())} ms`} color={props.colors.gutterText} />
      <Index each={Array.from({ length: SAMPLES }, (_, i) => i)}>{(_, i) => {
        const value = createMemo(() => samples()[i - (SAMPLES - samples().length)]?.ms), height = () => (value() === undefined ? 0 : Math.max(1, Math.min(plotH(), plotH() * value()! / most())));
        return <View class="absolute" style={{ insetL: LEFT + i * bar(), insetT: HEAD + plotH() - height(), width: bar() > 2 ? bar() - 1 : bar(), height: height(), bgColor: (value() ?? 0) > budget() ? props.colors.error : props.colors.accent, opacity: over() === undefined || over() === i ? 1 : 0.45 }} />;
      }}</Index>
      <Rule y={HEAD + plotH()} color={props.colors.line} />
      <Show when={budget() <= most()} fallback={<Label x={LEFT + plotW() + 6} y={HEAD + 9} text="zoomed" color={props.colors.gutterText} />}>
        <Rule y={y(budget())} color={props.colors.warning} /><Label x={LEFT + 4} y={y(budget()) + 1} text={`${short(budget())} ms for a turn, ${props.hz} a second`} color={props.colors.muted} />
      </Show>
    </View>
  );
}
