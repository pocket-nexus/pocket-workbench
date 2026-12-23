import { For, Show } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import { look, metric } from "../themes/look.ts";
import { Label, Part } from "./Part.tsx";
import { line, over, picture, rgb, textureSide, CLEAR, type Rgba } from "./pixels.ts";

/** A cell without a width takes what is left. */
export interface Cell { text: string; width?: number; tone?: "good" | "warn" | "bad"; }
const GRIP = 13;
/** The corner that says the window can be pulled: three ridges on Windows 98, a triangle of dots on XP. A Mac window has its own. */
function grip(): string {
  if (look().id === "luna") return picture("grip-luna", GRIP, GRIP, (x, y) => {
    for (const [cx, cy] of [[9, 1], [5, 5], [9, 5], [1, 9], [5, 9], [9, 9]] as const) { if (x >= cx && x < cx + 2 && y >= cy && y < cy + 2) return rgb("#b8b4a3"); if (x >= cx + 1 && x < cx + 3 && y >= cy + 1 && y < cy + 3) return rgb("#ffffff"); }
    return CLEAR;
  });
  return picture("grip-classic", GRIP, GRIP, (x, y) => { let c: Rgba = CLEAR; for (const d of [0, 4, 8]) { c = over([255, 255, 255, line(x, y, 13, d, d, 13, 0.9)], c); c = over([128, 128, 128, line(x, y, 13, d + 1.4, d + 1.4, 13, 1.6)], c); } return c; });
}
export function StatusBar(p: { cells: readonly Cell[] }) {
  const ends = () => look().id !== "luna";
  return (
    <Part part="status" height={metric().status} class="absolute left-0 right-0 bottom-0 flex-row items-center" style={{ paddingL: look().id === "aqua" ? 8 : 1, paddingR: 16, paddingT: 2 }}>
      <For each={p.cells}>{(cell, i) => (
        <>
          <Show when={i() && look().id === "luna"}><View class="w-[2] h-[14] flex-row" style={{ shrink: 0 }}><View class="w-[1] h-full bg-[#c5c2b2]" /><View class="w-[1] h-full bg-white" /></View></Show>
          <Part part="status.cell" height={metric().status - 3} class="flex-row items-center overflow-hidden" style={{ paddingL: 5, paddingR: 5, marginR: ends() ? 2 : 0, ...(cell.width ? { width: cell.width, shrink: 0 } : { grow: 1, width: 0 }) }}><Label tone={cell.tone}>{cell.text}</Label></Part>
        </>
      )}</For>
      <Show when={look().id !== "aqua"}><Image src={grip()} class="absolute right-0 bottom-0" style={{ width: textureSide(GRIP), height: textureSide(GRIP), insetR: GRIP - textureSide(GRIP), insetB: GRIP - textureSide(GRIP), hitPass: 1 }} /></Show>
    </Part>
  );
}
