// What the desktop says about the board on the cable.
import type { Usb } from "../../contract.ts";

/** Connected, or about to be: the pickers list it. */
export const isThere = (u: Usb) => !!u.board && u.state !== "none";
export const percent = (part: number | undefined) => (part === undefined ? "" : ` ${Math.floor(part * 100)}%`);
export interface Step { label: string; is: "done" | "now" | "next"; part?: number }
/** What happens to a board while something is written to it. The runtime is a step only when it is written. */
export function stepsOf(u: Usb, app: string): Step[] {
  const all = [...(u.runtime === undefined || u.step === "runtime" ? [["runtime", "The PocketJS runtime, once for this board"] as const] : []), ["app", `The app: ${app}`] as const, ["start", "Start it"] as const], at = all.findIndex(([id]) => id === u.step);
  return all.map(([, label], i) => ({ label, is: at < 0 || i > at ? "next" : i < at ? "done" : "now", ...(i === at && u.part !== undefined ? { part: u.part } : {}) }));
}
/** For a status bar. */
export function usbWord(u: Usb, name: string): string {
  switch (u.state) {
    case "none": return "Not connected"; case "asking": return "Waiting for a port"; case "checking": return "Looking at the board"; case "which": return "Which board is it?"; case "failed": return `${name || "USB"}: ${u.error ?? "stopped"}`;
    case "ready": return u.project ? `Running on the ${name}, over USB` : `${name} is connected`;
    case "writing": return u.step === "runtime" ? `Preparing the ${name}:${percent(u.part)}` : u.step === "start" ? `Starting the ${name}` : `Writing to the ${name}:${percent(u.part)}`;
  }
}
