// A theme of this desktop: one of PocketUI's maintained themes for the controls, and what PocketUI does not have:
// the colours of code, the sizes of a window's frame, the fonts of the shell.
import { createSignal } from "solid-js";
import { REST, type Face, type Paint, type Part, type PartState, type Theme } from "@pocketjs/framework/ui";
import type { ThemeId } from "../../contract.ts";
import type { PartColors } from "../parts.ts";

export interface Look {
  id: ThemeId;
  label: string;
  /** controls, palette, marks, metrics (framework/src/pocketui/themes) */
  ui: Theme;
  /** from a window's edge to its content; the caption is part of `t` */
  frame: { l: number; t: number; r: number; b: number };
  /** the strips the shell keeps for itself at the top and the bottom of the screen */
  top: number; bottom: number;
  /** a taskbar with a Start menu and menus in the windows, or a menu bar and a dock */
  shell: "taskbar" | "dock";
  font: { caption: Face; menu: Face; icon: Face };
  /** what the code editor, the tree, the console and the graphs paint with */
  code: PartColors;
  /** a menu's row and its icon column */
  menu: { row: number; gutter: number };
  /** the ground of a window's content where nothing else is */
  ground: string;
  /** a window's row of tools and the buttons in it */
  bar: number;
  tool(state: ToolState): Paint;
  /** the sheet of a tabbed window: its strip, one tab, the line under the strip */
  tab(state: ToolState): Paint;
  tabs: { height: number; strip: Paint; line: string };
}
interface ToolState { hovered: boolean; pressed: boolean; on: boolean; disabled: boolean }

const [look, setLook] = createSignal<Look>(undefined as unknown as Look);
export { look, setLook };
export const paint = (part: Part, state?: Partial<PartState>): Paint => look().ui.paint(part, state ? { ...REST, ...state } : REST);
export const color = () => look().ui.color;
export const metric = () => look().ui.metric;
