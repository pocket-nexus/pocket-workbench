// Where things stand on the cutting mat: millimetres, x right, z towards the viewer. `lean` and `yaw` in degrees.
import type { BoardId } from "../contract.ts";
export interface Place { at: [x: number, z: number]; yaw: number; lean: number; /** width of the oak block */ block: number; lift?: number; grip?: number }
export const PLACES: Record<BoardId, Place> = {
  tab5: { at: [-250, -70], yaw: 16, lean: 24, block: 74 },
  stopwatch: { at: [-112, 40], yaw: 8, lean: 34, block: 28, lift: 6 },
  sticks3: { at: [-38, 72], yaw: 4, lean: 28, block: 15, lift: 5 },
  atoms3: { at: [16, 88], yaw: 9, lean: 30, block: 15, lift: 4 },
  atoms3r: { at: [51, 82], yaw: -7, lean: 30, block: 15, lift: 4 },
  corep4x: { at: [122, 42], yaw: -8, lean: 28, block: 32, lift: 5 },
  mosaicox: { at: [14, -48], yaw: 0, lean: 26, block: 28, lift: 14 },
  d125: { at: [262, -78], yaw: -17, lean: 22, block: 110, grip: 0.42 },
};
export const LAPTOP = { at: [30, -255] as [number, number], w: 304, d: 212, lean: 20 };
export const BRICK = { at: [-208, 44] as [number, number], w: 40, d: 15, yaw: -16 };
export const DEVICE_IDS = Object.keys(PLACES) as BoardId[];
/** What the camera looks at (mm), from which side, and how far away it stands when a thing fills the view. */
export const FOCUS: Record<BoardId | "laptop" | "bench", { at: [number, number, number]; az: number; el: number }> = {
  bench: { at: [6, 40, -84], az: -3, el: 24 },
  laptop: { at: [30, 118, -365], az: 0, el: 20 },
  tab5: { at: [-248, 43, -82], az: 14, el: 22 },
  stopwatch: { at: [-112, 32, 34], az: 6, el: 30 },
  sticks3: { at: [-38, 29, 66], az: 4, el: 26 },
  atoms3: { at: [16, 17, 82], az: 8, el: 28 },
  atoms3r: { at: [51, 17, 76], az: -6, el: 28 },
  corep4x: { at: [122, 31, 34], az: -8, el: 26 },
  mosaicox: { at: [14, 42, -56], az: 0, el: 25 },
  d125: { at: [262, 57, -92], az: -15, el: 21 },
};
