// A line to type into.
import { createEffect, createSignal, Show } from "solid-js";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { View } from "@pocketjs/framework/solid/components";
import { send } from "../bench.ts";
import { entry, pressed, selection, typed, type Entry } from "../lib/field.ts";
import { color, look, metric } from "../themes/look.ts";
import { type as giveKeys, type Win } from "../windows.ts";
import type { Typist } from "./keys.ts";
import { Label, Part } from "./Part.tsx";
import type { StyleObject } from "./style.ts";
import { widthOf } from "./text.ts";

const BLINK = 32, INSET = 6;
interface FieldProps { win: Win; width: number; value: string; change: (text: string) => void; hint?: string; /** it has the keyboard as soon as it is there */ first?: boolean; mono?: boolean; enter?: (text: string) => void; /** keys the line has no use for: arrows up and down, Escape */ key?: (name: string) => boolean | void; style?: StyleObject }
export function Field(p: FieldProps) {
  const [now, setNow] = createSignal<Entry>(entry(p.value)), [has, setHas] = createSignal(false), [lit, setLit] = createSignal(true); let frames = 0;
  createEffect(() => { if (p.value !== now().text) setNow(entry(p.value)); });
  onFrame(() => { if (has() && ++frames % BLINK === 0) setLit((on) => !on); });
  const face = () => look().ui.face[p.mono ? "mono" : "body"], x = (at: number) => widthOf(now().text.slice(0, at), face().slot), room = () => p.width - 2 * INSET;
  const left = () => Math.max(0, x(now().caret) - room() + 2);
  const set = (e: Entry) => { frames = 0; setLit(true); setNow(e); if (e.text !== p.value) p.change(e.text); };
  const at = (px: number) => { const text = now().text, want = px - INSET + left(); let i = 0; while (i < text.length && (x(i) + x(i + 1)) / 2 < want) i++; return i; };
  const typist: Typist = {
    focus: (on) => { setHas(on); setLit(true); frames = 0; },
    key(e) {
      if (e.kind === "commit") { set(typed(now(), e.text.replace(/[\r\n]+/g, " "))); return true; }
      if (e.kind !== "key" || !e.pressed) return false;
      if (e.key === "Enter" && p.enter) { p.enter(now().text); return true; }
      if (/^(Control|Meta)\+[cx]$/.test(e.key)) { const text = selection(now()); if (text) send({ t: "copy", text }); if (e.key.endsWith("x")) set(typed(now(), "")); return true; }
      const next = pressed(now(), e.key); if (next) set(next); return !!next || !!p.key?.(e.key);
    },
  };
  if (p.first) giveKeys(p.win, typist);
  const top = () => Math.floor((metric().control - face().line) / 2), a = () => Math.min(now().caret, now().anchor), z = () => Math.max(now().caret, now().anchor);
  return (
    <Part part="field" state={{ selected: has() }} height={metric().control} class="overflow-hidden" style={{ width: p.width, shrink: 0, ...p.style }} area={{ cursor: "text",
      down: (e) => { giveKeys(p.win, typist); const i = e.clicks > 1 ? now().text.length : at(e.x); set({ ...now(), caret: i, anchor: e.clicks > 1 ? 0 : e.shift ? now().anchor : i }); return { move: (q) => set({ ...now(), caret: at(q.x) }) }; } }}>
      <View class="absolute overflow-hidden" style={{ insetL: INSET - 1, insetR: INSET - 1, insetT: 0, height: metric().control, hitPass: 1 }}>
        <Show when={has() && a() !== z()}><View class="absolute" style={{ insetL: 1 + x(a()) - left(), width: x(z()) - x(a()), insetT: top(), height: face().line, bgColor: look().code.selection }} /></Show>
        <Show when={now().text} fallback={<Label color={color().faint} style={{ posType: 1, insetL: 1, insetT: top() }}>{p.hint ?? ""}</Label>}><Label face={face()} color={color().text} style={{ posType: 1, insetL: 1 - left(), insetT: top() }}>{now().text}</Label></Show>
        <View class="absolute w-[1]" style={{ insetL: 1 + x(now().caret) - left(), insetT: top(), height: face().line, bgColor: color().caret, opacity: has() && lit() ? 1 : 0 }} />
      </View>
    </Part>
  );
}
