// Parts of the desktop's windows that lay out their own rows: the code editor, the component tree, the console, the timeline.
// They draw with View and Text in a rectangle they are given, in the colours they are given, and get input from the window
// that hosts them. So they know neither the theme nor the window manager.
import type { TextEvent } from "../contract.ts";

/** What a part paints with. Every theme fills one in. */
export interface PartColors {
  ground: string; text: string; muted: string; line: string; accent: string; onAccent: string;
  selection: string; currentLine: string; caret: string; gutter: string; gutterText: string;
  error: string; warning: string; good: string;
  syntax: { keyword: string; string: string; number: string; comment: string; tag: string; attribute: string; type: string; call: string; punctuation: string };
}
export interface PartScroll { top: number; total: number; view: number }
/** Positions are in logical pixels from the part's top left corner. */
export interface PartHandle {
  /** true when the part used the key */
  key?(event: TextEvent): boolean;
  pointer?(kind: "down" | "move" | "up" | "hover" | "leave", x: number, y: number, press: { clicks: number; shift: boolean; right: boolean }): void;
  wheel?(dx: number, dy: number): void;
  cursor?(x: number, y: number): "default" | "text" | "pointer";
  /** the window's scroll bar moved */
  scrollTo?(top: number): void;
  focus?(on: boolean): void;
}
export interface PartProps {
  width: number; height: number; colors: PartColors;
  handle?: (part: PartHandle) => void;
  /** the host draws the scroll bar */
  onScroll?: (scroll: PartScroll) => void;
}
