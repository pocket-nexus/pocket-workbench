// The keyboard. Whoever has it sits on a stack: an open menu, then the field or part that was clicked, then the window.
import { onTextEvent, type TextEvent } from "@pocketjs/framework/input";
import { createSignal } from "solid-js";
import { keys } from "./input.ts";

export type { TextEvent };
/** true when the event was used */
export type KeyHandler = (event: TextEvent) => boolean | void;
export interface Typist { key: KeyHandler; focus?(on: boolean): void }

const [typist, setTypist] = createSignal<Typist | null>(null);
export { typist };
/** Give the keyboard to a field or a part. */
export function focusOn(next: Typist | null) {
  const before = typist(); if (before === next) return;
  before?.focus?.(false); setTypist(() => next); next?.focus?.(true);
}

const grabs: KeyHandler[] = [], shortcuts: KeyHandler[] = [];
const add = (list: KeyHandler[], handler: KeyHandler) => { list.push(handler); return () => { const i = list.lastIndexOf(handler); if (i >= 0) list.splice(i, 1); }; };
/** Every key goes here first while it is on (an open menu). */
export const grabKeys = (handler: KeyHandler) => add(grabs, handler);
/** Asked after the field, the newest first. */
export const onShortcut = (handler: KeyHandler) => add(shortcuts, handler);

/** `first` hears a key before the field that has the keyboard. */
export function listenKeys(first: KeyHandler) {
  return onTextEvent((event) => {
    if (event.kind === "key" && event.key === "Shift") keys.shift = event.pressed;
    const grab = grabs[grabs.length - 1];
    if (grab) { grab(event); return true; }
    if (first(event) || typist()?.key(event)) return true;
    for (let i = shortcuts.length - 1; i >= 0; i--) if (shortcuts[i]!(event)) return true;
    return false;
  });
}

/** "Control+s" and "Meta+s" are the same shortcut, so both kinds of keyboard work. */
export const chord = (event: TextEvent): string => (event.kind === "key" && event.pressed ? event.key.replace(/^(?:Control\+|Meta\+)/, "Mod+").replace(/\+([A-Z])$/, (_, c: string) => `+${c.toLowerCase()}`) : "");
