// The keyboard of the page. While the laptop is in front, a hidden text field takes it, so that layouts and input methods work.
import type { TextEvent } from "../contract.ts";
export interface KeyboardUse { typing(): boolean; text(event: TextEvent): void; /** for the page or a board; true when used */ key(code: string, down: boolean, again: boolean): boolean }
export function keyboard(use: KeyboardUse): { focus(on: boolean): void } {
  const field = document.createElement("textarea"); field.setAttribute("aria-label", "Laptop keyboard"); field.setAttribute("autocapitalize", "off"); field.setAttribute("autocomplete", "off"); field.spellcheck = false; field.tabIndex = -1;
  field.style.cssText = "position:fixed;left:50%;top:50%;width:1px;height:1px;opacity:0;pointer-events:none;resize:none;border:0;padding:0;font-size:16px"; document.body.append(field);
  let composing = false; const held = new Set<string>();
  field.addEventListener("compositionstart", () => { composing = true; });
  field.addEventListener("compositionupdate", (e) => { const text = e.data ?? ""; use.text({ kind: "composition", text, selectionStart: text.length, selectionEnd: text.length }); });
  field.addEventListener("compositionend", (e) => { composing = false; use.text({ kind: "compositionEnd" }); if (e.data) use.text({ kind: "commit", text: e.data }); field.value = ""; });
  field.addEventListener("input", (e) => { const i = e as InputEvent; if (composing || i.isComposing) return; if (i.data && i.inputType === "insertText") use.text({ kind: "commit", text: i.data }); field.value = ""; });
  field.addEventListener("paste", (e) => { const text = e.clipboardData?.getData("text/plain"); e.preventDefault(); if (text) use.text({ kind: "commit", text: text.replace(/\r\n?/g, "\n") }); });
  const name = (e: KeyboardEvent) => { let n = e.key; if (e.shiftKey && n.length > 1 && n !== "Shift") n = `Shift+${n}`; if (e.metaKey && n !== "Meta") n = `Meta+${n}`; if (e.altKey && n !== "Alt") n = `Alt+${n}`; if (e.ctrlKey && n !== "Control") n = `Control+${n}`; return n; };
  const on = (down: boolean) => (e: KeyboardEvent) => {
    if (e.isComposing || e.key === "Process") return;
    if (!use.typing()) { if (!e.metaKey && !e.ctrlKey && use.key(e.code, down, e.repeat)) e.preventDefault(); return; }
    const n = name(e); use.text({ kind: "key", key: n, pressed: down, repeat: down && e.repeat }); if (down) held.add(n); else held.delete(n);
    // The browser keeps typing, pasting and its own shortcuts; what the laptop's desktop uses must not also act on the page.
    const alone = !e.metaKey && !e.ctrlKey; if (e.key === "Tab" || e.key === "Escape" || (alone && /^(F\d+|Arrow.*|Page.*|Home|End|Backspace|Delete|Enter|\/|')$/.test(e.key) && e.key !== "F12" && e.key !== "F5") || (!alone && /^[sfdgpkbzyl/+\-=[\]]$/i.test(e.key)) || (!alone && e.key === "Enter")) { if (!(alone && e.key.length === 1)) e.preventDefault(); }
  };
  window.addEventListener("keydown", on(true)); window.addEventListener("keyup", on(false));
  window.addEventListener("blur", () => { for (const n of held) use.text({ kind: "key", key: n, pressed: false, repeat: false }); held.clear(); });
  return { focus(want) { if (want) field.focus({ preventScroll: true }); else field.blur(); } };
}
