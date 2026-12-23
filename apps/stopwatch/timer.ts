import { createSignal } from "solid-js";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";

/** The board runs 60 frames a second, and a frame is the stopwatch's unit of time. */
export const SECOND = 60;
export const MINUTE = 60 * SECOND;

export interface Lap { number: number; end: number; length: number }

const two = (n: number) => String(Math.floor(n)).padStart(2, "0");
export const clock = (frames: number) => `${two((frames / MINUTE) % 100)}:${two((frames / SECOND) % 60)}`;
export const hundredths = (frames: number) => `.${two(((frames % SECOND) * 100) / SECOND)}`;

export function createTimer() {
  const [elapsed, setElapsed] = createSignal(0);
  const [running, setRunning] = createSignal(false);
  const [laps, setLaps] = createSignal<Lap[]>([]);
  const lapStart = () => laps().at(-1)?.end ?? 0;
  onFrame(() => {
    if (running()) setElapsed((f) => f + 1);
  });
  return {
    elapsed, running, laps,
    lapTime: () => elapsed() - lapStart(),
    toggle: () => setRunning((on) => !on),
    /** While running this ends a lap, otherwise it clears everything. */
    lapOrReset() {
      if (running()) {
        const end = elapsed();
        setLaps((all) => [...all, { number: all.length + 1, end, length: end - lapStart() }]);
      } else {
        setElapsed(0);
        setLaps([]);
      }
    },
  };
}
export type Timer = ReturnType<typeof createTimer>;
