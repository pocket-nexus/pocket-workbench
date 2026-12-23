import { createMemo, createSignal } from "solid-js";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";

export const COLORS = { level: "#4a94ec", flow: "#1fae8c", pressure: "#d98a1f", alarm: "#ff5b5b", good: "#45d483" };
/** Full scale of the instruments, and the pressure that raises the alarm. */
export const MAX = { level: 100, flow: 120, pressure: 10 };
export const PRESSURE_LIMIT = 8;

/** Percent of the tank that one m³/h moves in a frame. Real tanks are slower. */
const FILL = 0.0012;
/** How fast a pump follows its set speed. */
const INERTIA = 0.03;

/** The machine: two pumps fill a tank, a drain empties it. */
export function createPlant() {
  const pumps = [createSignal(true), createSignal(true)] as const;
  const [drain, setDrain] = createSignal(true);
  const [speed, setSpeed] = createSignal(0.6);
  const [turning, setTurning] = createSignal([0.6, 0.6]); // what each pump does right now, 0 to 1
  const [level, setLevel] = createSignal(55);

  const inflow = () => (turning()[0]! + turning()[1]!) * 55;
  const outflow = () => (drain() ? 75 * Math.sqrt(level() / 100) : 0);
  const pressure = () => (turning()[0]! ** 2 + turning()[1]! ** 2) * 3.8 + level() * 0.018;

  onFrame(() => {
    setTurning((t) => t.map((v, i) => {
      const goal = pumps[i]![0]() ? speed() : 0;
      return Math.abs(goal - v) < 0.0005 ? goal : v + (goal - v) * INERTIA;
    }));
    setLevel((l) => Math.min(100, Math.max(0, l + (inflow() - outflow()) * FILL)));
    // Interlocks: the machine protects itself.
    if (level() > 97) pumps.forEach(([, set]) => set(false));
    if (level() < 3) setDrain(false);
  });

  const alarm = createMemo(() => {
    if (pressure() > PRESSURE_LIMIT) return "Pressure high";
    if (level() > 90) return pumps.some(([on]) => on()) ? "Tank nearly full" : "Tank full, pumps off";
    if (level() < 10) return drain() ? "Tank nearly empty" : "Tank low, drain shut";
    return "";
  });
  return { pumps, drain, setDrain, speed, setSpeed, turning, level, inflow, outflow, pressure, alarm };
}
export type Plant = ReturnType<typeof createPlant>;
