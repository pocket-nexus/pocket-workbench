// Colours TypeScript with JSX, one line at a time. A line starts in the state the line above ended in, so an edit costs the
// lines it touched and those whose starting state it changed.
import type { PartColors } from "../parts.ts";

export type TokenKind = keyof PartColors["syntax"] | "text";
export interface Token { start: number; end: number; kind: TokenKind }
export interface Line { tokens: Token[]; /** the state the next line starts in */ end: State }

/**
 * Where a line starts: "v" when the text before it ends a value (so `<` compares and `/` divides), else "o", followed by
 * what is open around it, outermost first, with a space before each:
 *
 *   {   a block or an expression in braces      `   a template literal      *   a comment
 *   <Name   inside the tag of an element        >Name   between its tags    "  '   a string of a JSX attribute
 */
export type State = string;
export type Language = "tsx" | "ts" | "xml" | "text";
export const languageOf = (file: string): Language => (/\.[jt]sx$/.test(file) ? "tsx" : /\.([cm]?[jt]s|json)$/.test(file) ? "ts" : /\.(svg|xml|html)$/.test(file) ? "xml" : "text");
const startOf = (language: Language): State => (language === "xml" ? "o >" : "o");

/** What is open innermost: "{", "`", "*", "<Name", ">Name", a quote, or "" at the top of the file. */
export const innermost = (state: State) => { const at = state.lastIndexOf(" "); return at < 0 ? "" : state.slice(at + 1); };

const words = (list: string) => new Set(list.split(" "));
const KEYWORDS = words("break case catch class const continue debugger default delete do else enum export extends false finally for function if implements import in instanceof interface let new null return super switch this throw true try typeof undefined var void while with yield await");
/** Words of the language only where another word follows. */
const SOMETIMES = words("abstract as async declare from get infer is keyof namespace of override private protected public readonly satisfies set static type");
const PRIMITIVES = words("any bigint boolean never number object string symbol unknown");
const VALUES = words("false null super this true undefined");
/** A capitalised name after one of these is a type. */
const BEFORE_TYPE = words(": < | & as extends implements interface keyof new satisfies type is");

