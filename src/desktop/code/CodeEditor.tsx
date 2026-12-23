// The code editor. Only the visible rows exist as nodes, and a row that scrolls out at one end comes back at the other with
// another line in it, so the length of a file costs nothing.
import { batch, createComputed, createEffect, createMemo, createSignal, For, Index, on, onCleanup, Show, untrack, type Signal } from "solid-js";
import { after } from "@pocketjs/framework/clock";
import { getOps } from "@pocketjs/framework/host";
import { Text, View } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import type { Diagnostic } from "../../contract.ts";
import type { PartHandle, PartProps } from "../parts.ts";
import { before, Buffer, same, type Pos, type Range } from "./buffer.ts";
import { actionOf, readKey, type Action, type Command } from "./keys.ts";
import { NoteBox, Palette, paletteAt, PALETTE_H, PALETTE_W, type Note } from "./Popups.tsx";
import { layoutRow, numberAt, stepNumber, type NumberLiteral, type Piece, type Row } from "./rows.ts";
import type { Line } from "./tokens.ts";

export interface CodeEditorProps extends Omit<PartProps, "handle"> {
  /** Names the text: caret, scroll position and undo of a file come back with it. The extension picks the language. */
  file: string;
  /** Read when `file` or `version` changes, not after each edit. */
  text: string; version?: number;
  readOnly?: boolean; /** height of the font in pixels */ size?: 12 | 14;
  /** those of this file; an edit moves them along, and one in the marked line takes the mark away */
  diagnostics?: Diagnostic[];
  handle?: (part: CodeHandle) => void;
  onChange?: (text: string) => void;
  /** 1-based, and how many characters are selected */
  onCursor?: (line: number, column: number, selected: number) => void;
  onSave?: () => void;
  onCopy?: (text: string) => void;
}
export interface CodeHandle extends PartHandle {
  /** 1-based, as in a diagnostic */
  reveal(line: number, column?: number): void;
  /** Selects the next match (the first one at or after the caret) and marks all of them; "" takes the marks away. */
  find(text: string, backwards?: boolean): { index: number; count: number };
  /** what a menu offers; false when it did nothing */
  run(command: Command): boolean;
  text(): string;
  /** where an input method opens its window */
  caret(): { x: number; y: number; height: number };
}

/** Above the first line and below the last · from the gutter to the text · room for a mark in the gutter · from the numbers to the text's ground */
const PAD = 4, MARGIN = 8, MARK = 16, GAP = 8;
const BLINK = 0.53, /** pixels a dragged number needs for a step */ TWEAK = 4, WHEEL = 12;
const EMPTY: Row = { pieces: [], swatches: [], width: 0, x: () => 0, col: () => 0 }, NOTHING: Piece = { x: 0, text: "", kind: "text" };
const CLEAR = "#00000000";
interface Mark { line: number; column: number; message: string; tone: "error" | "warning" }
interface Span { x: number; width: number }
const sameSpan = (a: Span, b: Span) => a.x === b.x && a.width === b.width;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

