// What the desktop says about boards and builds.
import type { DeviceState, DeviceStatus, Diagnostic } from "../../contract.ts";

const STATES: Record<DeviceState, string> = { off: "Off", booting: "Starting", running: "Running", paused: "Paused", building: "Building", failed: "Crashed", hung: "Not responding" };
export const stateWord = (s: DeviceStatus | undefined) => (s ? STATES[s.state] : "Not connected");
export const isOn = (s: DeviceStatus | undefined) => !!s && s.state !== "off";
/** An app runs on it, or waits in the middle of running. */
export const isAlive = (s: DeviceStatus | undefined) => isOn(s) && s!.state !== "failed" && s!.state !== "hung";
export const toneOf = (s: DeviceStatus | undefined): "good" | "warn" | "bad" | undefined => (!s || s.state === "off" ? undefined : s.state === "failed" || s.state === "hung" ? "bad" : s.state === "running" ? "good" : "warn");

/** A board that stopped by itself says more than fits on a line: what happened comes first, then where. */
export const firstLine = (text: string) => text.split("\n", 1)[0]!;
/** The first place in a stack trace that is in one of `files`. */
export function placeIn(trace: string, files: readonly string[]): { file: string; line: number; column: number } | undefined {
  for (const [, file, line, column] of trace.matchAll(/([\w./-]+):(\d+):(\d+)/g)) if (files.includes(file!)) return { file: file!, line: +line!, column: +column! };
  return undefined;
}

export const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? "" : "s"}`;
export const sizeWord = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
const SETTING = /^(?:export )?const ([A-Z][A-Z0-9_]*)\b.*?= ?(?=["'\d])/;
/** The setting of an application a visitor should try first: a constant in capitals with a plain value, a color when there is one. The size of the screen is none. `column` is where its value begins; both start at 1. */
export function firstSetting(text: string): { name: string; line: number; column: number; isColor: boolean } | undefined {
  const all = text.split("\n").flatMap((line, i) => {
    const found = SETTING.exec(line); if (!found || /^(?:WIDTH|HEIGHT)$/.test(found[1]!)) return [];
    return [{ name: found[1]!, line: i + 1, column: found[0].length + 1, isColor: /^["']#/.test(line.slice(found[0].length)) }];
  });
  return all.find((s) => s.isColor) ?? all[0];
}
export const errorsIn = (all: readonly Diagnostic[]) => all.filter((d) => d.severity === "error");
