// Rows of one height in the fixed-width font, of which only the visible ones exist: what the tree, the console and the
// details of a node are made of.
import { createComputed, createEffect, createMemo, createSignal, For, Index, on, Show, untrack } from "solid-js";
import { Text, View } from "@pocketjs/framework/solid/components";
import type { PartScroll } from "../parts.ts";

export const PITCH = 17, CELL = 7, PAD = 4;
export interface Cell { x: number; text: string; color: string; underline?: boolean }
export interface GridRow { cells: Cell[]; /** behind the whole row */ ground?: string; /** a strip at the left edge */ edge?: string; /** behind some of the characters */ span?: { x: number; width: number; color: string }; swatch?: { x: number; color: string; line: string } }

const NOTHING: Cell = { x: 0, text: "", color: "#000000" };
/** A text in at most `room` characters, on one line. */
export const fit = (text: string, room: number) => { const line = text.replace(/\s*\n\s*/g, " "); return line.length <= room ? line : room < 2 ? "" : `${line.slice(0, room - 1)}…`; };

export type Scroll = ReturnType<typeof createScroll>;
export function createScroll(count: () => number, height: () => number, report?: (scroll: PartScroll) => void) {
  const [top, setTop] = createSignal(0), total = () => count() * PITCH + 2 * PAD, lowest = () => Math.max(0, total() - height());
  const scrollTo = (y: number) => setTop(Math.max(0, Math.min(lowest(), Math.round(y))));
  createComputed(on([count, height], () => { if (untrack(top) > lowest()) scrollTo(lowest()); }));
  createEffect(() => report?.({ top: top(), total: total(), view: height() }));
  return {
    top, count, height, scrollTo, atEnd: () => top() >= lowest() - PITCH / 2, toEnd: () => scrollTo(lowest()), by: (dy: number) => scrollTo(top() + dy),
    /** Moves only as far as it takes to have a row in view. */
    show(row: number) { const y = PAD + row * PITCH; if (y - PAD < top()) scrollTo(y - PAD); else if (y + PITCH + PAD > top() + height()) scrollTo(y + PITCH + PAD - height()); },
    /** The row at a height, also when there is none there. */
    at: (y: number) => Math.floor((y + top() - PAD) / PITCH),
  };
}

export function Grid(props: { scroll: Scroll; width: number; row: (index: number) => GridRow }) {
  const slots = createMemo(() => Math.ceil(props.scroll.height() / PITCH) + 1), first = createMemo(() => Math.max(0, Math.floor((props.scroll.top() - PAD) / PITCH))), all = createMemo(() => Array.from({ length: slots() }, (_, i) => i));
  function Row(p: { slot: number }) {
    // A row that leaves at one end comes back at the other.
    const index = createMemo(() => first() + ((((p.slot - first()) % slots()) + slots()) % slots())), row = createMemo<GridRow>(() => (index() < props.scroll.count() ? props.row(index()) : { cells: [] }));
    const cells = createMemo<Cell[]>((kept) => { const now = row().cells; return now.length >= kept.length ? now : [...now, ...Array<Cell>(kept.length - now.length).fill(NOTHING)]; }, []);
    return (
      <View class="absolute left-0 top-0 contain-strict" style={{ width: props.width, height: PITCH, translateY: PAD + index() * PITCH, bgColor: row().ground ?? "#00000000" }}>
        <Show when={row().edge}>{(edge) => <View class="absolute left-0 top-0 w-[3]" style={{ height: PITCH, bgColor: edge() }} />}</Show>
        <Show when={row().span}>{(span) => <View class="absolute top-0" style={{ insetL: span().x, width: span().width, height: PITCH, bgColor: span().color }} />}</Show>
        <Index each={cells()}>{(cell) => <Text class="absolute top-0 text-xs font-mono leading-[17]" style={{ insetL: cell().x, textColor: cell().color }}>{cell().text}</Text>}</Index>
        <Index each={row().cells.filter((c) => c.underline)}>{(cell) => <View class="absolute top-[15] h-[1]" style={{ insetL: cell().x, width: cell().text.length * CELL, bgColor: cell().color, opacity: 0.6 }} />}</Index>
        <Show when={row().swatch}>{(swatch) => <View class="absolute top-[4] w-[10] h-[10] rounded-sm" style={{ insetL: swatch().x, bgColor: swatch().color, borderColor: swatch().line, borderWidth: 1 }} />}</Show>
      </View>
    );
  }
  return <View class="absolute left-0 top-0" style={{ translateY: -props.scroll.top() }}><For each={all()}>{(slot) => <Row slot={slot} />}</For></View>;
}
