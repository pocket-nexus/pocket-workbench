import { createSignal } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import type { CodeHandle } from "../../code/CodeEditor.tsx";
import { Button } from "../../kit/Button.tsx";
import { Field } from "../../kit/Field.tsx";
import { Label, Part } from "../../kit/Part.tsx";
import type { Win } from "../../windows.ts";

export const FIND_H = 32;
export function FindBar(p: { win: Win; y: number; width: number; editor: CodeHandle; close: () => void }) {
  const [text, setText] = createSignal(""), [found, setFound] = createSignal({ index: -1, count: 0 });
  const find = (q: string, back = false) => { setText(q); setFound(p.editor.find(q, back)); };
  return (
    <Part part="bar" height={FIND_H} class="absolute left-0 flex-row items-center gap-1" style={{ insetT: p.y, width: p.width, paddingL: 8 }}>
      <Label>Find:</Label>
      <Field win={p.win} width={150} value={text()} change={find} enter={(q) => find(q)} first key={(name) => { if (name === "Escape") p.close(); else if (name === "Shift+Enter") find(text(), true); else return false; return true; }} />
      <Label tone={text() && !found().count ? "bad" : "muted"} style={{ width: 56, marginL: 4 }}>{!text() ? "" : found().count ? `${found().index + 1} of ${found().count}` : "Not found"}</Label>
      <Button label="Next" press={() => find(text())} width={50} />
      <View class="flex-1" />
      <Button label="Close" press={p.close} width={50} style={{ marginR: 6 }} />
    </Part>
  );
}
