// A column of rows higher than its place, with the theme's scroll bar.
import { createEffect, createSignal, Show, untrack, type JSX } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { furthest } from "../lib/scroll.ts";
import { metric } from "../themes/look.ts";
import { area, shifted } from "./input.ts";
import { ScrollBar } from "./ScrollBar.tsx";

export interface ScrollHandle { reveal(y: number, h: number): void }
export function Scroll(p: { width: number; height: number; /** height of what is inside */ total: number; handle?: (h: ScrollHandle) => void; /** the bar is there even when everything fits */ always?: boolean; children: (width: () => number) => JSX.Element }) {
  const [top, setTop] = createSignal(0), state = () => ({ top: top(), total: p.total, view: p.height });
  const go = (y: number) => setTop(Math.round(Math.min(furthest(state()), Math.max(0, y))));
  createEffect(() => { if (top() > furthest(state())) go(top()); });
  const bar = () => p.always || p.total > p.height, inner = () => p.width - (bar() ? metric().scrollbar : 0);
  p.handle?.({ reveal(y, h) { if (y < top()) go(y); else if (y + h > top() + p.height) go(y + h - p.height); } });
  return (
    <View class="absolute left-0 top-0 overflow-hidden" style={{ width: p.width, height: p.height }} ref={area({ wheel: (_, dy) => { const before = top(); go(top() + dy); return top() !== before; } })}>
      <View class="absolute left-0 top-0" style={{ width: inner(), height: Math.max(p.total, p.height), translateY: -top() }} ref={(n) => shifted(n, () => [0, -top()])}>{untrack(() => p.children(inner))}</View>
      <Show when={bar()}><ScrollBar scroll={state()} height={p.height} to={go} style={{ posType: 1, insetR: 0, insetT: 0 }} /></Show>
    </View>
  );
}
