// Written by tools/icons/build.ts: do not edit.
import type { ThemeId } from "../contract.ts";

export type CursorKind = "default" | "text" | "pointer" | "ew-resize" | "ns-resize" | "nwse-resize" | "nesw-resize" | "wait";
/** A square of `box` logical pixels, drawn so that the point (x, y) of it lies under the mouse. */
export interface Cursor { src: string; box: number; x: number; y: number }
/** aqua's `wait` is a disc round its hot spot without a shadow: turn it. */
export const CURSORS: Readonly<Record<ThemeId, Readonly<Record<CursorKind, Cursor>>>> = {
  classic: {
    "default": { src: "art/classic/cursor-default.png", box: 32, x: 10, y: 6 },
    "text": { src: "art/classic/cursor-text.png", box: 32, x: 15, y: 15 },
    "pointer": { src: "art/classic/cursor-pointer.png", box: 32, x: 12, y: 6 },
    "ew-resize": { src: "art/classic/cursor-ew-resize.png", box: 32, x: 15, y: 15 },
    "ns-resize": { src: "art/classic/cursor-ns-resize.png", box: 32, x: 15, y: 15 },
    "nwse-resize": { src: "art/classic/cursor-nwse-resize.png", box: 32, x: 16, y: 15 },
    "nesw-resize": { src: "art/classic/cursor-nesw-resize.png", box: 32, x: 16, y: 15 },
    "wait": { src: "art/classic/cursor-wait.png", box: 32, x: 15, y: 15 },
  },
  luna: {
    "default": { src: "art/luna/cursor-default.png", box: 32, x: 9, y: 6 },
    "text": { src: "art/luna/cursor-text.png", box: 32, x: 16, y: 16 },
    "pointer": { src: "art/luna/cursor-pointer.png", box: 32, x: 13, y: 7 },
    "ew-resize": { src: "art/luna/cursor-ew-resize.png", box: 32, x: 16, y: 16 },
    "ns-resize": { src: "art/luna/cursor-ns-resize.png", box: 32, x: 16, y: 16 },
    "nwse-resize": { src: "art/luna/cursor-nwse-resize.png", box: 32, x: 16, y: 16 },
    "nesw-resize": { src: "art/luna/cursor-nesw-resize.png", box: 32, x: 16, y: 16 },
    "wait": { src: "art/luna/cursor-wait.png", box: 32, x: 16, y: 16 },
  },
  aqua: {
    "default": { src: "art/aqua/cursor-default.png", box: 32, x: 9, y: 6 },
    "text": { src: "art/aqua/cursor-text.png", box: 32, x: 16, y: 16 },
    "pointer": { src: "art/aqua/cursor-pointer.png", box: 32, x: 13, y: 7 },
    "ew-resize": { src: "art/aqua/cursor-ew-resize.png", box: 32, x: 16, y: 16 },
    "ns-resize": { src: "art/aqua/cursor-ns-resize.png", box: 32, x: 16, y: 16 },
    "nwse-resize": { src: "art/aqua/cursor-nwse-resize.png", box: 32, x: 16, y: 16 },
    "nesw-resize": { src: "art/aqua/cursor-nesw-resize.png", box: 32, x: 16, y: 16 },
    "wait": { src: "art/aqua/cursor-wait.png", box: 32, x: 16, y: 16 },
  },
};
