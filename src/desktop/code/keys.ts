// Key names of platforms/web/browser-input.js ("Control+Shift+ArrowLeft", "Meta+z") to what the editor does.
import type { Motion, Unit } from "./buffer.ts";

export type Command = "undo" | "redo" | "cut" | "copy" | "selectAll" | "selectLine" | "selectWord" | "comment" | "indent" | "outdent" | "moveUp" | "moveDown" | "copyUp" | "copyDown" | "deleteLine" | "findNext" | "findPrevious" | "save" | "scrollUp" | "scrollDown" | "newline" | "escape";
export type Action = { move: Motion | "pageUp" | "pageDown"; extend: boolean } | { erase: Unit; forward: boolean } | Command;

export interface Key { name: string; control: boolean; alt: boolean; meta: boolean; shift: boolean }
/** A letter carries Shift in its case, except on a Mac under Command: `shift` tells whether the key is down. */
export function readKey(key: string, shift = false): Key {
  const [, control, alt, meta, shifted, name] = /^(Control\+)?(Alt\+)?(Meta\+)?(Shift\+)?([^]+)$/.exec(key)!;
  return { name: name!.length === 1 ? name!.toLowerCase() : name!, control: !!control, alt: !!alt, meta: !!meta, shift: !!shifted || shift || (name!.length === 1 && name !== name!.toLowerCase()) };
}

export function actionOf({ name, control, alt, meta, shift }: Key): Action | undefined {
  const word = control || alt, plain = !control && !alt && !meta, move = (motion: Motion | "pageUp" | "pageDown"): Action => ({ move: motion, extend: shift });
  switch (name) {
    case "ArrowLeft": return move(meta ? "home" : word ? "wordLeft" : "left");
    case "ArrowRight": return move(meta ? "lineEnd" : word ? "wordRight" : "right");
    case "ArrowUp": return meta ? move("top") : alt ? (shift ? "copyUp" : "moveUp") : control ? "scrollUp" : move("up");
    case "ArrowDown": return meta ? move("bottom") : alt ? (shift ? "copyDown" : "moveDown") : control ? "scrollDown" : move("down");
    case "Home": return move(control ? "top" : "home");
    case "End": return move(control ? "bottom" : "lineEnd");
    case "PageUp": return plain ? move("pageUp") : undefined;
    case "PageDown": return plain ? move("pageDown") : undefined;
    case "Backspace": return { erase: meta ? "line" : word ? "word" : "char", forward: false };
    case "Delete": return shift && plain ? "cut" : { erase: meta ? "line" : word ? "word" : "char", forward: true };
    case "Insert": return control ? "copy" : undefined;
    case "Enter": return plain ? "newline" : undefined;
    case "Tab": return plain ? (shift ? "outdent" : "indent") : undefined;
    case "Escape": return "escape";
    case "F3": return shift ? "findPrevious" : "findNext";
  }
  // Windows reports AltGr, which types characters, as Control and Alt together.
  if (alt || !(control || meta)) return undefined;
  if (shift) return ({ z: "redo", k: "deleteLine", d: "copyDown", g: "findPrevious" } as Record<string, Action>)[name];
  return ({ z: "undo", y: "redo", x: "cut", c: "copy", a: "selectAll", l: "selectLine", d: "selectWord", "/": "comment", "]": "indent", "[": "outdent", g: "findNext", s: "save" } as Record<string, Action>)[name];
}
