// Where the characters of a line stand, and what is drawn for it.
import { colorsIn, type ColorLiteral, type Line, type TokenKind } from "./tokens.ts";

/** One Text: everything of one colour in a line, with spaces where the other colours are. A line needs as many Texts as colours. */
export interface Piece { x: number; text: string; kind: TokenKind }
export interface Swatch extends ColorLiteral { x: number }
export interface Row { pieces: Piece[]; swatches: Swatch[]; width: number; /** x of a column */ x(col: number): number; /** the column nearest to x, or the character under it */ col(x: number, under?: boolean): number }
/** Characters a swatch takes in front of its colour. */
const SWATCH = 2;

/** `cell` is the width of a character; `measure` that of one outside ASCII, which comes from another font. `swatched`: with room in front of colours. */
export function layoutRow(text: string, line: Line, cell: number, measure: (character: string) => number, swatched = true): Row {
  const colors = swatched ? colorsIn(text, line.tokens) : [], plain = !colors.length && /^[ -~]*$/.test(text), swatches: Swatch[] = [];
  let at: number[] | undefined, width = text.length * cell;
  if (!plain) {
    at = []; let x = 0, next = 0;
    for (const c of text) {
      if (colors[next]?.start === at.length) { swatches.push({ ...colors[next++]!, x }); x += SWATCH * cell; }
      for (let i = 0; i < c.length; i++) at.push(x);
      x += c >= " " && c <= "~" ? cell : measure(c);
    }
    at.push(x); width = x;
  }
  const x = (col: number) => (at ? at[Math.max(0, Math.min(at.length - 1, col))]! : col * cell);
  /** Where the character before a column ends: a swatch may follow it. */
  const endX = (col: number) => x(col) - (swatches.some((s) => s.start === col) ? SWATCH * cell : 0);
  const pieces: Piece[] = [], byKind = new Map<TokenKind, { piece: Piece; end: number }>();
  const add = (kind: TokenKind, start: number, end: number) => {
    const from = x(start), part = text.slice(start, end), last = byKind.get(kind), gap = last ? (from - last.end) / cell : 0;
    if (last && Number.isInteger(gap)) { last.piece.text += " ".repeat(gap) + part; last.end = endX(end); return; }
    const piece = { x: from, text: part, kind }; pieces.push(piece); byKind.set(kind, { piece, end: endX(end) });
  };
  // A swatch opens a gap inside its string.
  const tokens = line.tokens.length || !text.trim() ? line.tokens : [{ start: 0, end: text.length, kind: "text" as const }];
  for (const t of tokens) { let start = t.start; for (const s of swatches) if (s.start > start && s.start < t.end) { add(t.kind, start, s.start); start = s.start; } add(t.kind, start, t.end); }
  return {
    pieces, swatches, width, x,
    col(px, under = false) {
      if (!at) return Math.max(0, Math.min(text.length, under ? Math.floor(px / cell) : Math.round(px / cell)));
      let col = 0; while (col < text.length && (under ? at[col + 1]! <= px : (at[col]! + at[col + 1]!) / 2 <= px)) col++; return col;
    },
  };
}

export interface NumberLiteral { start: number; end: number; value: number; /** what a step changes: 1, or the last digit after the point */ step: number; places: number }
const SHADE = /(?:bg|text|border|from|via|to)-[a-z]+-$/, SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
/** The number a character belongs to, also inside a class (`left-[208]`), but not in a colour or a name. */
export function numberAt(text: string, col: number): NumberLiteral | undefined {
  for (const m of text.matchAll(/\d+(?:\.\d+)?|\.\d+/g)) {
    let start = m.index; const end = start + m[0].length; if (start > col) return undefined; if (end <= col) continue;
    const word = /[\p{L}\p{N}_$#]*$/u.exec(text.slice(0, start))![0]; if (word || /^[\p{L}_$]/u.test(text.slice(end))) return undefined;
    if (text[start - 1] === "-" && !/[\p{L}\p{N}_$)\]]/u.test(text[start - 2] ?? "")) start--;
    const places = m[0].split(".")[1]?.length ?? 0; return { start, end, value: Number(text.slice(start, end)), step: 10 ** -places, places };
  }
  return undefined;
}
/** The number some steps further, written as it was. A shade of a Tailwind colour goes to the next one there is. */
export function stepNumber(text: string, n: NumberLiteral, steps: number): string {
  if (SHADE.test(text.slice(0, n.start)) && SHADES.includes(n.value)) return String(SHADES[Math.max(0, Math.min(SHADES.length - 1, SHADES.indexOf(n.value) + steps))]);
  const value = n.value + steps * n.step, least = text[n.start - 1] === "-" ? 0 : -Infinity; // `gap-4` has no negative form
  return Math.max(least, value).toFixed(n.places).replace(/^-(0(?:\.0*)?)$/, "$1");
}
