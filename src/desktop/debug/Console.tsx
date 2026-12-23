// What the boards log, and a line to ask the running app something. Rows wrap; a place in a file is a link.
import { createComputed, createMemo, createSignal, on, Show, untrack } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import type { PartHandle, PartProps } from "../parts.ts";
import { CELL, createScroll, Grid, PITCH, type Cell, type GridRow } from "./Grid.tsx";
import { INPUT_HEIGHT, InputLine, type InputLineHandle } from "./InputLine.tsx";
import { wrap, type WrappedLine } from "./wrap.ts";

export interface ConsoleRow { board: string; level: "log" | "warn" | "error" | /** what was asked, and the answer */ "input" | "result"; text: string; /** of the board */ frame?: number; /** how often in a row */ count: number }
export interface ConsoleProps extends Omit<PartProps, "handle"> {
  /** Oldest first, a few thousand at most. A row that changes is a new object, and so is the list. */
  rows: readonly ConsoleRow[];
  /** a column with the board's name, when more than one board is on show */ boards?: boolean;
  /** `level`: that one and worse */
  filter?: { board?: string; level?: "log" | "warn" | "error"; text?: string };
  handle?: (part: ConsoleHandle) => void;
  onOpen?: (file: string, line: number, column: number) => void;
  /** with it there is a line for input */ onEval?: (code: string) => void;
  onCopy?: (text: string) => void; onClear?: () => void;
}
export interface ConsoleHandle extends PartHandle { /** copies what is selected; false when nothing is */ copy(): boolean; /** every row the filter lets through */ copyAll(): void; toEnd(): void }

/** One line on the screen: a part of a row, or the switch that shows and hides the rest of it. */
interface Piece extends WrappedLine { row: ConsoleRow; /** lines hidden behind it */ more?: number; less?: boolean }
interface Place { line: number; col: number }
interface Span { from: Place; to: Place }
/** A row of more lines than this is cut off until it is opened. */
const LINES = 6;
const LEFT = 8, SIGN = 14, NAME = 10;
const SIGNS: Record<ConsoleRow["level"], string> = { log: "", warn: "⚠", error: "✕", input: "›", result: "=" }, RANK = { log: 0, input: 0, result: 0, warn: 1, error: 2 };
const LINK = /([\w./-]+\.tsx?):(\d+)(?::(\d+))?/g;
const flat = (text: string) => text.replace(/\t/g, "  "), times = (row: ConsoleRow) => (row.count > 1 ? `×${row.count}` : ""), frame = (row: ConsoleRow) => (row.frame === undefined ? "" : `#${row.frame}`);
const longest = (texts: string[]) => texts.reduce((most, text) => Math.max(most, text.length), 0);