export function CodeEditor(props: CodeEditorProps) {
  const large = () => props.size === 14, slot = () => (large() ? 17 : 16), pitch = () => (large() ? 20 : 17), cell = createMemo(() => getOps().measureText("0", slot()));

  // ---- the open file ----
  const files = new Map<string, { buffer: Buffer; top: number; left: number }>();
  const [buffer, setBuffer] = createSignal(untrack(() => new Buffer(props.file, props.text)));
  const [version, setVersion] = createSignal(0), [head, setHead] = createSignal<Pos>({ line: 0, col: 0 }, { equals: same }), [anchor, setAnchor] = createSignal<Pos>({ line: 0, col: 0 }, { equals: same });
  const [top, setTop] = createSignal(0), [left, setLeft] = createSignal(0), [marks, setMarks] = createSignal<Mark[]>([]), [query, setQuery] = createSignal("");
  const [preedit, setPreedit] = createSignal<{ text: string; caret: number }>(), [palette, setPalette] = createSignal<{ line: number; start: number; hex: string }>(), [over, setOver] = createSignal<string>();
  const [note, setNote] = createSignal<Note>(), [hot, setHot] = createSignal<NumberLiteral & { line: number }>();
  const [focused, setFocused] = createSignal(false), [lit, setLit] = createSignal(false);
  createComputed(() => { buffer().readOnly = !!props.readOnly; });
  createComputed(() => setMarks((props.diagnostics ?? []).filter((d) => d.line > 0).map((d) => ({ line: d.line - 1, column: d.column - 1, message: d.message, tone: d.severity }))));

  // ---- the lines on show ----
  /** The line each row holds, as it is and as the rows know it. A row keeps its line while it moves, so a new line in the middle draws one row. */
  const held: number[] = [], rows: Signal<number>[] = [];
  const showFrom = (y: number) => batch(() => {
    setTop(clamp(Math.round(y), 0, lowest())); const from = first(), n = count(), missing = new Set(Array.from({ length: n }, (_, i) => from + i)), free: number[] = [];
    for (let i = 0; i < n; i++) if (held[i] === undefined || !missing.delete(held[i]!)) free.push(i);
    for (const line of missing) held[free.pop()!] = line;
    for (let i = 0; i < n; i++) if (rows[i]) rows[i]![1](held[i]!); else rows[i] = createSignal(held[i]!);
  });

  // ---- geometry ----
  const count = createMemo(() => Math.ceil(props.height / pitch()) + 1), first = createMemo(() => Math.max(0, Math.floor((top() - PAD) / pitch()))), slots = createMemo(() => Array.from({ length: count() }, (_, i) => i));
  const lines = createMemo(() => (version(), buffer().lines.length)), total = () => lines() * pitch() + 2 * PAD, lowest = () => Math.max(0, total() - props.height);
  const gutter = createMemo(() => MARK + Math.max(2, String(lines()).length) * cell() + GAP), textX = () => gutter() + MARGIN;
  createComputed(on(() => [props.file, props.version] as const, ([file], last) => batch(() => {
    if (last) files.set(last[0], { buffer: buffer(), top: top(), left: left() });
    let open = files.get(file); if (!open || open.buffer.text() !== props.text.replace(/\r\n?/g, "\n")) open = { buffer: new Buffer(file, props.text), top: last?.[0] === file ? top() : 0, left: 0 };
    const { buffer: b } = open; if (last?.[0] === file) b.select(buffer().head);
    b.edited = (line, removed, added) => {
      if (marks().length) setMarks((all) => all.flatMap((m) => (m.line < line ? m : m.line < line + removed ? [] : { ...m, line: m.line + added - removed })));
      if (added !== removed) held.forEach((at, i) => { if (at >= line + removed) held[i] = at + added - removed; });
    };
    setBuffer(b); setVersion(b.version); setHead(b.head); setAnchor(b.anchor); setLeft(open.left); setPreedit(); setPalette(); setNote(); setHot(); showFrom(open.top);
  })));
  createComputed(on([count, pitch, () => props.height], () => showFrom(top()), { defer: true }));
  createEffect(() => props.onScroll?.({ top: top(), total: total(), view: props.height }));
  const layouts = createMemo(() => (cell(), new WeakMap<Line, Row>())), measure = (c: string) => getOps().measureText(c, slot());
  /** What a line looks like, with the text an input method is composing. */
  const row = (line: number): Row => {
    version(); const b = buffer(), p = preedit(); if (line < 0 || line >= b.lines.length) return EMPTY; // the room above the first line is no line
    if (p && head().line === line) { const { col } = head(), text = b.lines[line]!.slice(0, col) + p.text + b.lines[line]!.slice(col); return layoutRow(text, b.syntax.read(text, b.syntax.start(line)), cell(), measure); }
    const read = b.syntax.line(line); let r = layouts().get(read); if (!r) layouts().set(read, (r = layoutRow(b.lines[line]!, read, cell(), measure))); return r;
  };
  const lineY = (line: number) => PAD + line * pitch(), caretX = createMemo(() => row(head().line).x(head().col + (preedit()?.caret ?? 0)));
  const place = (x: number, y: number, under = false): Pos => { const line = Math.floor((y + top() - PAD) / pitch()), at = clamp(line, 0, lines() - 1); return { line: at, col: line > at ? buffer().lines[at]!.length : row(at).col(x - textX() + left(), under) }; };

  // ---- scrolling ----
  const scrollTo = (y: number) => { showFrom(y); if (palette()) setPalette(); if (note()) setNote(); };
  const follow = () => {
    const y = lineY(head().line), x = caretX(), room = props.width - textX() - MARGIN;
    if (y - PAD < top()) showFrom(y - PAD); else if (y + pitch() + PAD > top() + props.height) showFrom(y + pitch() + PAD - props.height);
    if (x < left() + cell()) setLeft(Math.max(0, x - 6 * cell())); else if (x > left() + room) setLeft(x - room + 6 * cell());
  };
  const widest = () => { let most = 0; for (let i = first(); i < Math.min(lines(), first() + count()); i++) most = Math.max(most, row(i).width); return Math.max(0, most + 4 * cell() - (props.width - textX())); };

  // ---- after every action ----
  let stopBlink: (() => void) | undefined;
  const wake = () => { stopBlink?.(); setLit(focused()); if (focused()) stopBlink = after(BLINK, blink); }, blink = () => { setLit(!lit()); stopBlink = after(BLINK, blink); };
  onCleanup(() => stopBlink?.());
  const sync = (show = true) => {
    const b = buffer(), changed = b.version !== version(), moved = !same(b.head, head()) || !same(b.anchor, anchor());
    batch(() => { setVersion(b.version); setHead(b.head); setAnchor(b.anchor); setNote(); if (changed) { setHot(); showFrom(top()); } });
    if (show) follow(); wake();
    if (changed) props.onChange?.(b.text()); if (changed || moved) props.onCursor?.(b.head.line + 1, b.head.col + 1, b.selected ? b.selection.length : 0);
  };

  // ---- keys ----
  const EDITS = new Set<Command>(["undo", "redo", "comment", "indent", "outdent", "moveUp", "moveDown", "copyUp", "copyDown", "deleteLine", "newline"]);
  const act = (action: Action): boolean => {
    const b = buffer(); if (props.readOnly && (typeof action === "string" ? EDITS.has(action) : "erase" in action)) return false;
    if (typeof action !== "string") {
      if ("erase" in action) b.erase(action.forward, action.erase);
      else if (action.move === "pageUp" || action.move === "pageDown") { const page = Math.max(1, Math.floor(props.height / pitch()) - 1), down = action.move === "pageDown"; scrollTo(top() + (down ? page : -page) * pitch()); b.move(down ? "down" : "up", action.extend, page); }
      else b.move(action.move, action.extend);
      setPalette(); sync(); return true;
    }
    switch (action) {
      case "undo": b.undo(); break; case "redo": b.redo(); break; case "comment": b.toggleComment(); break; case "newline": b.newline(); break;
      case "indent": b.indent(); break; case "outdent": b.outdent(); break; case "moveUp": case "moveDown": b.moveLines(action === "moveDown"); break;
      case "copyUp": case "copyDown": b.duplicateLines(action === "copyDown"); break; case "deleteLine": b.deleteLines(); break;
      case "selectAll": b.selectAll(); sync(false); return true;
      case "selectLine": b.select({ line: b.from.line, col: 0 }, { line: b.to.line + 1, col: 0 }); break;
      case "selectWord": if (b.selected) b.find(b.selection); else { const word = b.wordAt(b.head, true); b.select(word.from, word.to); } break;
      case "copy": case "cut": {
        // Without a selection the whole line is meant.
        const line = b.head.line, whole = !b.selected; props.onCopy?.(whole ? `${b.lines[line]}\n` : b.selection); if (action === "copy" || props.readOnly) return true;
        if (whole) b.deleteLines(); else b.erase(true); break;
      }
      case "findNext": case "findPrevious": { const text = query() || (b.selection.includes("\n") ? "" : b.selection); if (!text) return false; b.find(text, action === "findPrevious"); break; }
      case "save": if (!props.onSave) return false; b.seal(); props.onSave(); return true;
      case "scrollUp": case "scrollDown": scrollTo(top() + (action === "scrollDown" ? pitch() : -pitch())); return true;
      case "escape": if (palette()) setPalette(); else if (query()) setQuery(""); else if (b.selected) b.select(b.head); else return false; sync(false); return true;
    }
    setPalette(); sync(); return true;
  };
  let shift = false, alt = false;

  // ---- pointer ----
  let last = { x: -1, y: -1 }, grain: "char" | "word" | "line" = "char", from: Range | undefined, tweak: { line: number; number: NumberLiteral; text: string; x: number; length: number } | undefined, wheel = 0;
  const grown = (p: Pos): Range => (grain === "char" ? { from: p, to: p } : grain === "word" ? buffer().wordAt(p) : { from: { line: p.line, col: 0 }, to: { line: p.line + 1, col: 0 } });
  const drag = (x: number, y: number) => { if (!from) return; const at = grown(place(x, y, grain === "word")); if (before(at.from, from.from)) buffer().select(from.to, at.from); else buffer().select(from.from, before(at.to, from.to) ? from.to : at.to); sync(false); };
  /** Beyond an edge the text comes along, faster the further out. */
  onFrame(() => {
    if (!from) return; const { x, y } = last, dy = y < 0 ? y : Math.max(0, y - props.height), dx = grain === "line" ? 0 : x < gutter() ? x - gutter() : Math.max(0, x - props.width); if (!dy && (!dx || (dx < 0 && !left()))) return;
    showFrom(top() + dy / 4); setLeft(clamp(Math.round(left() + dx / 4), 0, Math.max(left(), widest()))); drag(clamp(x, gutter(), props.width), clamp(y, 0, props.height - 1));
  });
  const setNumber = (line: number, n: NumberLiteral, text: string, length: number, steps: number) => { const value = stepNumber(text, n, steps); buffer().replace({ from: { line, col: n.start }, to: { line, col: n.start + length } }, value, "number"); sync(false); setHot({ ...n, end: n.start + value.length, line }); return value.length; };
  const number = (x: number, y: number) => { if (props.readOnly || x < gutter()) return undefined; const at = place(x, y, true), n = numberAt(buffer().lines[at.line]!, at.col); return n && { ...n, line: at.line }; };
  const swatch = (x: number, y: number) => { if (props.readOnly || x < gutter()) return undefined; const at = place(x, y, true), px = x - textX() + left(), s = row(at.line).swatches.find((c) => px >= c.x - 1 && px < c.x + 2 * cell()); return s && { line: at.line, start: s.start, hex: s.hex }; };
  const paletteAtLine = () => { const p = palette()!, y = lineY(p.line) - top(), below = y + pitch() + 3; return { x: clamp(row(p.line).x(p.start) - 2 * cell() - 8 + textX() - left(), 4, Math.max(4, props.width - PALETTE_W - 4)), y: below + PALETTE_H < props.height ? below : y - PALETTE_H - 3 }; };
  const inPalette = (x: number, y: number) => { if (!palette()) return undefined; const p = paletteAtLine(); return x >= p.x && x < p.x + PALETTE_W && y >= p.y && y < p.y + PALETTE_H ? { x: x - p.x, y: y - p.y } : undefined; };
  const paint = (color: string) => { const p = palette()!, hex = color + (p.hex.length === 9 ? p.hex.slice(7) : ""); buffer().replace({ from: { line: p.line, col: p.start }, to: { line: p.line, col: p.start + p.hex.length } }, hex); setPalette({ ...p, hex }); sync(false); };
  /** The marked part of a line: the class that is wrong, the string or word at the column, or all of it. */
  const marked = (m: Mark): { start: number; end: number } => {
    const text = buffer().lines[m.line] ?? "", all = { start: text.length - text.trimStart().length, end: Math.max(text.trimEnd().length, 1) }; if (m.column < 0) return all;
    const name = /^Unknown class (\S+?)[,:] /.exec(m.message)?.[1], at = name ? text.indexOf(name, m.column) : -1; if (at >= 0) return { start: at, end: at + name!.length };
    const token = buffer().syntax.line(m.line).tokens.find((t) => t.start <= m.column && t.end > m.column); if (token?.kind === "string") return token;
    const word = buffer().wordAt({ line: m.line, col: Math.min(m.column, text.length) }); return word.to.col > word.from.col ? { start: word.from.col, end: word.to.col } : all;
  };
  const explain = (x: number, y: number) => {
    const line = Math.floor((y + top() - PAD) / pitch()), px = x - textX() + left(), r = row(line), inGutter = x < gutter();
    const m = marks().find((k) => k.line === line && (inGutter || (px >= r.x(marked(k).start) && px <= r.x(marked(k).end)))); if (!m) { if (note()) setNote(); return; }
    const w = getOps().measureText(m.message, 16), at = inGutter ? MARGIN : clamp(textX() - left() + r.x(marked(m).start), MARGIN, Math.max(MARGIN, props.width - Math.min(w, 400) - 26)), room = Math.min(400, props.width - at - 26), rows = w > room ? (getOps().wrapText?.(m.message, 16, room).length ?? 1) + 1 : 1;
    const y0 = lineY(line) - top(), above = y0 + pitch() + rows * 16 + 16 > props.height && y0 > rows * 16 + 16;
    if (note()?.text !== m.message || note()?.x !== at) setNote({ x: at, y: above ? y0 - 2 : y0 + pitch() + 3, above, width: Math.min(w, room) + 18, wrap: w > room, text: m.message, tone: m.tone });
  };
  const hover = () => { const { x, y } = last; setOver(((p) => p && paletteAt(p.x, p.y))(inPalette(x, y))); if (!palette()) explain(x, y); const n = alt ? number(x, y) : undefined; if (n?.start !== hot()?.start || n?.line !== hot()?.line) setHot(n); };

  const handle: CodeHandle = {
    key(event) {
      const b = buffer();
      if (event.kind === "commit") { if (props.readOnly) return false; setPreedit(); setPalette(); b.type(event.text); sync(); return true; }
      if (event.kind === "composition") { if (props.readOnly) return false; if (b.selected) { b.erase(true); sync(); } setPreedit(event.text ? { text: event.text, caret: event.selectionEnd } : undefined); follow(); wake(); return true; }
      if (event.kind === "compositionEnd") { setPreedit(); return true; }
      const key = readKey(event.key, shift);
      if (key.name === "Shift") shift = event.pressed;
      if (key.name === "Alt") { alt = event.pressed; if (last.x >= 0) hover(); }
      if (!event.pressed || preedit()) return false;
      const action = actionOf(key); return action !== undefined && act(action);
    },
    pointer(kind, x, y, press) {
      last = { x, y }; const b = buffer();
      if (kind === "leave") { last = { x: -1, y: -1 }; setNote(); setHot(); setOver(); return; }
      if (kind === "up") { from = undefined; if (tweak) { b.seal(); hover(); } tweak = undefined; return; }
      if (kind === "hover") { hover(); return; }
      if (kind === "move") {
        if (tweak) { tweak.length = setNumber(tweak.line, tweak.number, tweak.text, tweak.length, Math.round((x - tweak.x) / TWEAK) * (press.shift ? 10 : 1)); return; }
        if (from) drag(clamp(x, gutter(), Math.max(gutter(), props.width)), clamp(y, 0, props.height - 1)); return;
      }
      const inside = inPalette(x, y); if (inside) { const color = paletteAt(inside.x, inside.y); if (color) paint(color); return; }
      setPalette(); setNote(); const at = place(x, y);
      if (press.right) { if (!b.selected || before(at, b.from) || before(b.to, at)) { b.select(at); sync(); } return; }
      const n = alt ? number(x, y) : undefined; if (n) { tweak = { line: n.line, number: n, text: b.lines[n.line]!, x, length: n.end - n.start }; b.seal(); return; }
      const s = press.clicks === 1 && !press.shift ? swatch(x, y) : undefined; if (s) { setPalette(s); return; }
      grain = x < gutter() || press.clicks >= 3 ? "line" : press.clicks === 2 ? "word" : "char";
      const start = press.shift ? { from: b.anchor, to: b.anchor } : grown(grain === "word" ? place(x, y, true) : at); from = start;
      if (press.shift) drag(x, y); else { b.select(start.from, start.to); sync(grain !== "line"); }
    },
    wheel(dx, dy) {
      const n = alt && last.x >= 0 ? number(last.x, last.y) : undefined;
      if (n) { wheel += dy; if (Math.abs(wheel) < WHEEL) return; setNumber(n.line, n, buffer().lines[n.line]!, n.end - n.start, wheel < 0 ? 1 : -1); wheel = 0; setHot(number(last.x, last.y)); return; }
      if (dy) scrollTo(top() + dy); if (dx) setLeft(clamp(Math.round(left() + dx), 0, Math.max(left() + Math.min(0, dx), widest())));
      if (last.x >= 0) hover();
    },
    cursor: (x, y) => (inPalette(x, y) || hot() || tweak ? "pointer" : x < gutter() ? "default" : swatch(x, y) ? "pointer" : "text"),
    scrollTo,
    focus(on) { shift = alt = false; setHot(); setFocused(on); if (!on) { from = undefined; setPreedit(); } wake(); },
    reveal(line, column = 1) { buffer().select({ line: line - 1, col: Math.max(0, column - 1) }); scrollTo(lineY(line - 1) - props.height * 0.3); sync(); },
    find(text, backwards) { setQuery(text); const b = buffer(); if (!text) return { index: -1, count: 0 }; if (!backwards && b.selected && b.selection.toLowerCase() !== text.toLowerCase()) b.select(b.from); const found = b.find(text, backwards); sync(); return found; },
    run: act, text: () => buffer().text(),
    caret: () => ({ x: textX() - left() + caretX(), y: lineY(head().line) - top(), height: pitch() }),
  };
  untrack(() => props.handle?.(handle));

  // ---- rows ----
  const selectionFrom = createMemo(() => (before(head(), anchor()) ? head() : anchor())), selectionTo = createMemo(() => (before(head(), anchor()) ? anchor() : head()));

  function Code(p: { slot: number }) {
    const line = rows[p.slot]![0], shown = createMemo(() => row(line())), here = createMemo(() => line() < lines());
    // Texts are kept: a line of fewer colours leaves some of them empty.
    const pieces = createMemo<Piece[]>((kept) => { const now = shown().pieces; return now.length >= kept.length ? now : [...now, ...Array<Piece>(kept.length - now.length).fill(NOTHING)]; }, []);
    const selected = createMemo<Span>(() => {
      const a = selectionFrom(), z = selectionTo(), n = line(); if (!here() || same(a, z) || n < a.line || n > z.line) return { x: 0, width: 0 };
      const x = n === a.line ? shown().x(a.col) : 0; return { x, width: (n === z.line ? shown().x(z.col) : shown().width + cell()) - x };
    }, { x: 0, width: 0 }, { equals: sameSpan });
    const found = createMemo<Span[]>(() => { const q = query().toLowerCase(); if (!q || !here()) return []; version(); const low = buffer().lines[line()]!.toLowerCase(), all: Span[] = []; for (let at = low.indexOf(q); at >= 0; at = low.indexOf(q, at + q.length)) all.push({ x: shown().x(at), width: shown().x(at + q.length) - shown().x(at) }); return all; });
    const waves = createMemo(() => marks().filter((m) => m.line === line() && here()).map((m) => { const { start, end } = marked(m); return { x: shown().x(start), width: shown().x(end) - shown().x(start), tone: m.tone }; }));
    return (
      <View class="absolute left-0 top-0 contain-strict" style={{ width: 8192, height: pitch(), translateY: lineY(line()) }}>
        <Index each={found()}>{(f) => <View class="absolute top-[1] rounded-sm" style={{ insetL: f().x - 1, width: f().width + 2, height: pitch() - 2, bgColor: props.colors.warning, opacity: 0.35 }} />}</Index>
        <View class="absolute top-0" style={{ insetL: selected().x, width: selected().width, height: pitch(), bgColor: props.colors.selection, opacity: focused() ? 1 : 0.55 }} />
        <Index each={pieces()}>{(piece) => <Text class={large() ? "absolute top-0 text-sm font-mono leading-[20]" : "absolute top-0 text-xs font-mono leading-[17]"} style={{ insetL: piece().x, textColor: piece().kind === "text" ? props.colors.text : props.colors.syntax[piece().kind as keyof typeof props.colors.syntax] }}>{piece().text}</Text>}</Index>
        <Index each={shown().swatches}>{(s) => <View class="absolute rounded-sm" style={{ insetL: s().x + 1, insetT: (pitch() - 10) / 2, width: 10, height: 10, bgColor: opaque(s().hex), borderColor: props.colors.line, borderWidth: 1 }} />}</Index>
        <Index each={waves()}>{(w) => <Text class="absolute text-xs font-mono" style={{ insetL: w().x, insetT: pitch() - 8.5, tracking: -1, textColor: props.colors[w().tone] }}>{"~".repeat(Math.max(1, Math.round(w().width / 6)))}</Text>}</Index>
      </View>
    );
  }
  function Number(p: { slot: number }) {
    // Numbers stay where they are when lines are added: each slot has every count-th one.
    const line = createMemo(() => first() + ((((p.slot - first()) % count()) + count()) % count())), mark = createMemo(() => marks().find((m) => m.line === line())?.tone);
    return (
      <View class="absolute left-0 top-0 contain-strict" style={{ width: gutter(), height: pitch(), translateY: lineY(line()) }}>
        <View class="absolute left-[5] rounded-[3.5]" style={{ insetT: (pitch() - 7) / 2, width: 7, height: 7, bgColor: mark() ? props.colors[mark()!] : CLEAR }} />
        <Text class={large() ? "absolute left-0 top-0 text-sm font-mono leading-[20] text-right" : "absolute left-0 top-0 text-xs font-mono leading-[17] text-right"} style={{ width: gutter() - GAP, textColor: line() === head().line ? props.colors.text : props.colors.gutterText }}>{line() < lines() ? `${line() + 1}` : ""}</Text>
      </View>
    );
  }
  const brackets = createMemo(() => { version(); head(); return anchor() === head() || same(anchor(), head()) ? (buffer().brackets() ?? []) : []; });

  return (
    <View class="absolute left-0 top-0 overflow-hidden contain-strict" style={{ width: props.width, height: props.height, bgColor: props.colors.ground }}>
      <View class="absolute left-0 top-0" style={{ width: props.width, height: pitch(), translateY: lineY(head().line) - top(), bgColor: props.colors.currentLine, opacity: same(head(), anchor()) ? 1 : 0 }} />
      <View class="absolute left-0 top-0" style={{ translateX: textX() - left(), translateY: -top() }}>
        <Index each={brackets()}>{(b) => <View class="absolute left-0 top-0" style={{ width: cell(), height: pitch(), translateX: row(b().line).x(b().col), translateY: lineY(b().line), bgColor: props.colors.selection }} />}</Index>
        <Show when={hot()}>{(n) => <View class="absolute left-0 top-0 rounded-sm" style={{ width: row(n().line).x(n().end) - row(n().line).x(n().start) + 4, height: pitch(), translateX: row(n().line).x(n().start) - 2, translateY: lineY(n().line), bgColor: props.colors.selection, borderColor: props.colors.accent, borderWidth: 1 }} />}</Show>
        <For each={slots()}>{(slot) => <Code slot={slot} />}</For>
        <Show when={preedit()}>{(p) => <View class="absolute left-0 top-0 h-[1]" style={{ width: row(head().line).x(head().col + p().text.length) - row(head().line).x(head().col), translateX: row(head().line).x(head().col), translateY: lineY(head().line) + pitch() - 2, bgColor: props.colors.text }} />}</Show>
        <View class="absolute left-0 top-0" style={{ width: 1.5, height: pitch() - 2, translateX: caretX() - 0.5, translateY: lineY(head().line) + 1, bgColor: props.colors.caret, opacity: lit() ? 1 : 0 }} />
      </View>
      <View class="absolute left-0 top-0" style={{ width: gutter(), height: props.height, bgColor: props.colors.gutter }}>
        <View class="absolute left-0 top-0" style={{ translateY: -top() }}><For each={slots()}>{(slot) => <Number slot={slot} />}</For></View>
      </View>
      <Show when={palette()}>{(p) => <Palette x={paletteAtLine().x} y={paletteAtLine().y} current={p().hex.slice(0, 7).toLowerCase()} over={over()} colors={props.colors} />}</Show>
      <NoteBox note={note()} bottom={props.height} colors={props.colors} />
    </View>
  );
}
/** `#rgb` and `#rgba` in the form styles take, without transparency. */
const opaque = (hex: string) => (hex.length < 6 ? `#${[...hex.slice(1, 4)].map((c) => c + c).join("")}` : hex.slice(0, 7));
