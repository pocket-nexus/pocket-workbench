// The DevTools' parts in the real worker, and what they say.
import { describe, expect, test } from "bun:test";
import { explain } from "../../src/desktop/debug/utilities.ts";
import { wrap } from "../../src/desktop/debug/wrap.ts";
import { part } from "./guest.ts";

test("classes in words", () => {
  const said = (classes: string) => classes.split(" ").map((c) => explain(c).text);
  expect(said("absolute left-[20] -mt-2 w-4 p-1.5 text-lg text-[#ff8800] bg-slate-900 rounded rounded-[7] border border-2 opacity-50 z-10")).toEqual(["placed by its sides", "left 20 px", "", "width 16 px", "padding 6 px", "text 18 px", "text #ff8800", "background slate 900", "corners 4 px", "corners 7 px", "border 1 px", "border 2 px", "opacity 50%", "layer 10"]);
  expect(explain("active:bg-[#123456]")).toEqual({ text: "pressed: background #123456", hex: "#123456" }); expect(explain("no-such-thing").text).toBe("");
});

test("long lines break at a space where one is near", () => {
  expect(wrap("one two three", 9)).toEqual([{ text: "one two ", at: 0 }, { text: "three", at: 8 }]); expect(wrap("abcdefgh", 3).map((l) => l.text)).toEqual(["abc", "def", "gh"]);
  expect(wrap("a\n\nb", 9)).toEqual([{ text: "a", at: 0 }, { text: "", at: 2 }, { text: "b", at: 3 }]);
});

const rows = [
  { board: "tab5", level: "log", text: "first of all", frame: 3, count: 1 }, { board: "tab5", level: "error", text: "TypeError: no\n    at Dial (App.tsx:42:17)", frame: 9, count: 12 },
  { board: "atoms3", level: "log", text: Array.from({ length: 20 }, (_, i) => `line ${i}`).join("\n"), frame: 20, count: 1 },
];
const X = 8 + 14, line = (n: number) => 4 + 17 * n + 8;
describe("the console", () => {
  const open = (props = "", size?: { width: number; height: number }) => part(`import { createSignal } from "solid-js"; import { Console, type ConsoleRow } from "./desktop/debug/Console.tsx"; const [rows, setRows] = createSignal<ConsoleRow[]>(${JSON.stringify(rows)} as ConsoleRow[]);`,
    `<Console {...host} rows={rows()} onOpen={(f, l, c) => console.log("open", f, l, c)} onCopy={(t) => console.log("copy " + JSON.stringify(t))} onEval={(code) => { console.log("eval " + code); setRows([...rows(), { board: "tab5", level: "input", text: code, count: 1 }]); }} ${props} />`, size);
  test("a place in a file opens it", async () => { const c = await open(); await c.click(X + 7 * 15, line(2)); expect(c.heard()).toEqual(["open App.tsx 42 17"]); });
  test("a selection copies the text, not its lines", async () => {
    const c = await open("", { width: 160, height: 300 }); await c.click(X + 2, line(0)); await c.key("Meta+a"); await c.key("Meta+c"); expect(c.heard()).toEqual([`copy ${JSON.stringify(rows.map((r) => r.text).join("\n"))}`]);
    await c.click(X + 9, line(0), 2); await c.key("Control+c"); await c.click(X + 9, line(0), 3); await c.key("Control+c"); expect(c.heard()).toEqual(['copy "first"', 'copy "first of all"']);
  });
  test("a long text opens", async () => { const c = await open(`onScroll={(s) => console.log(String(s.total))}`); expect(c.heard().at(-1)).toBe(String(8 + 17 * 10)); await c.click(X + 20, line(9)); expect(c.heard().at(-1)).toBe(String(8 + 17 * 24)); });
  test("filters", async () => { const total = async (filter: string) => (await open(`filter={${filter}} onScroll={(s) => console.log(String((s.total - 8) / 17))}`)).heard().at(-1); expect([await total(`{ level: "warn" }`), await total(`{ board: "atoms3" }`), await total(`{ text: "FIRST" }`), await total(`{ text: "none" }`)]).toEqual(["2", "7", "1", "0"]); });
  test("a selection goes when the rows do", async () => {
    const c = await open(`filter={rows().length > 3 ? { text: "first" } : {}} onClear={() => setRows([])}`); await c.drag(X, line(0), X + 70, line(6)); await c.key("Control+c"); expect(c.heard()[0]).toStartWith('copy "first of all\\nTypeError'); await c.click(X, 290); await c.type("1"); await c.click(X, line(5)); await c.key("Enter"); await c.key("Control+c"); expect(c.heard()).toEqual(["eval 1"]);
    await c.click(X + 9, line(0), 2); await c.key("Control+l"); await c.drag(X, line(0), X + 70, line(3)); await c.key("Control+c"); expect(c.heard()).toEqual([]);
  });
  test("asks, and remembers what was asked", async () => {
    const c = await open(); await c.type("1+1"); await c.key("Enter"); await c.type("2"); await c.key("Enter"); await c.type("dra"); await c.key("ArrowUp"); await c.key("ArrowUp"); await c.key("Enter"); await c.key("Enter"); expect(c.heard()).toEqual(["eval 1+1", "eval 2", "eval 1+1"]);
    await c.type("dra"); await c.key("ArrowUp"); await c.key("ArrowDown"); await c.type("ft"); await c.key("Enter"); expect(c.heard()).toEqual(["eval draft"]);
  });
});

