import { createMemo, createSignal, For, Show } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import type { GlyphName } from "@pocketjs/framework/ui";
import { furthest, thumbOf, topAt } from "../lib/scroll.ts";
import type { PartScroll } from "../parts.ts";
import { look, metric } from "../themes/look.ts";
import { checker } from "./checker.ts";
import { Glyph } from "./Glyph.tsx";
import { area } from "./input.ts";
import { Part } from "./Part.tsx";
import type { StyleObject } from "./style.ts";

/** One press of an arrow, in pixels. */
const STEP = 17, LEAST = 20;

/** Vertical. Windows has an arrow at each end, a Mac both at the foot. */
export function ScrollBar(p: { scroll: PartScroll; height: number; to: (top: number) => void; style?: StyleObject }) {
  const w = () => metric().scrollbar, aqua = () => look().id === "aqua", arrow = () => (aqua() ? 17 : w()), head = () => (aqua() ? 0 : arrow()), track = () => p.height - 2 * arrow();
  const go = (top: number) => p.to(Math.min(furthest(p.scroll), Math.max(0, top)));
  const thumb = createMemo(() => thumbOf(p.scroll, track(), LEAST)), [held, hold] = createSignal(false);
  const inset = () => metric().thumbInset;
  const Arrow = (q: { y: number; name: GlyphName; by: number }) => {
    const [down, setDown] = createSignal(false);
    return (
      <Show when={aqua()} fallback={
        <Part part="scroll.button" state={{ pressed: down(), disabled: !thumb() }} height={arrow()} class="absolute left-0 items-center justify-center" style={{ insetT: q.y, width: w() }} area={{ pressed: setDown, repeat: () => go(p.scroll.top + q.by) }}><Glyph name={q.name} size={8} state={{ disabled: !thumb() }} /></Part>}>
        <View class="absolute left-0 items-center justify-center" style={{ insetT: q.y, width: w(), height: arrow(), bgColor: down() ? "#b8c8e0" : "#f4f4f4", borderColor: "#a9a9a9", borderWidth: 1 }} ref={area({ pressed: setDown, repeat: () => go(p.scroll.top + q.by) })}><Glyph name={q.name} size={7} color={thumb() ? "#303030" : "#b0b0b0"} /></View>
      </Show>
    );
  };
  return (
    <Part part="scroll.track" height={p.height} class="overflow-hidden" style={{ width: w(), ...p.style }}
      area={{ cursor: "default", repeat: () => {}, down: (e) => { const t = thumb(); if (!t || e.y < head()) return; const y = e.y - head(); go(p.scroll.top + (y < t.at ? -1 : 1) * (p.scroll.view - STEP)); } }}>
      <Show when={look().id === "classic"}><For each={[0, 256, 512]}>{(y) => <Image src={checker()} class="absolute left-0 w-[256] h-[256]" style={{ insetT: y, hitPass: 1 }} />}</For></Show>
      <Show when={thumb()}>
        <Part part="scroll.thumb" state={{ pressed: held() }} height={thumb()!.size - 2 * inset()} class="absolute items-center justify-center" style={{ insetL: inset() + (aqua() ? 1 : 0), insetT: head() + thumb()!.at + inset(), width: w() - 2 * inset() - (aqua() ? 1 : 0) }}
          area={{ pressed: hold, down: (e) => { const t = thumb()!, at = t.at; return { move: (q) => go(topAt(p.scroll, track(), t, at + q.sy - e.sy)) }; } }}>
          <Show when={look().id === "luna" && thumb()!.size > 24}><Glyph name="grip" size={8} /></Show>
        </Part>
      </Show>
      <Arrow y={aqua() ? p.height - 2 * arrow() : 0} name="up" by={-STEP} />
      <Arrow y={p.height - arrow()} name="down" by={STEP} />
    </Part>
  );
}
