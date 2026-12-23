import { createSignal } from "solid-js";

export type Mode = "Heat" | "Cool" | "Auto";
export const MIN = 14;
export const MAX = 30;
export const STEP = 0.5;

/** A room and its temperatures. Everything that changes is a signal. */
function createRoom(name: string, mode: Mode, target: number, indoor: number, humidity: number, air: string) {
  const [getMode, setMode] = createSignal(mode);
  const [getTarget, setTarget] = createSignal(target);
  const [getIndoor, setIndoor] = createSignal(indoor);
  return {
    name, humidity, air, setMode,
    mode: getMode,
    target: getTarget,
    indoor: getIndoor,
    setTarget: (t: number) => setTarget(Math.min(MAX, Math.max(MIN, Math.round(t / STEP) * STEP))),
    /** 1 while heating, -1 while cooling, 0 when there is nothing to do */
    work() {
      const gap = getTarget() - getIndoor();
      if (gap > 0.05 && getMode() !== "Cool") return 1;
      if (gap < -0.05 && getMode() !== "Heat") return -1;
      return 0;
    },
    /** Called now and then: the room follows its thermostat. */
    live() {
      setIndoor((t) => Math.round((t + this.work() * 0.1) * 10) / 10);
    },
  };
}
export type Room = ReturnType<typeof createRoom>;

export const ROOMS: Room[] = [
  createRoom("Living room", "Cool", 21.5, 23.4, 45, "Good"),
  createRoom("Bedroom", "Heat", 18, 16.8, 52, "Fresh"),
  createRoom("Study", "Auto", 24, 24, 38, "Dry"),
];