const SPACE = /\s+/y, WORD = /[\p{L}_$][\p{L}\p{N}_$]*/uy, NUMBER = /0[xbo][\da-f_]+n?|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:e[+-]?\d+)?n?/iy;
const STRING = /"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?/y, REGEX = /\/(?:[^/\\[]|\\.|\[(?:[^\]\\]|\\.)*\])+\/[a-z]*/y, TEMPLATE = /(?:[^`\\$]|\\.|\$(?!\{)|\\$)+/y;
const TAG = /<([\p{L}_$][\p{L}\p{N}_$.:-]*)?/uy, CLOSING = /<\/\s*([\p{L}\p{N}_$.:-]*)/uy, ATTRIBUTE = /[\p{L}_$][\p{L}\p{N}_$:-]*/uy, TEXT = /[^<{]+/y;
const TYPE_PARAMETERS = /<\s*[\p{L}_$][\p{L}\p{N}_$]*\s*(?:,|extends\b)/uy, GENERIC_CALL = /<[^<>()=;]*(?:<[^<>()=;]*>[^<>()=;]*)*>\(/y;
const PUNCTUATION = /=>|\?\.|\.\.\.|&&|\|\||\?\?|[^\s]/y;

/** `closed` hears of every closing tag: its name and what is open before it. */
export function tokenize(text: string, state: State, jsx = true, closed?: (name: string, open: readonly string[]) => void): Line {
  const tokens: Token[] = [], open = state.slice(2) ? state.slice(2).split(" ") : [];
  let at = 0, value = state[0] === "v", before = "";
  const match = (pattern: RegExp) => { pattern.lastIndex = at; return pattern.exec(text); };
  const push = (kind: TokenKind, length: number) => {
    const last = tokens[tokens.length - 1];
    if (last && last.kind === kind && last.end === at) last.end = at + length; else tokens.push({ start: at, end: at + length, kind });
    at += length;
  };
  /** The part of a string, template or comment up to `end`, or the rest of the line. */
  const rest = (end: string, kind: TokenKind) => { const to = text.indexOf(end, at); if (to >= 0) open.pop(); push(kind, (to < 0 ? text.length : to + end.length) - at); };
  const comment = () => {
    if (text.startsWith("//", at)) { push("comment", text.length - at); return true; }
    if (!text.startsWith("/*", at)) return false;
    open.push("*"); const from = at; at += 2; const to = text.indexOf("*/", at); at = from;
    if (to >= 0) open.pop();
    push("comment", (to < 0 ? text.length : to + 2) - from); return true;
  };

  while (at < text.length) {
    const top = open[open.length - 1] ?? "", mode = top[0];
    if (mode === "*") { rest("*/", "comment"); continue; }
    if (mode === '"' || mode === "'") { rest(mode, "string"); continue; }
    if (mode === "`") {
      const run = match(TEMPLATE); if (run) push("string", run[0].length);
      if (text[at] === "`") { push("string", 1); open.pop(); value = true; } else if (text[at] === "$") { push("punctuation", 2); open.push("{"); value = false; before = "{"; }
      continue;
    }
    if (mode === ">") {
      const run = match(TEXT); if (run) { push("text", run[0].length); continue; }
      if (text[at] === "{") { push("punctuation", 1); open.push("{"); value = false; before = "{"; continue; }
      const end = match(CLOSING);
      if (end) {
        closed?.(end[1]!, open); push("punctuation", end[0].length - end[1]!.length); if (end[1]) push("tag", end[1].length);
        if (text[at] === ">") push("punctuation", 1);
        // An element left open inside this one does not colour the rest of the file.
        let to = open.length - 1; while (to > 0 && open[to]![0] === ">" && open[to]!.slice(1) !== end[1]) to--;
        if (open[to] === `>${end[1]}`) open.length = to;
        value = true; continue;
      }
      const tag = match(TAG)!; push("punctuation", 1); if (tag[1]) push("tag", tag[1].length);
      if (!tag[1] && text[at] === ">") { push("punctuation", 1); open.push(">"); } else open.push(`<${tag[1] ?? ""}`);
      continue;
    }
    const space = match(SPACE); if (space) { at += space[0].length; continue; }
    if (mode === "<") {
      const c = text[at]!;
      if (comment()) continue;
      if (text.startsWith("/>", at)) { push("punctuation", 2); open.pop(); value = true; }
      else if (c === ">") { push("punctuation", 1); open[open.length - 1] = `>${top.slice(1)}`; }
      // Typing a tag: the next one starts although this one has no end yet.
      else if (c === "<") open[open.length - 1] = `>${top.slice(1)}`;
      else if (c === "{") { push("punctuation", 1); open.push("{"); value = false; before = "{"; }
      else if (c === '"' || c === "'") { const to = text.indexOf(c, at + 1); if (to < 0) open.push(c); push("string", (to < 0 ? text.length : to + 1) - at); }
      else { const name = match(ATTRIBUTE); if (name) push("attribute", name[0].length); else push("punctuation", 1); }
      continue;
    }
    // ---- code ----
    if (comment()) continue;
    const c = text[at]!;
    if (c === '"' || c === "'") { push("string", match(STRING)![0].length); value = true; before = ""; continue; }
    if (c === "`") { push("string", 1); open.push("`"); continue; }
    const number = match(NUMBER); if (number) { push("number", number[0].length); value = true; before = ""; continue; }
    const word = match(WORD);
    if (word) { const kind = classify(word[0], before, text, at + word[0].length); push(kind, word[0].length); value = kind !== "keyword" || VALUES.has(word[0]); before = word[0]; continue; }
    if (c === "<" && jsx && !value && !match(TYPE_PARAMETERS)) {
      const tag = match(TAG)!;
      if (tag[1] || text[at + 1] === ">" || text[at + 1] === undefined) { push("punctuation", 1); if (tag[1]) push("tag", tag[1].length); if (text[at] === ">") { push("punctuation", 1); open.push(">" + (tag[1] ?? "")); } else open.push(`<${tag[1] ?? ""}`); continue; }
    }
    if (c === "/" && !value) { const regex = match(REGEX); if (regex) { push("string", regex[0].length); value = true; before = ""; continue; } }
    const mark = match(PUNCTUATION)![0]; push("punctuation", mark.length); before = mark;
    if (c === "{") open.push("{"); else if (c === "}" && top === "{") open.pop();
    value = c === ")" || c === "]" || c === "}";
  }
  const top = open[open.length - 1] ?? "{"; // inside a tag or a string it does not matter what came before
  return { tokens, end: (value && (top === "{" || top === "*") ? "v" : "o") + (open.length ? " " + open.join(" ") : "") };
}

function classify(word: string, before: string, text: string, end: number): TokenKind {
  const call = () => { if (text[end] === "(") return true; if (text[end] !== "<") return false; GENERIC_CALL.lastIndex = end; return GENERIC_CALL.test(text); };
  if (before === "." || before === "?.") return call() ? "call" : "text";
  let next = end; while (text[next] === " ") next++;
  const key = text[next] === ":" && (before === "{" || before === "," || before === "");
  if (KEYWORDS.has(word) && !(key && word !== "default")) return "keyword";
  if (SOMETIMES.has(word) && next > end && /[\p{L}_$"'{[*(]/u.test(text[next] ?? "") && (word !== "async" && word !== "as" ? text[next] !== "(" : true)) return "keyword";
  if (PRIMITIVES.has(word) && !key && !/[(.=]/.test(text[next] ?? "")) return "type";
  if (BEFORE_TYPE.has(before) && /^\p{Lu}/u.test(word) && !/^[\p{Lu}\d_]{2,}$/u.test(word) && text[end] !== "." && (before === "new" || text[end] !== "(")) return "type";
  return call() ? "call" : "text";
}

/** The tokens of a text that changes. Works lazily: a line far below an edit is looked at when it is asked for. */
export class Syntax {
  private readonly cache: (Line & { start: State } | undefined)[] = [];
  /** Lines before `clean` are right. Lines from `edited` up to `known` were right for the state their first one started in. */
  private clean = 0; private edited = 0; private known = 0;
  constructor(private readonly lines: readonly string[], readonly language: Language) {}

  /** `removed` lines at `line` became `added` ones; `lines` holds the new text already. */
  change(line: number, removed: number, added: number) {
    if (added === removed) this.cache.fill(undefined, line, Math.min(line + added, this.cache.length));
    else if (line < this.cache.length) this.cache.splice(line, removed, ...Array<undefined>(added).fill(undefined));
    // Reading stopped half way through the lines after an edit: those before `clean` no longer lead to those after it.
    if (this.clean < this.known) this.edited = Math.max(this.edited, this.clean); else { this.edited = 0; this.known = this.clean; }
    const last = line + removed;
    this.edited = Math.max(this.edited, last) + added - removed; this.known = Math.max(this.edited, this.known + added - removed); this.clean = Math.min(this.clean, line);
  }
  line(index: number): Line {
    while (this.clean <= index) {
      const at = this.clean, start = at ? this.cache[at - 1]!.end : startOf(this.language), old = this.cache[at];
      if (old && old.start === start) { this.clean = at >= this.edited && this.known > at ? this.known : at + 1; continue; }
      this.cache[at] = { ...this.read(this.lines[at] ?? "", start), start }; this.clean++;
    }
    return this.cache[index]!;
  }
  /** The state at a place inside a line. */
  at(line: number, col: number): State { const start = this.start(line); return this.language === "text" ? start : tokenize(this.lines[line]!.slice(0, col), start, this.language !== "ts").end; }
  start(line: number): State { return line ? this.line(line - 1).end : startOf(this.language); }
  read(text: string, start: State): Line { return this.language === "text" ? { tokens: [], end: start } : tokenize(text, start, this.language !== "ts"); }

  /** Whether the element that is innermost at a place has its closing tag, and those around it have theirs. */
  closed(line: number, col: number): boolean {
    let state = this.at(line, col), result: boolean | undefined; const depth = state.split(" ").length - 1;
    // The outermost element of this piece of JSX: what holds it is an expression, or nothing.
    const around = state.slice(2).split(" "); let root = depth; while (root > 0 && around[root - 1]![0] === ">") root--;
    const hear = (name: string, open: readonly string[]) => { if (result !== undefined || open.length > depth && open[open.length - 1] === `>${name}`) return; if (open[open.length - 1] !== `>${name}`) result = false; else if (open.length - 1 <= root) result = true; };
    for (let i = line; i < this.lines.length && result === undefined; i++) state = tokenize(i === line ? this.lines[i]!.slice(col) : this.lines[i]!, state, true, hear).end;
    return result ?? false;
  }
}

export interface ColorLiteral { start: number; end: number; hex: string }
const HEX = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])/gi;
/** `"#3fd0e8"`, and the `[#8f88a3]` of a class. */
export function colorsIn(text: string, tokens: readonly Token[]): ColorLiteral[] {
  if (!text.includes("#")) return [];
  const found: ColorLiteral[] = [];
  for (const m of text.matchAll(HEX)) if (tokens.some((t) => t.kind === "string" && t.start <= m.index && t.end >= m.index + m[0].length)) found.push({ start: m.index, end: m.index + m[0].length, hex: m[0] });
  return found;
}
