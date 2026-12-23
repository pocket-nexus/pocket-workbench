import { Show } from "solid-js";
import { look } from "../themes/look.ts";
import { tip } from "./input.ts";
import { Label, Part } from "./Part.tsx";
import { widthOf } from "./text.ts";

export function Tooltip() {
  const face = () => (look().shell === "dock" ? look().ui.face.caption : look().ui.face.body);
  return <Show when={tip()}>{(t) => {
    const w = () => Math.ceil(widthOf(t().text, face().slot)) + 10, h = () => face().line + 4, below = () => t().y + 22 + h() > 640;
    return <Part part="tooltip" height={h()} class="absolute flex-row items-center justify-center" style={{ insetL: Math.round(Math.max(2, Math.min(t().x, 1022 - w()))), insetT: Math.round(below() ? t().y - h() - 6 : t().y + 21), width: w(), hitPass: 1 }}><Label face={face()}>{t().text}</Label></Part>;
  }}</Show>;
}
