// A box the theme paints, and text in the ink of the box it is in.
import { createContext, createMemo, Index, Show, useContext, type JSX } from "solid-js";
import { Text, View } from "@pocketjs/framework/solid/components";
import { REST, type Face, type Ink, type Paint, type Part as PartName, type PartState, type TextRole, type Tone } from "@pocketjs/framework/ui";
import type { NodeMirror } from "@pocketjs/framework/native-tree";
import { look } from "../themes/look.ts";
import { area, type Area } from "./input.ts";
import { layerStyle, padStyle, paintStyle } from "./paint.ts";
import type { StyleObject } from "./style.ts";
import { fit } from "./text.ts";

interface Around { ink(tone: Tone): string; role(): TextRole }
const Inside = createContext<Around>({ ink: (tone: Tone) => look().ui.color[tone === "plain" ? "text" : tone], role: () => "body" as const });
/** The colour of `tone` where the caller is drawn. */
export const useInk = () => useContext(Inside).ink;
const inkKey = (tone: Tone): keyof Ink => (tone === "plain" ? "text" : tone);

/** Text and marks inside it take `ink`. */
export function InkOn(p: { ink: Partial<Ink> | undefined; role?: TextRole; children: JSX.Element }) {
  const outer = useContext(Inside);
  return <Inside.Provider value={{ ink: (tone) => p.ink?.[inkKey(tone)] ?? outer.ink(tone), role: () => p.role ?? outer.role() }}>{p.children}</Inside.Provider>;
}

export interface PartProps {
  part: PartName;
  state?: Partial<PartState>;
  /** in place of what the theme says */
  paint?: Paint;
  /** needed by the layers that are a share of the height */
  height?: number;
  /** layout only: flex-row items-center ... */
  class?: string;
  style?: StyleObject;
  /** the theme's own padding inside the part */
  padded?: boolean;
  area?: Area;
  node?: (node: NodeMirror) => void;
  children?: JSX.Element;
}
export function Part(p: PartProps) {
  const paint = createMemo(() => p.paint ?? look().ui.paint(p.part, p.state ? { ...REST, ...p.state } : REST));
  const size = (): StyleObject => (p.height === undefined ? {} : { height: p.height });
  return (
    <View class={p.class} style={{ ...paintStyle(paint()), ...size(), ...(p.padded ? padStyle(paint().pad) : {}), ...p.style }} ref={(n) => { if (p.area) area(p.area)(n); p.node?.(n); }}>
      <Index each={paint().under ?? []}>{(layer) => <View style={layerStyle(layer(), p.height ?? 0)} />}</Index>
      <InkOn ink={paint().ink} role={paint().text}>{p.children}</InkOn>
    </View>
  );
}

interface LabelProps { children: string; role?: TextRole; face?: Face; tone?: Tone; color?: string; /** cut to this width, with dots */ width?: number; style?: StyleObject; shadow?: string }
export function Label(p: LabelProps) {
  const around = useContext(Inside), face = () => p.face ?? look().ui.face[p.role ?? around.role()];
  const text = () => (p.width === undefined ? p.children : fit(p.children, face().slot, p.width));
  const style = (): StyleObject => ({ fontSlot: face().slot, lineHeight: face().line, textColor: p.color ?? around.ink(p.tone ?? "plain"), hitPass: 1 });
  return (
    <Show when={p.shadow} fallback={<Text style={{ ...style(), ...p.style }}>{text()}</Text>}>
      <View style={{ hitPass: 1, ...p.style }}>
        <Text style={{ ...style(), posType: 1, insetL: 1, insetT: 1, textColor: p.shadow! }}>{text()}</Text>
        <Text style={style()}>{text()}</Text>
      </View>
    </Show>
  );
}
