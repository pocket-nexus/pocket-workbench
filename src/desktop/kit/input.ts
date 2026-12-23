// The mouse. Nodes say what they do with it (`area`); once a frame the pointer goes to the node under it and up its parents.
// PocketUI's own input is made for fingers and a pad: a press there counts when it is lifted, a drag starts after a
// threshold, and there is no second button. A desktop needs all three at the down edge.
import { getOps } from "@pocketjs/framework/host";
import { nodeLayout, onScroll, pointer } from "@pocketjs/framework/input";
import { rootMirror, type NodeMirror } from "@pocketjs/framework/native-tree";
import { createSignal } from "solid-js";
import type { CursorKind } from "../cursors.ts";

export type CursorName = CursorKind;
/** A pointer event in one node's own pixels; `sx`, `sy` are the screen's. */
export interface Press { x: number; y: number; sx: number; sy: number; clicks: number; right: boolean; shift: boolean }
export interface Drag { move(p: Press): void; end?(p: Press): void }
export interface Area {
  /** any press on it or inside it, before the node it is for hears of it */
  touch?(): void;
  down?(p: Press): Drag | void;
  /** released where it was pressed */
  click?(p: Press): void;
  /** the right button */
  menu?(p: Press): void;
  /** the button was pressed elsewhere and is released here (a menu that was dragged open) */
  drop?(p: Press): void;
  /** called again and again while it is held */
  repeat?(): void;
  /** the pointer is on it or inside it */
  hover?(on: boolean): void;
  /** held down, with the pointer still on it */
  pressed?(on: boolean): void;
  move?(p: Press): void;
  /** true when it scrolled */
  wheel?(dx: number, dy: number, p: Press): boolean | void;
  cursor?: CursorName | ((x: number, y: number) => CursorName);
  tip?: string | (() => string | undefined);
}

const areas = new WeakMap<NodeMirror, Area>();
/** Nodes that are drawn away from where layout put them. */
const shifts = new WeakMap<NodeMirror, () => readonly [number, number]>();
const DOUBLE_CLICK = 26, NEAR = 5, HOLD = 20, AGAIN = 3, TIP = 34, LOOK_AGAIN = 12;

/** `ref={area({...})}`: what a node does with the pointer. */
export const area = (a: Area) => (node: NodeMirror) => { areas.set(node, a); };
export const shifted = (node: NodeMirror, by: () => readonly [number, number]) => { shifts.set(node, by); };

const [tip, setTip] = createSignal<{ text: string; x: number; y: number } | null>(null);
const [cursor, setCursor] = createSignal<CursorName>("default");
export { cursor, tip };
/** Screen position of the pointer, off the screen when there is none. */
export const at = { x: -100, y: -100 };
export const keys = { shift: false };

let path: NodeMirror[] = [], hovered: NodeMirror[] = [], buttons = 0, frame = 0;
let owner: NodeMirror | null = null, drag: Drag | null = null, over = false, heldSince = 0;
let last = { frame: -100, x: 0, y: 0, clicks: 0, node: null as NodeMirror | null };
let restSince = 0, moved = false, tipOf: NodeMirror | null = null;
let modal: { allows(path: readonly NodeMirror[]): boolean; outside(): void } | null = null;
/** While a menu is open the pointer sees nothing but it. A press elsewhere calls `outside` and does nothing more. */
export function setModal(next: typeof modal) { modal = next; path = []; }

function find(node: NodeMirror, id: number): NodeMirror | null {
  if (node.id === id) return node;
  for (let i = node.children.length - 1; i >= 0; i--) { const hit = find(node.children[i]!, id); if (hit) return hit; }
  return null;
}
/** The nodes under a point, the deepest first. */
function under(x: number, y: number): NodeMirror[] {
  const id = getOps().hitTestBounds?.(x, y) ?? 0, out: NodeMirror[] = [];
  if (id && path[0]?.id === id && path[0].parent) return path;
  for (let node = id ? find(rootMirror, id) : null; node; node = node.parent) out.push(node);
  return out;
}
/** Where a node's top left is on the screen. */
export function originOf(node: NodeMirror): readonly [number, number] {
  let x = 0, y = 0;
  for (let n: NodeMirror | null = node; n && n !== rootMirror; n = n.parent) {
    const box = nodeLayout(n), by = shifts.get(n)?.();
    x += (box?.x ?? 0) + (by?.[0] ?? 0); y += (box?.y ?? 0) + (by?.[1] ?? 0);
  }
  return [x, y];
}
export const sizeOf = (node: NodeMirror) => nodeLayout(node) ?? { x: 0, y: 0, w: 0, h: 0 };
function press(node: NodeMirror, right = false, clicks = 1): Press {
  const [x, y] = originOf(node);
  return { x: at.x - x, y: at.y - y, sx: at.x, sy: at.y, clicks, right, shift: keys.shift };
}
const first = (has: (a: Area) => unknown) => path.find((n) => { const a = areas.get(n); return a && has(a); }) ?? null;