export function Console(props: ConsoleProps) {
  const [opened, setOpened] = createSignal<ReadonlySet<string>>(new Set()), [picked, setPicked] = createSignal<Span>(), [focused, setFocused] = createSignal(false); let input: InputLineHandle | undefined;
  const height = () => props.height - (props.onEval ? INPUT_HEIGHT : 0), textX = createMemo(() => LEFT + SIGN + (props.boards ? (Math.min(NAME, longest(props.rows.map((r) => r.board))) + 1) * CELL : 0));
  /** Characters in a line: the end of every row is kept free for how often and when. */
  const room = createMemo(() => Math.max(10, Math.floor((props.width - LEFT - textX()) / CELL) - 2 - longest(props.rows.map((r) => `${times(r)} ${frame(r)}`))));
  const wrapped = createMemo(() => (room(), new WeakMap<ConsoleRow, WrappedLine[]>())), linesOf = (row: ConsoleRow) => { let l = wrapped().get(row); if (!l) wrapped().set(row, (l = wrap(flat(row.text), room()))); return l; };
  const lines = createMemo(() => {
    const f = props.filter, text = f?.text?.toLowerCase(), all: Piece[] = [];
    for (const row of props.rows) {
      if ((f?.board && row.board !== f.board) || (f?.level && RANK[row.level] < RANK[f.level]) || (text && !row.text.toLowerCase().includes(text))) continue;
      const parts = linesOf(row), long = parts.length > LINES + 1, open = opened().has(row.text);
      for (const part of long && !open ? parts.slice(0, LINES) : parts) all.push({ row, ...part });
      if (long) all.push({ row, text: "", ...(open ? { at: row.text.length, less: true } : { at: parts[LINES]!.at, more: parts.length - LINES }) });
    }
    return all;
  });

  // New rows come into view while the end is in view.
  const scroll = createScroll(() => lines().length, height, (s) => props.onScroll?.(s)); let follow = true;
  const scrollTo = (y: number) => { scroll.scrollTo(y); follow = scroll.atEnd(); }, toEnd = () => { follow = true; scroll.toEnd(); };
  createComputed(on([lines, height], () => { if (follow) scroll.toEnd(); }));

  // ---- what is selected ----
  createComputed(on([() => props.rows[0], () => props.filter, room, opened], () => setPicked())); // the lines have other numbers now
  const span = createMemo<Span | undefined>(() => { const p = picked(); return p && (p.to.line - p.from.line || p.to.col - p.from.col) < 0 ? { from: p.to, to: p.from } : p; });
  /** The text of the rows, not of the lines they wrap to. A selection that ends on the switch has what it hides too. */
  const selection = () => {
    const s = span(), all = lines(); if (!s || !all.length) return ""; const from = all[s.from.line]!, to = all[s.to.line]!, rows = [...new Set(all.slice(s.from.line, s.to.line + 1).map((p) => p.row))];
    return rows.map((row) => flat(row.text).slice(row === from.row ? from.at + s.from.col : 0, row === to.row && !to.more ? to.at + s.to.col : undefined)).join("\n");
  };
  const wholeLines = (from: number, to: number): Span => ({ from: { line: from, col: 0 }, to: { line: to, col: lines()[to]!.text.length } });
  const wholeRow = (line: number) => { const all = lines(), { row } = all[line]!; let from = line, to = line; while (all[from - 1]?.row === row) from--; while (all[to + 1]?.row === row) to++; return wholeLines(from, to); };
  const word = ({ line, col }: Place): Span => { const { text } = lines()[line]!, part = /[\w$]/; let from = col, to = col; while (part.test(text[from - 1] ?? "")) from--; while (part.test(text[to] ?? "")) to++; return { from: { line, col: from }, to: { line, col: to } }; };

  const draw = (index: number): GridRow => {
    const p = lines()[index]!, { row } = p, c = props.colors, alarm = row.level === "error" ? c.error : row.level === "warn" ? c.warning : undefined, ink = alarm ?? (row.level === "result" ? c.syntax.number : c.text), cells: Cell[] = [];
    if (!p.at) {
      const end = props.width - LEFT - frame(row).length * CELL; cells.push({ x: LEFT, text: SIGNS[row.level], color: row.level === "input" ? c.accent : ink }, { x: end, text: frame(row), color: c.gutterText }, { x: end - (times(row).length + 1) * CELL, text: times(row), color: c.accent });
      if (props.boards) cells.push({ x: LEFT + SIGN, text: row.board.slice(0, NAME), color: c.muted });
    }
    const add = (from: number, text: string, link: boolean) => { if (text) cells.push({ x: textX() + from * CELL, text, color: link ? c.accent : ink, underline: link }); }; let at = 0;
    for (const m of p.text.matchAll(LINK)) { add(at, p.text.slice(at, m.index), false); add(m.index, m[0], true); at = m.index + m[0].length; } add(at, p.text.slice(at), false);
    if (p.more || p.less) cells.push({ x: textX(), text: p.less ? "▾ less" : `▸ ${p.more} more lines`, color: c.accent });
    const s = span(), inside = s && index >= s.from.line && index <= s.to.line, from = inside && index === s.from.line ? s.from.col : 0, to = !inside ? 0 : index === s.to.line ? s.to.col : p.text.length + 1;
    return { cells, ...(alarm && { ground: `${alarm}14`, edge: alarm }), ...(to > from && { span: { x: textX() + from * CELL, width: (to - from) * CELL, color: c.selection } }) };
  };

  // ---- input ----
  const pieceAt = (y: number) => (y < height() ? lines()[scroll.at(y)] : undefined), colAt = (x: number) => (x - textX()) / CELL;
  const place = (x: number, y: number): Place => { const line = Math.max(0, Math.min(lines().length - 1, scroll.at(y))); return { line, col: Math.max(0, Math.min(lines()[line]!.text.length, Math.round(colAt(x)))) }; };
  const linkAt = (x: number, y: number) => (props.onOpen ? [...(pieceAt(y)?.text ?? "").matchAll(LINK)].find((m) => colAt(x) >= m.index && colAt(x) < m.index + m[0].length) : undefined);
  function press(x: number, y: number, clicks: number, extend: boolean) {
    const p = pieceAt(y), link = linkAt(x, y); held = undefined; if (!p) { setPicked(); return; }
    if (link) { props.onOpen!(link[1]!, Number(link[2]), Number(link[3] ?? 1)); return; }
    if (p.more || p.less) { const next = new Set(opened()); if (p.more) next.add(p.row.text); else next.delete(p.row.text); follow = false; setOpened(next); return; }
    held = "rows"; const at = place(x, y), last = picked(); setPicked(clicks > 2 ? wholeRow(at.line) : clicks === 2 ? word(at) : { from: extend && last ? last.from : at, to: at });
  }
  /** What the button went down on. */
  let held: "rows" | "input" | undefined;
  const handle: ConsoleHandle = {
    key(e) {
      if (e.kind === "commit") setPicked();
      if (e.kind === "key" && e.pressed) switch (e.key.replace(/^(Control|Meta)\+/, "Mod+")) {
        case "PageUp": scrollTo(scroll.top() - height() + PITCH); return true; case "PageDown": scrollTo(scroll.top() + height() - PITCH); return true;
        case "Mod+c": if (handle.copy()) return true; break; case "Escape": if (selection()) { setPicked(); return true; } break;
        // The rows, after a click on them or when there is nothing else to select.
        case "Mod+a": if (lines().length && (picked() || !input || input.empty())) { setPicked(wholeLines(0, lines().length - 1)); return true; } break;
        case "Mod+l": case "Mod+k": if (props.onClear) { props.onClear(); return true; } break;
      }
      return input?.key(e) ?? false;
    },
    pointer(kind, x, y, { clicks, shift, right }) {
      if (kind === "up" || kind === "leave") held = undefined;
      else if (kind === "down" && !right) { if (y < height()) press(x, y, clicks, shift); else { held = "input"; setPicked(); input?.press(x, clicks, shift); } }
      else if (kind === "move" && held === "input") input?.drag(x);
      else if (kind === "move" && held === "rows") { if (y < 0 || y > height()) scrollTo(scroll.top() + (y < 0 ? -PITCH : PITCH)); const from = picked()?.from; if (from) setPicked({ from, to: place(x, Math.max(0, Math.min(height() - 1, y))) }); }
    },
    wheel: (_, dy) => scrollTo(scroll.top() + dy), scrollTo, toEnd, focus(on) { setFocused(on); input?.wake(); },
    cursor(x, y) { const p = pieceAt(y); return y >= height() ? "text" : p?.more || p?.less || linkAt(x, y) ? "pointer" : p ? "text" : "default"; },
    copy() { const text = selection(); if (text) props.onCopy?.(text); return !!text; }, copyAll: () => props.onCopy?.([...new Set(lines().map((p) => p.row))].map((r) => r.text).join("\n")),
  };
  untrack(() => props.handle?.(handle));
  return (
    <View class="absolute left-0 top-0 overflow-hidden contain-strict" style={{ width: props.width, height: props.height, bgColor: props.colors.ground }}>
      <View class="absolute left-0 top-0 overflow-hidden contain-strict" style={{ width: props.width, height: height() }}><Grid scroll={scroll} width={props.width} row={draw} /></View>
      <Show when={props.onEval}><InputLine top={height()} width={props.width} colors={props.colors} focused={focused()} onEnter={(code) => { toEnd(); props.onEval!(code); }} onCopy={props.onCopy} handle={(line) => { input = line; }} /></Show>
    </View>
  );
}
