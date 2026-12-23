import { createMemo, createSignal } from "solid-js";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { TRACKS } from "./tracks";

const FRAMES_PER_SECOND = 60;

/** The shelf is a circle: after the last track comes the first. */
export const wrap = (n: number) => ((n % TRACKS.length) + TRACKS.length) % TRACKS.length;

/** Which record is on, whether it turns, and how far it is. */
export function createPlayer() {
  // Counts on past the last track and below zero.
  const [place, setPlace] = createSignal(0);
  const [playing, setPlaying] = createSignal(true);
  const [seconds, setSeconds] = createSignal(0);
  const index = createMemo(() => wrap(place()));
  const track = () => TRACKS[index()]!;
  const go = (to: number) => {
    if (to === place()) return;
    setPlace(to);
    setSeconds(0);
  };
  onFrame(() => {
    if (!playing()) return;
    if (seconds() >= track().seconds) go(place() + 1);
    else setSeconds((s) => s + 1 / FRAMES_PER_SECOND);
  });
  return {
    place, index, track, playing, seconds, go,
    toggle: () => setPlaying((on) => !on),
    progress: () => seconds() / track().seconds,
    seek: (part: number) => setSeconds(Math.min(track().seconds - 1, Math.max(0, part * track().seconds))),
  };
}
export type Player = ReturnType<typeof createPlayer>;
