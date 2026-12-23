// Where the thumb of a scroll bar is, and what a drag of it means.
import type { PartScroll } from "../parts.ts";

export interface Thumb { at: number; size: number }
export const furthest = (s: PartScroll) => Math.max(0, s.total - s.view);
/** The thumb in a track of `track` pixels; null when everything is in view. */
export function thumbOf(s: PartScroll, track: number, least: number): Thumb | null {
  if (furthest(s) <= 0 || track < least) return null;
  const size = Math.max(least, Math.round((track * s.view) / s.total));
  return { size, at: Math.round(((track - size) * Math.min(s.top, furthest(s))) / furthest(s)) };
}
/** The scroll position that puts the thumb's beginning at `at`. */
export const topAt = (s: PartScroll, track: number, thumb: Thumb, at: number) => Math.round((furthest(s) * Math.min(Math.max(at, 0), track - thumb.size)) / Math.max(1, track - thumb.size));
