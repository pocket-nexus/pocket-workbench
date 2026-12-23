// How wide text is, and what fits. Asking the core crosses into wasm, so answers are kept.
import { getOps } from "@pocketjs/framework/host";

const widths = new Map<string, number>();
export function widthOf(text: string, slot: number): number {
  const key = `${slot}|${text}`; let w = widths.get(key);
  if (w === undefined) { if (widths.size > 4000) widths.clear(); widths.set(key, (w = getOps().measureText(text, slot))); }
  return w;
}
const DOTS = "...";
/** `text`, or its beginning and three dots. */
export function fit(text: string, slot: number, room: number): string {
  if (widthOf(text, slot) <= room) return text;
  let low = 0, high = text.length; const space = room - widthOf(DOTS, slot);
  while (low < high) { const mid = (low + high + 1) >> 1; if (widthOf(text.slice(0, mid), slot) <= space) low = mid; else high = mid - 1; }
  return low ? text.slice(0, low).trimEnd() + DOTS : "";
}
/** `text` in lines no wider than `room`, broken at spaces. */
export function wrap(text: string, slot: number, room: number): string[] {
  const out: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) { const next = line ? `${line} ${word}` : word; if (line && widthOf(next, slot) > room) { out.push(line); line = word; } else line = next; }
    out.push(line);
  }
  return out;
}
