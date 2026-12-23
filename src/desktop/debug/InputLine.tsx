// The foot of the console: a line of code for the running app, with those asked before. It edits as the code editor does.
import { createMemo, createSignal, Index, onCleanup, Show, untrack } from "solid-js";
import { after } from "@pocketjs/framework/clock";
import { getOps } from "@pocketjs/framework/host";
import { Text, View } from "@pocketjs/framework/solid/components";
import type { TextEvent } from "../../contract.ts";
import { Buffer } from "../code/buffer.ts";
import { actionOf, readKey } from "../code/keys.ts";
import { layoutRow } from "../code/rows.ts";
import type { PartColors } from "../parts.ts";
import { CELL, PITCH } from "./Grid.tsx";

export const INPUT_HEIGHT = PITCH + 8;
export interface InputLineProps { top: number; width: number; colors: PartColors; focused: boolean; onEnter: (code: string) => void; onCopy?: ((text: string) => void) | undefined; handle: (line: InputLineHandle) => void }
export interface InputLineHandle { key(event: TextEvent): boolean; /** `x` from the left edge */ press(x: number, clicks: number, extend: boolean): void; drag(x: number): void; empty(): boolean; wake(): void }
const LEFT = 8, TEXT = 22, TOP = 5, BLINK = 0.53, PAST = 50, /** the slot of the 12 px face with characters of one width */ MONO = 16;

export function InputLine(props: InputLineProps) {
  const [turn, setTurn] = createSignal(0), [lit, setLit] = createSignal(false); let line = new Buffer("input.ts", ""), stop: (() => void) | undefined;
  const blink = () => { setLit(!lit()); stop = after(BLINK, blink); };
  /** After every change: the line is drawn again and the caret shows. */
  const wake = () => { stop?.(); setLit(props.focused); if (props.focused) stop = after(BLINK, blink); setTurn(turn() + 1); }; onCleanup(() => stop?.());
  const put = (text: string) => { line = new Buffer("input.ts", text); line.select({ line: 0, col: text.length }); wake(); };

  const row = createMemo(() => (turn(), layoutRow(line.lines[0]!, line.syntax.line(0), CELL, (c) => getOps().measureText(c, MONO), false)));
  const caret = createMemo(() => row().x(line.head.col)), from = () => row().x(line.from.col), slide = createMemo(() => Math.max(0, caret() - (props.width - TEXT - 3 * CELL))), at = (x: number) => ({ line: 0, col: row().col(x - TEXT + slide()) });

  /** `back`: how far into the past the line on show is. What was being typed waits in `draft`. */
  let past: string[] = [], back = 0, draft = "";
  function recall(step: number) { const to = Math.max(0, Math.min(past.length, back + step)); if (to === back) return; if (!back) draft = line.text(); back = to; put(to ? past[past.length - to]! : draft); }
  function enter() { const code = line.text().trim(); if (!code) return; if (past.at(-1) !== code) past = [...past.slice(1 - PAST), code]; back = 0; put(""); props.onEnter(code); }

  function key(e: TextEvent): boolean {
    if (e.kind === "commit") { line.type(e.text.replace(/\s*\n\s*/g, " ")); wake(); return true; }
    if (e.kind !== "key" || !e.pressed) return false;
    const action = actionOf(readKey(e.key)); if (action === undefined) return false;
    if (typeof action === "object") {
      if ("erase" in action) line.erase(action.forward, action.erase);
      else switch (action.move) { case "up": recall(1); return true; case "down": recall(-1); return true; case "pageUp": case "pageDown": return false; default: line.move(action.move, action.extend); }
      wake(); return true;
    }
    switch (action) {
      case "newline": enter(); return true;
      case "copy": case "cut": if (!line.selected) return false; props.onCopy?.(line.selection); if (action === "cut") line.erase(true); break;
      case "selectAll": line.selectAll(); break; case "undo": line.undo(); break; case "redo": line.redo(); break;
      case "escape": if (!line.text()) return false; back = 0; put(""); break;
      default: return false;
    }
    wake(); return true;
  }
  untrack(() => props.handle({
    key, wake, empty: () => !line.text(), drag(x) { line.select(line.anchor, at(x)); wake(); },
    press(x, clicks, extend) { if (clicks > 2) line.selectAll(); else if (clicks === 2) { const word = line.wordAt(at(x), true); line.select(word.from, word.to); } else line.select(extend ? line.anchor : at(x), at(x)); wake(); },
  }));
  const Mono = (p: { x: number; text: string; color: string }) => <Text class="absolute top-[5] text-xs font-mono leading-[17]" style={{ insetL: p.x, textColor: p.color }}>{p.text}</Text>;
  return (
    <View class="absolute left-0 overflow-hidden contain-strict" style={{ insetT: props.top, width: props.width, height: INPUT_HEIGHT, bgColor: props.focused ? props.colors.ground : props.colors.gutter }}>
      <View class="absolute top-0 overflow-hidden contain-strict" style={{ insetL: TEXT - 2, width: props.width - TEXT, height: INPUT_HEIGHT }}>
        <View class="absolute top-0 left-[2]" style={{ translateX: -slide() }}>
          <View class="absolute" style={{ insetL: from(), insetT: TOP, width: row().x(line.to.col) - from(), height: PITCH, bgColor: props.colors.selection }} />
          <Index each={row().pieces}>{(p) => { const kind = () => p().kind; return <Mono x={p().x} text={p().text} color={kind() === "text" ? props.colors.text : props.colors.syntax[kind() as keyof PartColors["syntax"]]} />; }}</Index>
          <Show when={!row().width}><Mono x={0} text="Ask the running app: any JavaScript" color={props.colors.muted} /></Show>
          <View class="absolute w-[1.5]" style={{ insetL: caret(), insetT: TOP, height: PITCH - 2, bgColor: props.colors.caret, opacity: lit() ? 1 : 0 }} />
        </View>
      </View>
      <Mono x={LEFT} text="›" color={props.colors.accent} />
      <View class="absolute left-0 top-0 h-[1]" style={{ width: props.width, bgColor: props.colors.line }} />
    </View>
  );
}