function hoverOn(next: NodeMirror[]) {
  for (const n of hovered) if (!next.includes(n)) areas.get(n)?.hover?.(false);
  for (const n of next) if (!hovered.includes(n)) areas.get(n)?.hover?.(true);
  hovered = next;
}
function shape() {
  if (drag) return;
  for (const n of path) { const c = areas.get(n)?.cursor; if (!c) continue; if (typeof c === "string") return void setCursor(c); const [x, y] = originOf(n); return void setCursor(c(at.x - x, at.y - y)); }
  setCursor("default");
}
function down(right: boolean) {
  // What was clicked needs no explanation until the pointer moves again.
  setTip(null); restSince = Infinity;
  if (modal && !modal.allows(path)) { modal.outside(); path = under(at.x, at.y); return; }
  for (let i = path.length - 1; i >= 0; i--) areas.get(path[i]!)?.touch?.();
  if (right) { const n = first((a) => a.menu); if (n) areas.get(n)!.menu!(press(n, true)); return; }
  const node = first((a) => a.down || a.click || a.repeat); if (!node) return;
  const again = node === last.node && frame - last.frame < DOUBLE_CLICK && Math.abs(at.x - last.x) < NEAR && Math.abs(at.y - last.y) < NEAR;
  last = { frame, x: at.x, y: at.y, clicks: again ? last.clicks + 1 : 1, node };
  const a = areas.get(node)!; owner = node; over = true; heldSince = frame;
  a.pressed?.(true); drag = a.down?.(press(node, false, last.clicks)) ?? null; a.repeat?.();
}
function up() {
  const node = owner; if (!node) return;
  const a = areas.get(node); owner = null; const held = drag; drag = null;
  a?.pressed?.(false); held?.end?.(press(node, false, last.clicks));
  if (over && node.parent) a?.click?.(press(node, false, last.clicks));
  else if (!held) { const target = first((x) => x.drop); if (target) areas.get(target)!.drop!(press(target)); }
}

/** Once a frame, before anything else reads what it changes. */
export function pump() {
  frame++;
  const p = pointer();
  if (!p) { if (at.x >= 0) { at.x = at.y = -100; path = []; hoverOn([]); setTip(null); } if (buttons & 1) { over = false; up(); } buttons = 0; return; }
  moved = p.x !== at.x || p.y !== at.y; at.x = p.x; at.y = p.y;
  const pressed = p.buttons & ~buttons, released = buttons & ~p.buttons; buttons = p.buttons;
  // A still pointer looks again now and then: a window may have opened under it.
  if (moved || pressed || released || frame % LOOK_AGAIN === 0) {
    path = under(at.x, at.y); if (modal && !modal.allows(path)) path = [];
    if (owner) { const on = path.includes(owner); if (on !== over) { over = on; areas.get(owner)?.pressed?.(on); } }
    if (!owner || !drag) hoverOn(path);
    if (tip() && !path.includes(tipOf!)) setTip(null);
    shape();
  }
  if (moved) {
    restSince = frame; if (tip()) setTip(null);
    if (drag && owner) drag.move(press(owner, false, last.clicks));
    else if (!owner) { const n = first((a) => a.move); if (n) areas.get(n)!.move!(press(n)); }
  } else if (!buttons && frame - restSince === TIP) {
    const n = first((a) => a.tip), t = n && areas.get(n)!.tip, text = typeof t === "function" ? t() : t;
    if (text) { tipOf = n; setTip({ text, x: at.x, y: at.y }); }
  }
  if (pressed & 1) down(false); else if (pressed & 2) down(true);
  if (owner && over && frame - heldSince > HOLD && (frame - heldSince) % AGAIN === 0) areas.get(owner)?.repeat?.();
  if (released & 1) up();
}
export function listenWheel() {
  return onScroll((e) => {
    setTip(null);
    for (const n of path) if (areas.get(n)?.wheel?.(e.dx, e.dy, press(n))) return true;
    return false;
  });
}
