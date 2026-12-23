// The open windows: where each one is, which is in front, which has the keyboard. One window for each application.
import { createEffect, createMemo, createSignal, on, type Accessor, type JSX } from "solid-js";
import { hostViewport, getOps } from "@pocketjs/framework/host";
import type { BoardId } from "../contract.ts";
import type { IconName } from "./icon-names.ts";
import { focusOn, typist, type KeyHandler, type Typist } from "./kit/keys.ts";
import type { MenuTitle } from "./kit/menu.ts";
import { cascaded, fitted, moved, placed, type Rect, type Size } from "./lib/geometry.ts";
import { front, lowered, raised, removed } from "./lib/stack.ts";
import { look } from "./themes/look.ts";

/** A board's own window. */
export type SimId = `sim:${BoardId}`;
/** "screen" is the simulator of the board in use, whichever that is. */
export type AppId = "code" | "devtools" | "console" | "screen" | "devices" | "explorer" | "appearance" | "about" | "usb" | SimId;
export interface App {
  id: AppId;
  title: string;
  icon: IconName;
  size: Size;
  min: Size;
  /** where it opens the first time */
  at: { x: number; y: number };
  /** false: neither the size nor the zoom button does anything */
  fixed?: boolean;
  view(p: { win: Win }): JSX.Element;
}
export interface Win {
  readonly app: App;
  rect: Accessor<Rect>; setRect(r: Rect): void;
  hidden: Accessor<boolean>;
  /** where it was before it filled the screen */
  zoomedFrom: Accessor<Rect | null>;
  title: Accessor<string>; setTitle(t: string): void;
  menus: Accessor<MenuTitle[]>; setMenus(m: Accessor<MenuTitle[]>): void;
  /** keys nothing inside the window used */
  keys: KeyHandler | null;
  /** what had the keyboard when the window was last in front */
  typist: Typist | null;
  size: Accessor<Size>;
  /** its visitor put it where it is */
  moved: boolean;
}

const screen = () => hostViewport(getOps()) ?? { w: 1024, h: 640 };
/** The part of the screen windows may use. The dock lies over it, as it does on a Mac. */
export const workArea = (): Rect => { const { w, h } = screen(), l = look(); return { x: 0, y: l.top, w, h: h - l.top - l.bottom }; };
/** What a window fills when it is zoomed: beside the dock. */
const zoomArea = (): Rect => { const a = workArea(); return look().shell === "dock" ? { ...a, h: a.h - DOCK } : a; };
export const DOCK = 60;

const apps = new Map<AppId, App>(), isSim = (id: AppId): id is SimId => id.startsWith("sim:");
let simulator: { make: (id: SimId) => App; current: () => SimId };
export const registerApps = (list: readonly App[], sims: typeof simulator) => { for (const a of list) apps.set(a.id, a); simulator = sims; };
export const appOf = (id: AppId): App => apps.get(id) ?? simulator.make(id as SimId);
const meant = (id: AppId): AppId => (id === "screen" ? simulator.current() : id);
export const allApps = () => [...apps.values()];

const [windows, setWindows] = createSignal<readonly Win[]>([]);
const [order, setOrder] = createSignal<readonly AppId[]>([]);
/** in the order they were opened */
export { windows, order };
export const windowOf = (id: AppId) => windows().find((w) => w.app.id === meant(id));
const hidden = (id: AppId) => windowOf(id)?.hidden() ?? true;
const [desktopHas, setDesktopHas] = createSignal(false);
/** The window with the keyboard; none when the desktop itself was clicked last. */
export const active = createMemo<Win | undefined>(() => (desktopHas() ? undefined : windowOf(front(order(), hidden) ?? ("" as AppId))));
export const depth = (id: AppId) => order().indexOf(id);

const minimumOf = (w: Win): Size => { const f = look().frame; return { w: w.app.min.w + f.l + f.r, h: w.app.min.h + f.t + f.b }; };

function create(app: App): Win {
  const f = look().frame, outer = { w: app.size.w + f.l + f.r, h: app.size.h + f.t + f.b };
  const taken = windows().filter((w) => !w.hidden()).map((w) => w.rect());
  const [rect, setRect] = createSignal(placed(outer, app.at, taken, workArea(), app.min)), [isHidden, hide] = createSignal(false), [from, setFrom] = createSignal<Rect | null>(null);
  const [title, setTitle] = createSignal(app.title), [menus, setMenus] = createSignal<Accessor<MenuTitle[]>>(() => []);
  const win: Win & { hide(v: boolean): void; setFrom(r: Rect | null): void } = {
    app, rect, setRect: (r) => void setRect(r), hidden: isHidden, hide: (v) => void hide(v), zoomedFrom: from, setFrom: (r) => void setFrom(r), title, setTitle: (t) => void setTitle(t),
    menus: () => menus()(), setMenus: (m) => void setMenus(() => m), keys: null, typist: null, size: () => rect(), moved: false,
  };
  return win;
}
type Inner = Win & { hide(v: boolean): void; setFrom(r: Rect | null): void };

