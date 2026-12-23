// The place of a part (parts.ts) in a window: it brings the mouse, the wheel, the keyboard and a scroll bar.
import { createSignal, untrack, type JSX } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import type { PartHandle, PartProps, PartScroll } from "../parts.ts";
import { look, metric } from "../themes/look.ts";
import { type as giveKeys, type Win } from "../windows.ts";
import { area, type Press } from "./input.ts";
import type { Typist } from "./keys.ts";
import { ScrollBar } from "./ScrollBar.tsx";
import type { StyleObject } from "./style.ts";

const CURSOR = { default: "default", text: "text", pointer: "pointer" } as const;
interface HostProps {
  win: Win; width: number; height: number;
  /** false: the part never scrolls */
  bar?: boolean;
  /** it has the keyboard when the window opens */
  first?: boolean;
  menu?: (p: Press) => void;
  style?: StyleObject;
  children: (part: Required<PartProps>) => JSX.Element;
}
export function PartHost(p: HostProps) {
  const [scroll, setScroll] = createSignal<PartScroll>({ top: 0, total: 0, view: 0 }), scrolls = p.bar !== false; let part: PartHandle = {};
  const typist: Typist = { key: (e) => part.key?.(e) ?? false, focus: (on) => part.focus?.(on) };
  const tell = (kind: "down" | "move" | "up" | "hover", e: Press) => part.pointer?.(kind, e.x, e.y, { clicks: e.clicks, shift: e.shift, right: e.right });
  const width = () => p.width - (scrolls ? metric().scrollbar : 0);
  const props: Required<PartProps> = {
    get width() { return width(); }, get height() { return p.height; }, get colors() { return look().code; },
    handle: (h) => { part = h; if (p.first) giveKeys(p.win, typist); },
    onScroll: (s) => { const old = scroll(); if (old.top !== s.top || old.total !== s.total || old.view !== s.view) setScroll(s); },
  };
  return (
    <View class="absolute overflow-hidden" style={{ width: p.width, height: p.height, bgColor: look().code.ground, ...p.style }}>
      <View class="absolute left-0 top-0 overflow-hidden" style={{ width: width(), height: p.height }} ref={area({
        down: (e) => { giveKeys(p.win, typist); tell("down", e); return { move: (q) => tell("move", q), end: (q) => tell("up", q) }; },
        menu: (e) => { giveKeys(p.win, typist); tell("down", e); p.menu?.(e); },
        move: (e) => tell("hover", e), hover: (on) => { if (!on) part.pointer?.("leave", -1, -1, { clicks: 0, shift: false, right: false }); },
        wheel: (dx, dy) => { part.wheel?.(dx, dy); return !!part.wheel; }, cursor: (x, y) => CURSOR[part.cursor?.(x, y) ?? "default"] })}>
        {untrack(() => p.children(props))}
      </View>
      {scrolls ? <ScrollBar scroll={scroll()} height={p.height} to={(top) => part.scrollTo?.(top)} style={{ posType: 1, insetR: 0, insetT: 0 }} /> : null}
    </View>
  );
}
