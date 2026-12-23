// The console's lines: a list whose end moves. The same line again only counts up.
/** What a board printed; `count` is how often in a row. A row of the Console part. */
export interface Line { board: string; level: "log" | "warn" | "error"; text: string; /** none from a real board */ frame?: number; count: number }

export const KEEP = 600;
/** More than KEEP lines: the oldest go, a sixth at a time, so most calls only add. */
export function appended(rows: readonly Line[], row: Omit<Line, "count">): readonly Line[] {
  const last = rows[rows.length - 1];
  if (last && last.board === row.board && last.level === row.level && last.text === row.text) return [...rows.slice(0, -1), { ...last, frame: row.frame, count: last.count + 1 }];
  return [...(rows.length >= KEEP ? rows.slice(KEEP / 6) : rows), { ...row, count: 1 }];
}
export function counts(rows: readonly Line[], board?: string) {
  const n = { log: 0, warn: 0, error: 0 };
  for (const r of rows) if (!board || r.board === board) n[r.level] += r.count;
  return n;
}