export function open(asked: AppId): Win {
  const id = meant(asked);
  let win = windowOf(id);
  if (!win) { const made = create(appOf(id)); win = made; setWindows((all) => [...all, made]); }
  (win as Inner).hide(false); setDesktopHas(false); setOrder((o) => raised(o, id));
  return win;
}
export const raise = (w: Win) => { setDesktopHas(false); setOrder((o) => raised(o, w.app.id)); };
export function close(w: Win) { w.typist = null; if (typist() && active() === w) focusOn(null); setWindows((all) => all.filter((x) => x !== w)); setOrder((o) => removed(o, w.app.id)); }
export const minimize = (w: Win) => (w as Inner).hide(true);
export const desktopTakesKeys = () => setDesktopHas(true);
export const nextWindow = () => { const w = active(); if (w) setOrder((o) => lowered(o, w.app.id)); else setDesktopHas(false); };
/** What a click on a window's button in the taskbar does. */
export const toggle = (w: Win) => { if (active() === w) minimize(w); else open(w.app.id); };
/** Every window out of the way, or all of them back. */
export function showDesktop() { const some = windows().some((w) => !w.hidden()); for (const w of windows()) (w as Inner).hide(some); }

export function zoom(w: Win) {
  if (w.app.fixed) return;
  const back = w.zoomedFrom(); raise(w);
  (w as Inner).setFrom(back ? null : w.rect()); w.setRect(back ? fitted(back, workArea(), minimumOf(w)) : zoomArea());
}
/** A zoomed window that is dragged or resized is an ordinary one again. */
export const unzoom = (w: Win) => (w as Inner).setFrom(null);
export const moveTo = (w: Win, x: number, y: number) => { w.moved = true; w.setRect(moved(w.rect(), x, y, workArea())); };

/** Two windows that fill the screen side by side: the text, and what it does. They keep their places through a change of theme, until one is moved. */
let paired: readonly [AppId, SimId] | null = null;
const GAP = 6;
export function pair(left: AppId, right: SimId, again = false) {
  for (const w of windows()) if (isSim(w.app.id) && w.app.id !== right && !w.moved) close(w);
  const old = windowOf(left), b = open(right), a = open(left); if (old?.moved && !again) return; paired = [left, right];
  const f = look().frame, all = zoomArea(), { size } = b.app, w = Math.ceil(size.w) + f.l + f.r, h = Math.min(Math.ceil(size.h) + f.t + f.b, all.h - 2 * GAP);
  for (const x of [a, b]) { (x as Inner).setFrom(null); x.moved = false; }
  a.setRect({ x: GAP, y: all.y + GAP, w: all.w - w - 3 * GAP, h: all.h - 2 * GAP }); b.setRect({ x: all.w - w - GAP, y: all.y + GAP, w, h });
}
export const minimum = minimumOf;

export function cascade() { const shown = order().map((id) => windowOf(id)!).filter((w) => !w.hidden()); cascaded(shown.map((w) => w.app.size), workArea(), { w: 200, h: 120 }).forEach((r, i) => { unzoom(shown[i]!); shown[i]!.setRect(r); }); }
/** Another theme has other frames and strips: the content keeps its size, and every window stays reachable. */
export function refit(before: { l: number; t: number; r: number; b: number }) {
  const both = paired?.map(windowOf); if (paired && both!.every((w) => w && !w.moved && !w.hidden() && !w.zoomedFrom())) { const front = active(); pair(...paired); if (front) raise(front); }
  const f = look().frame, dw = f.l + f.r - before.l - before.r, dh = f.t + f.b - before.t - before.b;
  for (const w of windows()) { if (both?.includes(w)) continue; const r = w.rect(); w.setRect(w.zoomedFrom() ? zoomArea() : fitted({ ...r, w: r.w + dw, h: r.h + dh }, workArea(), minimumOf(w))); }
}

/** The keyboard follows the front window; each window remembers which of its fields had it. */
export const followFocus = () => createEffect(on(active, (w) => focusOn(w?.typist ?? null)));
/** A click into a field or a part of a window. */
export function type(w: Win, t: Typist | null) { w.typist = t; if (active() === w) focusOn(t); }
