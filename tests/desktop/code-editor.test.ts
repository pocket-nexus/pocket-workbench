// The editor in the real worker: what arrives as keys and mouse, and what it tells its window.
import { describe, expect, test } from "bun:test";
import { part } from "./guest.ts";

const TEXT = 'const width = 90;\nconst name = "#ff8800";\n\nfunction draw() {\n  return width;\n}\n';
const open = (props = "") => part(`import { createSignal } from "solid-js"; import { CodeEditor, type CodeHandle } from "./desktop/code/CodeEditor.tsx"; const [file, setFile] = createSignal("a.ts"), texts: Record<string, string> = { "a.ts": ${JSON.stringify(TEXT)}, "b.ts": "other" }; let code: CodeHandle;`,
  `<CodeEditor {...host} handle={(h) => { host.handle(h); code = h; }} file={file()} text={texts[file()]!} onChange={(t) => { texts[file()] = t; console.log(JSON.stringify(t)); }} onCopy={(t) => console.log("copy " + t)} onSave={() => { console.log("save"); setFile(file() === "a.ts" ? "b.ts" : "a.ts"); }} onCursor={(l, c, n) => console.log("at", l, c, n)} ${props} />`);
/** Of the 12 px face. */
const PITCH = 17;

describe("the editor", () => {
  test("types where the mouse put the caret, and takes it back", async () => {
    const e = await open(); await e.click(490, 4 + 8 + 4 * PITCH); expect(e.heard()).toContain("at 5 16 0");
    await e.type("+1"); expect(JSON.parse(e.heard().filter((l) => l.startsWith('"')).at(-1)!)).toBe(TEXT.replace("width;\n}", "width;+1\n}"));
    await e.key("Meta+z"); expect(JSON.parse(e.heard().find((l) => l.startsWith('"'))!)).toBe(TEXT);
  });
  test("a double click takes a word, a triple click a line", async () => {
    const e = await open(); await e.click(490, 12); e.heard();
    await e.key("Home"); await e.key("Control+Shift+ArrowRight"); await e.key("Meta+c"); expect(e.heard()).toContain("copy const");
    await e.click(490, 12 + 4 * PITCH, 3); await e.key("Control+c"); expect(e.heard().find((l) => l.startsWith("copy"))).toBe("copy   return width;\n");
  });
  test("a drag selects over lines, typing replaces it", async () => {
    const e = await open(); await e.drag(490, 12, 490, 12 + PITCH); await e.type("x"); expect(JSON.parse(e.heard().filter((l) => l.startsWith('"')).at(-1)!)).toBe(TEXT.replace('\nconst name = "#ff8800";', "x"));
  });
  test("every file keeps its caret and its undo", async () => {
    const e = await open(); await e.click(490, 12); await e.type("!"); await e.key("Control+s"); await e.type("B"); await e.key("Control+s"); e.heard();
    await e.type("?"); expect(e.heard()[0]).toStartWith('"const width = 90;!?'); await e.key("Control+z"); expect(e.heard()[0]).toStartWith('"const width = 90;!\\n');
  });
  test("read only: no change, but copy", async () => { const e = await open("readOnly"); await e.click(490, 12, 3); await e.type("x"); await e.key("Backspace"); await e.key("Meta+c"); expect(e.heard().filter((l) => !l.startsWith("at"))).toEqual(["copy const width = 90;\n"]); });
  test("the mouse may pass the room above the first line", async () => { const e = await open(); for (const y of [40, 3, 1, 0, 12]) await e.hover(200, y); await e.click(490, 12); expect(e.heard()).toContain("at 1 18 0"); });
  test("at rest only the caret is drawn", async () => { const e = await open(); await e.frames(60); const before = e.pictures(); await e.frames(120); expect(e.pictures() - before).toBeLessThanOrEqual(5); });
});
