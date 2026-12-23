import { createMemo, createSignal, Show, type JSX } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { REST } from "@pocketjs/framework/ui";
import type { IconName } from "../icon-names.ts";
import { look, metric, paint } from "../themes/look.ts";
import { Icon } from "./Icon.tsx";
import type { Area } from "./input.ts";
import { Label, Part } from "./Part.tsx";
import { sides } from "./paint.ts";
import type { StyleObject } from "./style.ts";

interface PressProps { press: () => void; disabled?: boolean; tip?: string }
/** Held, pointed at: what every button tells its paint. */
function useButton(p: PressProps) {
  const [held, hold] = createSignal(false), [over, setOver] = createSignal(false);
  const area: Area = { hover: setOver, pressed: hold, click: () => { if (!p.disabled) p.press(); }, tip: () => p.tip, cursor: "default" };
  return { area, pressed: () => held() && !p.disabled, hovered: () => over() && !p.disabled };
}

/** A push button. `main` is what Enter would do. */
export function Button(p: PressProps & { label: string; main?: boolean; width?: number; style?: StyleObject }) {
  const b = useButton(p), state = () => ({ pressed: b.pressed(), hovered: b.hovered(), disabled: !!p.disabled, variant: p.main ? "filled" : undefined });
  const art = createMemo(() => paint("button", { ...REST, ...state() })), pad = () => sides(art().pad), nudge = () => art().nudge ?? [0, 0];
  return (
    <Part part="button" paint={art()} height={metric().control} class="flex-row items-center justify-center" area={b.area}
      style={{ paddingL: pad()[3], paddingR: pad()[1], minW: p.width ?? metric().buttonMin, shrink: 0, ...p.style }}>
      <Label style={{ translateX: nudge()[0], translateY: nudge()[1] }}>{p.label}</Label>
    </Part>
  );
}

/** A button of a tool bar: a picture, with its name beside it when it is one of the main ones. */
export function Tool(p: PressProps & { icon: IconName; label?: string; on?: boolean; style?: StyleObject }) {
  const b = useButton(p), art = createMemo(() => look().tool({ pressed: b.pressed(), hovered: b.hovered(), on: !!p.on, disabled: !!p.disabled })), nudge = () => art().nudge ?? [0, 0], side = () => (look().shell === "dock" ? 10 : 5);
  return (
    <Part part="bar.button" paint={art()} height={look().bar - (look().id === "aqua" ? 12 : 6)} class="flex-row items-center justify-center" area={b.area} style={{ paddingL: side(), paddingR: side() + (p.label ? 2 : 0), shrink: 0, ...p.style }}>
      <Icon name={p.icon} size={16} faint={p.disabled} style={{ translateX: nudge()[0], translateY: nudge()[1] }} />
      <Show when={p.label}>{(label) => <Label style={{ marginL: 4, translateX: nudge()[0], translateY: nudge()[1] }}>{label()}</Label>}</Show>
    </Part>
  );
}
/** The line between groups of tools. */
export const ToolGap = () => (
  <View class="w-[10] flex-row justify-center" style={{ height: look().bar - 10, hitPass: 1, shrink: 0 }}>
    <Show when={look().id !== "aqua"}><View class="w-[1] h-full" style={{ bgColor: look().ui.color.line }} /><View class="w-[1] h-full bg-white" /></Show>
  </View>
);
/** The row of tools under a window's caption. */
export const ToolBar = (p: { children: JSX.Element }) => <Part part="bar" height={look().bar} class="absolute left-0 top-0 right-0 flex-row items-center" style={{ paddingL: look().id === "aqua" ? 10 : 4, paddingR: 6, gap: look().id === "aqua" ? 6 : 1 }}>{p.children}</Part>;
