// One line of text with a caret and a selection. Each function returns the next state.
export interface Entry { text: string; caret: number; /** the other end of the selection */ anchor: number }

export const entry = (text: string): Entry => ({ text, caret: text.length, anchor: text.length });
export const typed = (e: Entry, text: string): Entry => { const a = Math.min(e.caret, e.anchor), z = Math.max(e.caret, e.anchor), at = a + text.length; return { text: e.text.slice(0, a) + text + e.text.slice(z), caret: at, anchor: at }; };
export const selection = (e: Entry) => e.text.slice(Math.min(e.caret, e.anchor), Math.max(e.caret, e.anchor));
const to = (e: Entry, caret: number, extend: boolean): Entry => ({ ...e, caret, anchor: extend ? e.anchor : caret });
const wordLeft = (text: string, at: number) => /\w*\W*$/.exec(text.slice(0, at))!.index;
const wordRight = (text: string, at: number) => at + /^\W*\w*/.exec(text.slice(at))![0].length;

/** What a key does to the line, or null when it is not for a field. Key names are those of browser-input.js. */
export function pressed(e: Entry, name: string): Entry | null {
  const key = name.replace(/Shift\+/, ""), extend = key !== name, some = e.caret !== e.anchor;
  switch (key) {
    case "ArrowLeft": return to(e, some && !extend ? Math.min(e.caret, e.anchor) : Math.max(0, e.caret - 1), extend);
    case "ArrowRight": return to(e, some && !extend ? Math.max(e.caret, e.anchor) : Math.min(e.text.length, e.caret + 1), extend);
    case "Control+ArrowLeft": case "Alt+ArrowLeft": return to(e, wordLeft(e.text, e.caret), extend);
    case "Control+ArrowRight": case "Alt+ArrowRight": return to(e, wordRight(e.text, e.caret), extend);
    case "Home": case "Meta+ArrowLeft": return to(e, 0, extend);
    case "End": case "Meta+ArrowRight": return to(e, e.text.length, extend);
    case "Backspace": return some ? typed(e, "") : typed({ ...e, anchor: Math.max(0, e.caret - 1) }, "");
    case "Delete": return some ? typed(e, "") : typed({ ...e, anchor: Math.min(e.text.length, e.caret + 1) }, "");
    case "Control+Backspace": case "Alt+Backspace": return typed({ ...e, anchor: some ? e.anchor : wordLeft(e.text, e.caret) }, "");
    case "Control+a": case "Meta+a": return { ...e, anchor: 0, caret: e.text.length };
    default: return null;
  }
}