const TREE = { t: "tree", frame: 30, root: { i: 1, t: "root", k: [{ i: 2, t: "view", k: [{ i: 5, t: "view", n: "Dial", k: [{ i: 6, t: "text", k: [{ i: 7, t: "#text", x: "21.5" }] }, { i: 8, t: "view", c: "w-[4] h-[4]" }] }] }] } };
const client = (feed: object[]) => `import { createDebugClient } from "./desktop/debug/client.ts"; const client = createDebugClient((l) => console.log(l)); for (const m of ${JSON.stringify(feed)}) client.receive(JSON.stringify(m));`;
describe("the tree", () => {
  const open = () => part(`${client([TREE])} import { TreeView, type TreeHandle } from "./desktop/debug/TreeView.tsx"; let tree: TreeHandle;`, `<TreeView {...host} client={client} handle={(h) => { host.handle(h); tree = h; console.log("found " + tree.search("w-[4]") + tree.search("")); }} onOpen={(n) => console.log("open " + n.id)} />`);
  test("a click selects, the arrows go on", async () => {
    const t = await open(); expect(t.heard()).toEqual(["found 10"]); await t.click(60, line(1)); expect(t.heard()).toContain('{"t":"inspect","id":5}'); await t.key("ArrowDown"); expect(t.heard()).toEqual(['{"t":"inspect","id":6}']);
    await t.key("ArrowLeft"); await t.key("ArrowLeft"); await t.key("ArrowDown"); expect(t.heard()).toEqual(['{"t":"inspect","id":5}']); await t.key("ArrowRight"); await t.key("ArrowRight"); await t.key("Enter"); expect(t.heard()).toEqual(['{"t":"inspect","id":6}', "open 6"]);
  });
});

describe("the timeline", () => {
  const open = (tapeLen = 300) => part(`${client([{ t: "stats", frame: 300, nodes: 1, tapeLen, paused: true }])} import { Timeline } from "./desktop/debug/Timeline.tsx";`, `<Timeline {...host} client={client} hz={60} />`, { width: 624, height: 70 });
  const seeks = (heard: string[]) => heard.filter((l) => l.includes('"seek"')).map((l) => JSON.parse(l).frame);
  test("one seek at a time while it is dragged", async () => { const t = await open(); await t.drag(212, 40, 112, 40); expect(seeks(t.heard())).toEqual([200]); });
  test("goes no further than what is recorded", async () => { const t = await open(); await t.click(600, 40); expect(seeks(t.heard())).toEqual([300]); });
  test("keys step", async () => { const t = await open(); t.heard(); await t.key("ArrowRight"); await t.key("Shift+ArrowRight"); await t.key(" "); expect(t.heard().filter((l) => !l.includes("dumpTape")).map((l) => JSON.parse(l))).toEqual([{ t: "step", n: 1 }, { t: "step", n: 10 }, { t: "resume" }]); });
  test("no way back once the tape has lost its start", async () => { const t = await open(200); await t.click(112, 40); expect(seeks(t.heard())).toEqual([]); });
});
