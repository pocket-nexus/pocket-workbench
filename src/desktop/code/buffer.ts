// The text of one open file: lines, caret, selection, edits and their history. Knows nothing of the screen.
import { innermost, languageOf, Syntax } from "./tokens.ts";

/** `col` counts UTF-16 units, as strings do. Both start at 0. */
export interface Pos { line: number; col: number }
export interface Range { from: Pos; to: Pos }
export type Motion = "left" | "right" | "up" | "down" | "wordLeft" | "wordRight" | "home" | "lineStart" | "lineEnd" | "top" | "bottom";
export type Unit = "char" | "word" | "line";

const TAB = "  ", HISTORY = 400;
const BRACKETS: Record<string, string> = { "(": ")", "[": "]", "{": "}" }, CLOSERS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
const QUOTES = "\"'`";
/** A bracket closes itself only in front of these: before a word it would be in the way. */
const ROOM = ";:.,=}])>` ";
const WORD = /[\p{L}\p{N}_$]/u, OPENS = /(?:[([{]|=>)\s*$/;
/** How far a bracket looks for its partner. */
const REACH = 600;

export const before = (a: Pos, b: Pos) => a.line < b.line || (a.line === b.line && a.col < b.col);
export const same = (a: Pos, b: Pos) => a.line === b.line && a.col === b.col;
const clean = (text: string) => text.replace(/\r\n?/g, "\n").replace(/\t/g, TAB);
const indentOf = (line: string) => /^ */.exec(line)![0];
/** Steps over both halves of a surrogate pair. */
const previous = (line: string, col: number) => col - (col > 1 && /[\udc00-\udfff]/.test(line[col - 1]!) ? 2 : 1);
const following = (line: string, col: number) => col + (/[\ud800-\udbff]/.test(line[col] ?? "") ? 2 : 1);

interface Step { at: Pos; removed: string; inserted: string }
interface Entry { kind: string; steps: Step[]; before: [Pos, Pos]; after: [Pos, Pos] }

export class Buffer {
  readonly lines: string[]; readonly syntax: Syntax;
  /** The selection runs from `anchor` to `head`; the caret is at `head`. */
  anchor: Pos = { line: 0, col: 0 }; head: Pos = this.anchor;
  /** Grows with every change of the text. */
  version = 0; readOnly = false;
  /** Hears of every edit: `removed` lines at `line` became `added` ones. */
  edited?: (line: number, removed: number, added: number) => void;
  private column: number | undefined; private undone: Entry[] = []; private done: Entry[] = []; private sealed = true; private entry: Entry | undefined;
  /** Closing characters the editor typed: typing them again steps over them. Counted from the line's end, so typing before them keeps them. */
  private auto: { line: number; tail: number }[] = [];

  constructor(readonly file: string, text: string) { this.lines = clean(text).split("\n"); this.syntax = new Syntax(this.lines, languageOf(file)); }

  // ---- reading ----
  text() { return this.lines.join("\n"); }
  get from() { return before(this.head, this.anchor) ? this.head : this.anchor; }
  get to() { return before(this.head, this.anchor) ? this.anchor : this.head; }
  get selected() { return !same(this.head, this.anchor); }
  slice({ from, to }: Range) {
    if (from.line === to.line) return this.lines[from.line]!.slice(from.col, to.col);
    return [this.lines[from.line]!.slice(from.col), ...this.lines.slice(from.line + 1, to.line), this.lines[to.line]!.slice(0, to.col)].join("\n");
  }
  get selection() { return this.slice(this); }
  clamp(p: Pos): Pos { const line = Math.max(0, Math.min(this.lines.length - 1, p.line)); return { line, col: p.line < line ? 0 : p.line > line ? this.lines[line]!.length : Math.max(0, Math.min(this.lines[line]!.length, p.col)) }; }
  /** The word a character belongs to, or the run of spaces or signs. `caret`: the place is between characters, a word on either side counts. */
  wordAt(p: Pos, caret = false): Range {
    const line = this.lines[p.line]!, kind = (c: string | undefined) => (c === undefined ? 0 : c === " " ? 1 : WORD.test(c) || /[\ud800-\udfff]/.test(c) ? 3 : 2);
    const next = kind(line[p.col]), last = kind(line[p.col - 1]), here = caret ? Math.max(next, last) : next || last; let a = p.col, b = p.col;
    while (a > 0 && kind(line[a - 1]) === here) a--; while (b < line.length && kind(line[b]) === here) b++;
    return { from: { line: p.line, col: a }, to: { line: p.line, col: b } };
  }
  /** What a place is part of. */
  inside({ line, col }: Pos): "code" | "string" | "comment" | "tag" | "text" {
    const prefix = this.lines[line]!.slice(0, col), read = this.syntax.read(prefix, this.syntax.start(line)), open = innermost(read.end)[0], last = read.tokens.at(-1);
    if (open === "*") return "comment"; if (open === "`" || open === '"' || open === "'") return "string";
    if (last?.end === col && last.kind === "comment" && prefix.startsWith("//", last.start)) return "comment";
    if (last?.end === col && last.kind === "string" && QUOTES.includes(prefix[last.start]!) && (last.end - last.start === 1 || prefix[col - 1] !== prefix[last.start])) return "string";
    return open === "<" ? "tag" : open === ">" ? "text" : "code";
  }

  // ---- caret and selection ----
  select(anchor: Pos, head = anchor) { this.anchor = this.clamp(anchor); this.head = this.clamp(head); this.column = undefined; this.sealed = true; if (this.auto.length && this.auto[0]!.line !== this.head.line) this.auto = []; }
  selectAll() { this.select({ line: 0, col: 0 }, { line: this.lines.length, col: 0 }); }
  move(motion: Motion, extend = false, count = 1) {
    const { head } = this;
    if (motion === "up" || motion === "down") {
      const column = this.column ?? head.col, from = extend || !this.selected ? head : motion === "up" ? this.from : this.to, line = from.line + (motion === "up" ? -count : count);
      const to = this.clamp({ line, col: line < 0 ? 0 : column }); this.select(extend ? this.anchor : to, to); this.column = column; return;
    }
    const collapse = !extend && this.selected && (motion === "left" || motion === "right"), to = collapse ? (motion === "left" ? this.from : this.to) : this.target(motion, head);
    this.select(extend ? this.anchor : to, to);
  }
  private target(motion: Motion, { line, col }: Pos): Pos {
    const text = this.lines[line]!;
    switch (motion) {
      case "left": return col ? { line, col: previous(text, col) } : line ? { line: line - 1, col: this.lines[line - 1]!.length } : { line, col };
      case "right": return col < text.length ? { line, col: following(text, col) } : line < this.lines.length - 1 ? { line: line + 1, col: 0 } : { line, col };
      case "wordLeft": { if (!col) return this.target("left", { line, col }); let at = col; while (at > 0 && text[at - 1] === " ") at--; if (!at) return { line, col: 0 }; const word = WORD.test(text[at - 1]!); while (at > 0 && text[at - 1] !== " " && WORD.test(text[at - 1]!) === word) at--; return { line, col: at }; }
      case "wordRight": { if (col === text.length) return this.target("right", { line, col }); let at = col; while (text[at] === " ") at++; if (at === text.length) return { line, col: at }; const word = WORD.test(text[at]!); while (at < text.length && text[at] !== " " && WORD.test(text[at]!) === word) at++; return { line, col: at }; }
      case "home": { const first = indentOf(text).length; return { line, col: col === first ? 0 : first }; }
      case "lineStart": return { line, col: 0 };
      case "lineEnd": return { line, col: text.length };
      case "top": return { line: 0, col: 0 };
      default: return { line: this.lines.length - 1, col: this.lines.at(-1)!.length };
    }
  }

  // ---- edits ----
  /** Changes the text; every edit comes through here. Answers where the new text ends. */
  private put(from: Pos, to: Pos, inserted: string, step = true): Pos {
    const removed = this.slice({ from, to }), fresh = (this.lines[from.line]!.slice(0, from.col) + inserted + this.lines[to.line]!.slice(to.col)).split("\n"), gone = to.line - from.line + 1;
    if (gone === 1 && fresh.length === 1) {
      const tail = this.lines[from.line]!.length - to.col; this.auto = this.auto.filter((a) => a.line === from.line && a.tail <= tail); this.lines[from.line] = fresh[0]!;
    } else { this.auto = []; this.lines.splice(from.line, gone, ...fresh); }
    this.syntax.change(from.line, gone, fresh.length); this.version++; this.edited?.(from.line, gone, fresh.length);
    if (step) this.entry!.steps.push({ at: from, removed, inserted });
    return this.end(from, inserted);
  }
  private end(from: Pos, text: string): Pos { const lines = text.split("\n"); return lines.length === 1 ? { line: from.line, col: from.col + text.length } : { line: from.line + lines.length - 1, col: lines.at(-1)!.length }; }
  /** One step of undo. Edits of the same kind that follow each other become one, until `seal` or a move of the caret. */
  private edit(kind: string, work: () => void) {
    if (this.readOnly) return;
    const last = this.done.at(-1), joins = !this.sealed && last?.kind === kind && kind !== "";
    this.entry = joins ? last : { kind, steps: [], before: [this.anchor, this.head], after: [this.anchor, this.head] };
    const { version } = this; work(); this.column = undefined; if (this.version === version) return;
    this.entry.after = [this.anchor, this.head]; this.undone = []; this.sealed = false; if (!joins) { this.done.push(this.entry); if (this.done.length > HISTORY) this.done.shift(); }
  }
  /** The next edit starts a new step of undo. */
  seal() { this.sealed = true; }
  undo() { const e = this.done.pop(); if (!e || this.readOnly) return false; for (const s of [...e.steps].reverse()) this.put(s.at, this.end(s.at, s.inserted), s.removed, false); this.undone.push(e); [this.anchor, this.head] = e.before; this.column = undefined; this.sealed = true; this.auto = []; return true; }
  redo() { const e = this.undone.pop(); if (!e || this.readOnly) return false; for (const s of e.steps) this.put(s.at, this.end(s.at, s.removed), s.inserted, false); this.done.push(e); [this.anchor, this.head] = e.after; this.column = undefined; this.sealed = true; this.auto = []; return true; }
  private caret(p: Pos) { this.anchor = this.head = p; }

  /** Puts a text in a range and the caret behind it. `kind` joins edits that follow each other, as while a number is dragged. */
  replace({ from, to }: Range, text: string, kind = "") { this.edit(kind, () => this.caret(this.put(from, to, clean(text)))); }
  /** Text from the clipboard or an input method. */
  insert(text: string) { this.replace(this, text); }
  /** A typed character, with the help editors give. */
  type(c: string) {
    if ([...c].length > 1) { this.insert(c); return; }
    if (c === "\n") { this.newline(); return; }
    const { from, to, head } = this, line = this.lines[head.line]!, next = line[head.col] ?? " ", last = line[head.col - 1] ?? " ", closing = BRACKETS[c] ?? (QUOTES.includes(c) ? c : undefined);
    if (this.selected && closing) { this.edit("", () => { this.put(to, to, closing); this.put(from, from, c); const shift = (p: Pos) => (p.line === from.line ? { line: p.line, col: p.col + 1 } : p); this.anchor = shift(this.anchor); this.head = shift(this.head); }); return; }
    if (!this.selected && next === c && this.auto.some((a) => a.line === head.line && a.tail === line.length - head.col)) { this.auto = this.auto.filter((a) => a.tail !== line.length - head.col); this.caret({ line: head.line, col: head.col + 1 }); return; }
    // A word and the spaces after it undo together.
    if (c !== " " && last === " ") this.seal();
    this.edit("type", () => {
      let at = from;
      if (CLOSERS[c] && !line.slice(0, from.col).trim() && !this.selected) { const partner = this.partner({ line: from.line, col: from.col }, CLOSERS[c]!, c, -1); if (partner) { const indent = indentOf(this.lines[partner.line]!); this.put({ line: from.line, col: 0 }, from, indent); at = { line: from.line, col: indent.length }; } }
      const pair = !this.selected && this.pairs(c, last, next); const end = this.put(at, this.selected ? to : at, c); this.caret(end);
      if (pair) { this.put(end, end, closing!); this.auto.push({ line: end.line, tail: this.lines[end.line]!.length - end.col }); this.caret(end); }
      else if (c === ">" || c === "/") this.closeTag(end, c);
    });
  }
  /** Whether a bracket or quote brings its partner along. */
  private pairs(c: string, last: string, next: string) {
    if (!BRACKETS[c] && !QUOTES.includes(c)) return false;
    if (!ROOM.includes(next)) return false;
    const where = this.inside(this.head); if (where === "comment") return false;
    return BRACKETS[c] ? true : (where === "code" || where === "tag") && !WORD.test(last) && last !== c;
  }
  /** `<View>` brings `</View>`, `</` finishes itself. */
  private closeTag(end: Pos, c: string) {
    const { language } = this.syntax; if (language !== "tsx" && language !== "xml") return;
    const line = this.lines[end.line]!;
    if (c === ">") {
      const name = innermost(this.syntax.at(end.line, end.col)); if (name[0] !== ">" || innermost(this.syntax.at(end.line, end.col - 1))[0] !== "<" || !/^(?:\s|<|$)/.test(line.slice(end.col))) return;
      if (!this.syntax.closed(end.line, end.col)) this.put(end, end, `</${name.slice(1)}>`);
    } else if (line[end.col - 2] === "<") {
      const name = innermost(this.syntax.at(end.line, end.col - 2)); if (name[0] === ">" && line[end.col] !== ">") this.caret(this.put(end, end, `${name.slice(1)}>`));
    }
  }
  newline() {
    this.edit("", () => {
      const { from, to } = this, line = this.lines[from.line]!, left = line.slice(0, from.col), right = this.lines[to.line]!.slice(to.col), rest = right.trimStart(), indent = indentOf(left);
      const depth = (state: string) => state.split(" ").length, state = this.syntax.at(from.line, from.col), quoted = innermost(state)[0] === "`" || innermost(state)[0] === "*";
      const deeper = !quoted && (OPENS.test(left) || depth(state) > depth(this.syntax.start(from.line)) || /^\s*>$/.test(left)), closes = deeper && /^(?:[)\]}]|<\/)/.test(rest);
      const start = left.trim() ? { line: from.line, col: left.trimEnd().length } : { line: from.line, col: 0 }, inner = indent + (deeper ? TAB : "");
      if (quoted) { this.caret(this.put(from, to, `\n${indent}`)); return; }
      this.put(start, { line: to.line, col: to.col + right.length - rest.length }, `\n${inner}${closes ? `\n${indent}` : ""}`); this.caret({ line: from.line + 1, col: inner.length });
    });
  }
  erase(forward: boolean, unit: Unit = "char") {
    if (this.selected) { this.edit("", () => this.caret(this.put(this.from, this.to, ""))); return; }
    this.edit(unit === "char" ? (forward ? "delete" : "erase") : "", () => {
      const { head } = this, line = this.lines[head.line]!, left = line.slice(0, head.col), last = left.at(-1), next = line[head.col];
      const word = forward ? "wordRight" : "wordLeft", edge = forward ? "lineEnd" : "lineStart", step = forward ? "right" : "left";
      let to = this.target(unit === "word" ? word : unit === "line" ? edge : step, head); if (same(to, head)) to = this.target(step, head);
      let from = head;
      if (!forward && unit === "char" && last && next && (BRACKETS[last] === next || (last === next && QUOTES.includes(last)))) from = { line: head.line, col: head.col + 1 };
      else if (!forward && unit === "char" && left && !left.trim()) to = { line: head.line, col: Math.floor((head.col - 1) / TAB.length) * TAB.length };
      this.caret(before(to, from) ? this.put(to, from, "") : this.put(from, to, ""));
    });
  }

  // ---- whole lines ----
  /** The lines the selection touches; one it only reaches the start of does not count. */
  private rows(): [number, number] { const { from, to } = this; return [from.line, to.line > from.line && to.col === 0 ? to.line - 1 : to.line]; }
  /** Changes each line on its own and keeps the selection on the same characters. */
  private eachLine(change: (line: string) => string) {
    const [a, b] = this.rows(); this.edit("", () => { for (let i = a; i <= b; i++) this.shift(i, change(this.lines[i]!)); });
  }
  private shift(line: number, text: string) {
    const old = this.lines[line]!; if (old === text) return;
    let start = 0; while (start < old.length && start < text.length && old[start] === text[start]) start++;
    let end = 0; while (end < old.length - start && end < text.length - start && old[old.length - 1 - end] === text[text.length - 1 - end]) end++;
    this.put({ line, col: start }, { line, col: old.length - end }, text.slice(start, text.length - end));
    const move = (p: Pos) => (p.line === line && p.col >= start && p.col > 0 && start < old.length ? { line, col: Math.max(start, p.col + text.length - old.length) } : p); this.anchor = move(this.anchor); this.head = move(this.head);
  }
  indent() {
    if (this.selected) { this.eachLine((l) => (l.trim() ? TAB + l : l)); return; }
    this.edit("", () => this.caret(this.put(this.from, this.to, " ".repeat(TAB.length - (this.from.col % TAB.length)))));
  }
  outdent() { this.eachLine((l) => l.slice(Math.min(TAB.length, indentOf(l).length))); }
  moveLines(down: boolean) {
    const [a, b] = this.rows(), other = down ? b + 1 : a - 1; if (other < 0 || other >= this.lines.length) return;
    this.edit("", () => {
      const block = this.lines.slice(a, b + 1), line = this.lines[other]!, first = Math.min(a, other), by = down ? 1 : -1, { anchor, head } = this;
      this.put({ line: first, col: 0 }, { line: Math.max(b, other), col: this.lines[Math.max(b, other)]!.length }, (down ? [line, ...block] : [...block, line]).join("\n"));
      this.anchor = this.clamp({ line: anchor.line + by, col: anchor.col }); this.head = this.clamp({ line: head.line + by, col: head.col });
    });
  }
  /** The copy goes above or below; the caret goes with the lower or the upper one. */
  duplicateLines(down: boolean) {
    const [a, b] = this.rows(), { anchor, head } = this, by = down ? b - a + 1 : 0;
    this.edit("", () => { const end = { line: b, col: this.lines[b]!.length }; this.put(end, end, `\n${this.lines.slice(a, b + 1).join("\n")}`); this.anchor = { line: anchor.line + by, col: anchor.col }; this.head = { line: head.line + by, col: head.col }; });
  }
  deleteLines() {
    const [a, b] = this.rows(), { col } = this.head, last = b === this.lines.length - 1;
    this.edit("", () => { this.put(last && a ? { line: a - 1, col: this.lines[a - 1]!.length } : { line: a, col: 0 }, last ? { line: b, col: this.lines[b]!.length } : { line: b + 1, col: 0 }, ""); this.caret(this.clamp({ line: Math.min(a, this.lines.length - 1), col })); });
  }
  toggleComment() {
    const [a, b] = this.rows(), lines = this.lines.slice(a, b + 1), full = lines.filter((l) => l.trim()); if (!full.length || this.syntax.language === "text") return;
    // Between JSX tags a comment is an expression in braces.
    if (innermost(this.syntax.start(a))[0] === ">" && !/^\s*\/\//.test(lines[0]!)) {
      const [open, close] = this.syntax.language === "xml" ? ["<!--", "-->"] : ["{/*", "*/}"], first = lines[0]!, last = lines.at(-1)!;
      if (first.trimStart().startsWith(open!) && last.trimEnd().endsWith(close!)) this.edit("", () => { const at = last.lastIndexOf(close!), gap = last[at - 1] === " " ? 1 : 0; this.shift(b, last.slice(0, at - gap)); const now = this.lines[a]!, from = now.indexOf(open!); this.shift(a, now.slice(0, from) + now.slice(from + open!.length + (now[from + open!.length] === " " ? 1 : 0))); });
      else this.edit("", () => { this.shift(b, `${last.trimEnd()} ${close}`); const now = this.lines[a]!, indent = indentOf(now); this.shift(a, `${indent}${open} ${now.slice(indent.length)}`); });
      return;
    }
    if (full.every((l) => /^\s*\/\//.test(l))) { this.eachLine((l) => l.replace(/^(\s*)\/\/ ?/, "$1")); return; }
    const indent = Math.min(...full.map((l) => indentOf(l).length)); this.eachLine((l) => (l.trim() ? `${l.slice(0, indent)}// ${l.slice(indent)}` : l));
  }

  // ---- finding ----
  matches(query: string): Pos[] {
    const found: Pos[] = [], q = query.toLowerCase(); if (!q) return found;
    this.lines.forEach((text, line) => { const low = text.toLowerCase(); for (let col = low.indexOf(q); col >= 0; col = low.indexOf(q, col + q.length)) found.push({ line, col }); });
    return found;
  }
  /** Selects the next match after the selection, or the one before it. */
  find(query: string, backwards = false): { index: number; count: number } {
    const all = this.matches(query), { from } = this; if (!all.length) return { index: -1, count: 0 };
    const current = this.selected && this.selection.toLowerCase() === query.toLowerCase();
    let index = backwards ? all.findLastIndex((m) => before(m, from)) : all.findIndex((m) => before(from, m) || (!current && same(from, m)));
    if (index < 0) index = backwards ? all.length - 1 : 0;
    const at = all[index]!; this.select(at, { line: at.line, col: at.col + query.length }); return { index, count: all.length };
  }
  /** The bracket at the caret and its partner. */
  brackets(): [Pos, Pos] | undefined {
    const { line, col } = this.head, text = this.lines[line]!;
    for (const at of [col, col - 1]) {
      const c = text[at] ?? "", other = BRACKETS[c] ?? CLOSERS[c]; if (!other || !this.isCode(line, at)) continue;
      const partner = this.partner({ line, col: at }, other, c, BRACKETS[c] ? 1 : -1); return partner && [{ line, col: at }, partner];
    }
    return undefined;
  }
  private isCode(line: number, col: number) { return this.syntax.language === "text" || this.syntax.line(line).tokens.some((t) => t.start <= col && t.end > col && t.kind === "punctuation"); }
  /** From a bracket (or a place where one will be) towards its partner, over pairs in between. */
  private partner(start: Pos, wanted: string, own: string, step: 1 | -1): Pos | undefined {
    let depth = 0;
    for (let line = start.line, n = 0; line >= 0 && line < this.lines.length && n < REACH; line += step, n++) {
      const text = this.lines[line]!;
      for (let col = line === start.line ? start.col + step : step > 0 ? 0 : text.length - 1; col >= 0 && col < text.length; col += step) {
        const c = text[col]; if ((c !== wanted && c !== own) || !this.isCode(line, col)) continue;
        if (c === own) depth++; else if (depth-- === 0) return { line, col };
      }
    }
    return undefined;
  }
}
