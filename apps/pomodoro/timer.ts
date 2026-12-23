// The rules of the timer. A step takes a state and returns the next one, so the screen only has to show it.

/** Minutes of focus: key B steps through them. The first is short so that you can watch it finish. */
export const LENGTHS = [1, 15, 25, 50];
export const SESSIONS = 4;
/** Seconds the finish animation plays. */
export const CHEER = 4;

export type Phase = "focus" | "break" | "rest";
export interface Timer {
  phase: Phase;
  minutes: number;
  /** seconds left of this phase */
  left: number;
  running: boolean;
  /** focus sessions finished since the last long rest */
  done: number;
  /** seconds left of the finish animation */
  cheer: number;
}

/** 25 minutes of focus earn 5 of break, and a rest of 15 after the fourth. */
const SHARE: Record<Phase, number> = { focus: 1, break: 1 / 5, rest: 3 / 5 };
export const total = (t: Timer) => t.minutes * 60 * SHARE[t.phase];

const enter = (t: Timer, phase: Phase): Timer => ({ ...t, phase, left: total({ ...t, phase }), running: false });
const next = (t: Timer): Timer => {
  if (t.phase === "focus") return enter(t, t.done === SESSIONS ? "rest" : "break");
  return enter(t.phase === "rest" ? { ...t, done: 0 } : t, "focus");
};

export const newTimer = (): Timer => enter({ phase: "focus", minutes: LENGTHS[0]!, left: 0, running: false, done: 0, cheer: 0 }, "focus");
export const paused = (t: Timer) => !t.running && t.left < total(t);
export const canChooseLength = (t: Timer) => t.phase === "focus" && !t.running && t.left === total(t);

export const startOrPause = (t: Timer): Timer => ({ ...t, running: !t.running, cheer: 0 });

export function lengthOrSkip(t: Timer): Timer {
  if (!canChooseLength(t)) return next({ ...t, cheer: 0 });
  const minutes = LENGTHS[(LENGTHS.indexOf(t.minutes) + 1) % LENGTHS.length]!;
  return enter({ ...t, minutes, cheer: 0 }, "focus");
}

export function tick(t: Timer, seconds: number): Timer {
  if (t.cheer > 0) return { ...t, cheer: Math.max(0, t.cheer - seconds) };
  if (!t.running) return t;
  if (t.left > seconds) return { ...t, left: t.left - seconds };
  return { ...next({ ...t, done: t.phase === "focus" ? t.done + 1 : t.done }), cheer: CHEER };
}
