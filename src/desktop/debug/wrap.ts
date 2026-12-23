export interface WrappedLine { text: string; /** where it starts in the whole text */ at: number }
/** Breaks a text into lines of at most `room` characters, at a space where one is near. */
export function wrap(text: string, room: number): WrappedLine[] {
  const lines: WrappedLine[] = []; let at = 0;
  for (const line of text.split("\n")) {
    let rest = line;
    while (rest.length > room) { const space = rest.lastIndexOf(" ", room), end = space > room * 0.6 ? space + 1 : room; lines.push({ text: rest.slice(0, end), at }); rest = rest.slice(end); at += end; }
    lines.push({ text: rest, at }); at += rest.length + 1;
  }
  return lines;
}
