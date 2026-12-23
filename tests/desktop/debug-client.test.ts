import { beforeAll, describe, expect, test } from "bun:test";
import { createDebugClient, eventsOf, findSource, type DebugClient } from "../../src/desktop/debug/client.ts";
import { bench, project } from "./guest.ts";

const App = `import { createSignal } from "solid-js";
import { Focusable, Text, View } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";

export default function App() {
  const [frames, setFrames] = createSignal(0), [taps, setTaps] = createSignal(0);
  onFrame(() => { setFrames(frames() + 1); });
  return (
    <View class="w-full h-full flex-col bg-black">
      <Focusable debugName="Button" class="absolute left-[20] top-[30] w-[100] h-[40] bg-white" onPress={() => setTaps(taps() + 1)} />
      <Text class="text-lg text-white">Taps: {taps()}</Text>
      <Text class="text-sm text-white">{frames()}</Text>
    </View>
  );
}
`;
const files = { "App.tsx": App, "main.tsx": `import { mount } from "@pocketjs/framework/solid";\nimport App from "./App";\nmount(() => <App />);\n` };

describe("against a real guest", () => {
  let b: Awaited<ReturnType<typeof bench>>, client: DebugClient, sent: string[];
  const run = async (n: number) => { for (let i = 0; i < n; i++) { await b.frames(); client.tick(); } }, texts = () => client.tree()!.children[0]!.children.flatMap((n) => n.text ?? []);
  const until = async (done: () => boolean) => { for (let i = 0; i < 600 && !done(); i++) await run(1); expect(done()).toBe(true); };
  beforeAll(async () => {
    b = await bench("tab5", project("app", files)); sent = []; client = createDebugClient((line) => { sent.push(line); void b.hub.fromDesktop({ t: "dev", id: "tab5", line }); });
    b.listen((m) => { if (m.t === "dev") client.receive(m.line); if (m.t === "status") client.status(m.devices[0]!); });
    await b.hub.fromDesktop({ t: "select", id: "tab5" }); await until(() => !!client.tree());
  }, 60000);

  test("the tree", () => {
    const screen = client.tree()!, view = screen.children[0]!; expect(screen.tag).toBe("Screen"); expect(view.class).toBe("w-full h-full flex-col bg-black"); expect(view.children.map((n) => n.tag)).toEqual(["View", "Text", "Text"]);
    expect(view.children[0]!.name).toBe("Button"); expect(view.children[1]!.text).toBe("Taps: 0"); expect(client.node(view.id)).toBe(view); expect(view.children[0]!.parent).toBe(view);
  });
  test("a selected node reports where it is", async () => {
    const button = client.tree()!.children[0]!.children[0]!; client.select(button.id); await until(() => client.rect() !== null); expect(client.rect()).toEqual({ id: button.id, x: 20, y: 30, width: 100, height: 40 });
    const text = client.tree()!.children[0]!.children[1]!; client.inspect(text.id); await until(() => client.rect()?.id === text.id); client.inspect(undefined); await until(() => client.rect()?.id === button.id);
  });
  test("pause holds the app, step moves it by frames", async () => {
    client.pause(); await run(10); const at = client.frame(), shown = texts()[1]!; expect(client.paused()).toBe(true); expect(Number(shown)).toBe(at); await run(30); expect(client.frame()).toBe(at);
    client.step(3); await run(12); expect(client.frame()).toBe(at + 3); expect(texts()[1]).toBe(String(at + 3)); client.resume(); await run(40); expect(client.paused()).toBe(false); expect(client.frame()).toBeGreaterThan(at + 20);
  });
  test("evaluates in the app", async () => {
    const results = [client.evaluate("6 * 7"), client.evaluate("nope()")]; await run(5); expect(await Promise.all(results)).toEqual([{ code: "6 * 7", ok: true, value: "42" }, { code: "nope()", ok: false, value: "ReferenceError: nope is not defined" }]); expect(client.results().length).toBe(2);
  });
  test("goes back and forth in time", async () => {
    await run(20); b.device()!.touch(1, "down", 60, 50); await run(6); b.device()!.touch(1, "up", 60, 50); await run(40); client.watchTape(true); await run(4); client.pause(); await run(8);
    expect(texts()[0]).toBe("Taps: 1"); expect(client.events().filter((e) => e.kind === "touch").length).toBe(1); const touch = client.events()[0]!, end = client.frame(), before = sent.filter((l) => l.includes('"seek"')).length;
    client.seek(touch.from - 5); expect(client.seeking()).toBe(touch.from - 5); client.seek(touch.from - 4); client.seek(touch.from - 3); await until(() => client.seeking() === undefined); await run(8);
    // Three asked, the first and the last went out.
    expect(sent.filter((l) => l.includes('"seek"')).length - before).toBe(2); expect(client.frame()).toBe(touch.from - 3); expect(texts()).toEqual(["Taps: 0", String(touch.from - 3)]); expect(client.length()).toBe(end); expect(client.selected()).toBeDefined();
    client.seek(end); await until(() => client.seeking() === undefined); await run(8); expect(texts()).toEqual(["Taps: 1", String(end)]);
    client.step(-1); await until(() => client.seeking() === undefined); await run(8); expect(client.frame()).toBe(end - 1);
  });
  test("samples of the cost of a turn", async () => { client.resume(); await run(60); expect(client.samples().length).toBeGreaterThan(2); expect(client.samples().at(-1)!.ms).toBeGreaterThan(0); });
  test("another start clears what was known", async () => { const pending = client.evaluate("1"); void b.hub.fromDesktop({ t: "reboot", id: "tab5" }); await until(() => client.frame() > 0 && client.frame() < 40 && !!client.tree()); expect(client.selected()).toBeUndefined(); expect(client.paused()).toBe(false); expect((await pending).ok).toBe(false); });
});

test("eventsOf", () => expect(eventsOf({ masks: [[0, 10], [0x20, 3], [0, 5]], touch: [[2, [1]], [3, [1]], [8, [1]]] })).toEqual([{ from: 2, to: 3, kind: "touch", keys: 0 }, { from: 8, to: 8, kind: "touch", keys: 0 }, { from: 10, to: 12, kind: "key", keys: 0x20 }]));
test("findSource", () => {
  const node = { id: 1, depth: 1, children: [] }; expect(findSource({ ...node, tag: "View", name: "Button", class: "nowhere" }, files)).toEqual({ file: "App.tsx", line: 10, column: 7 }); expect(findSource({ ...node, tag: "Text", class: "text-sm text-white", text: "12" }, files)).toEqual({ file: "App.tsx", line: 12, column: 7 }); expect(findSource({ ...node, tag: "Text", class: "x" }, files)).toBeUndefined();
});
