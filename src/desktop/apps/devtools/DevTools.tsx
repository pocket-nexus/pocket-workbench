// Looks into the application on a board: its tree, where each node is, its time, and a line of code to try.
import { createEffect, createMemo, createSignal, Match, onCleanup, onMount, Show, Switch } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import type { Board } from "../../../contract.ts";
import { board, debugBoard, openBoard, projectOn } from "../../actions.ts";
import { boardOf, dev, lookAt, onDevLine, onStatus, power, projectTitle, select, send, sources, status } from "../../bench.ts";
import { Console, type ConsoleRow } from "../../debug/Console.tsx";
import { createDebugClient, findSource, type Evaluation, type TreeNode } from "../../debug/client.ts";
import { NodeInfo } from "../../debug/NodeInfo.tsx";
import { StatsGraph } from "../../debug/StatsGraph.tsx";
import { Timeline, type TimelineHandle } from "../../debug/Timeline.tsx";
import { TreeView, type TreeHandle } from "../../debug/TreeView.tsx";
import { Button, Tool, ToolBar, ToolGap } from "../../kit/Button.tsx";
import { Field } from "../../kit/Field.tsx";
import { chord } from "../../kit/keys.ts";
import { Label } from "../../kit/Part.tsx";
import { PartHost } from "../../kit/PartHost.tsx";
import { Pane, Splitter } from "../../kit/Pane.tsx";
import { StatusBar } from "../../kit/StatusBar.tsx";
import { Tabs } from "../../kit/Tabs.tsx";
import { count, firstLine, isAlive, stateWord } from "../../lib/words.ts";
import { contentSize } from "../../shell/Window.tsx";
import { look, metric } from "../../themes/look.ts";
import type { Win } from "../../windows.ts";
import { BoardPicker } from "../BoardPicker.tsx";
import { show } from "../code/model.ts";

type Page = "timeline" | "time" | "eval";
const PAGES: { id: Page; label: string }[] = [{ id: "timeline", label: "Timeline" }, { id: "time", label: "Frame Time" }, { id: "eval", label: "Evaluate" }];
const GAP = 4;
const [side, setSide] = createSignal(262), [below, setBelow] = createSignal(128), [page, setPage] = createSignal<Page>("timeline");
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/** Another board has another client: everything known is about one of them. */
export function DevTools(p: { win: Win }) {
  onCleanup(() => select(null));
  const target = createMemo(() => boardOf(board()));
  return <Show when={target()} keyed>{(b) => <Inspector win={p.win} board={b} />}</Show>;
}

function Inspector(p: { win: Win; board: Board }) {
  const id = p.board.id, client = createDebugClient((line) => dev(id, line), p.board.hz), state = () => status(id), alive = createMemo(() => isAlive(state()));
  let tree: TreeHandle | undefined, timeline: TimelineHandle | undefined;
  const [query, setQuery] = createSignal(""), [hits, setHits] = createSignal(0);
  onMount(() => select(id));
  onCleanup(onDevLine((m) => { if (m.id === id) client.receive(m.line); }));
  onCleanup(onStatus((all) => { const s = all.find((x) => x.id === id); if (s) client.status(s); }));
  onCleanup(() => { client.select(undefined); client.inspect(undefined); });
  createEffect(() => { if (!alive()) client.restart(); });
  onFrame(client.tick);

  const size = createMemo(() => contentSize(p.win)), top = () => look().bar, bodyH = () => size().h - top() - metric().status, lowH = () => clamp(below(), 80, bodyH() - 100), upH = () => bodyH() - lowH() - GAP;
  const right = () => clamp(side(), 120, size().w - 180), leftW = () => size().w - right() - GAP, pageY = () => top() + upH() + GAP, pageH = () => lowH() - look().tabs.height;
  /** To the line a node is written in. */
  const go = (node: TreeNode) => { const files = sources()[projectOn(id)]?.project.files, at = files && findSource(node, files); if (at) { openBoard(id); show(at.file, at.line, at.column); } };
  const toggle = () => (client.paused() ? client.resume() : client.pause());

  p.win.setMenus(() => [
    { label: "Tree", items: () => [{ label: "Expand All", run: () => tree?.expandAll() }, { label: "Collapse All", run: () => tree?.collapseAll() }, { label: "Read It Again", icon: "reboot", run: client.getTree }, "-", { label: "Show in Code", icon: "editor", disabled: client.selected() === undefined, run: () => { const n = client.node(client.selected()); if (n) go(n); } }] },
    { label: "Time", items: () => [{ label: client.paused() ? "Resume" : "Pause", keys: "F8", icon: client.paused() ? "run" : "pause", run: toggle }, { label: "Step Forward", keys: "F10", icon: "step", run: () => client.step(1) }, { label: "Step Back", keys: "Shift+F10", run: () => client.step(-1) }, "-", { label: "To the First Frame", icon: "rewind", run: () => timeline?.toStart() }, { label: "To the Last Frame", run: () => timeline?.toEnd() }] },
    { label: "View", items: () => PAGES.map((q) => ({ label: q.label, checked: page() === q.id, run: () => setPage(q.id) })) },
  ]);
  p.win.keys = (e) => { const key = chord(e); if (key === "F8") toggle(); else if (key === "F10") client.step(1); else if (key === "Shift+F10") client.step(-1); else return false; return true; };

  /** A question and its answer as two lines, made once: the console tells rows apart by identity. */
  const asked = new WeakMap<Evaluation, readonly ConsoleRow[]>();
  const pair = (r: Evaluation) => {
    const known = asked.get(r); if (known) return known;
    const both = { board: p.board.name, count: 1 }, rows: ConsoleRow[] = [{ ...both, level: "input", text: r.code }, { ...both, level: r.ok ? "result" : "error", text: r.value }];
    asked.set(r, rows); return rows;
  };
  const answers = createMemo(() => client.results().flatMap(pair));
  return (
    <>
      <ToolBar>
        <BoardPicker value={id} choose={(to) => debugBoard(to, false)} width={130} />
        <Tool icon={client.paused() ? "run" : "pause"} label={client.paused() ? "Resume" : "Pause"} press={toggle} disabled={!alive()} tip="Stop time on the board, or go on (F8)" />
        <Tool icon="rewind" press={() => client.step(-1)} disabled={!alive() || client.first() > 0} tip="One frame back (Shift+F10)" />
        <Tool icon="step" press={() => client.step(1)} disabled={!alive()} tip="One frame forward (F10)" />
        <ToolGap />
        <Tool icon="camera" press={() => lookAt(id)} tip="Show me the board" />
        <View class="flex-1" />
        <Field win={p.win} width={clamp(size().w - 400, 60, 170)} value={query()} hint="Find in the tree" change={(q) => { setQuery(q); setHits(tree?.search(q) ?? 0); }} key={(name) => { if (name !== "Escape") return false; setQuery(""); tree?.search(""); return true; }} />
      </ToolBar>
      <Pane x={0} y={top()} w={leftW()} h={upH()}>{(w, h) => (
        <PartHost win={p.win} width={w()} height={h()} first>{(part) => <TreeView {...part} client={client} handle={(t) => { part.handle(t); tree = t; }} onOpen={go} />}</PartHost>
      )}</Pane>
      <Splitter x={leftW()} y={top()} w={GAP} h={upH()} value={right()} set={setSide} after />
      <Pane x={leftW() + GAP} y={top()} w={right()} h={upH()}>{(w, h) => (
        <PartHost win={p.win} width={w()} height={h()}>{(part) => <NodeInfo {...part} client={client} screen={{ width: p.board.width, height: p.board.height, round: p.board.round }} />}</PartHost>
      )}</Pane>
      <Splitter x={0} y={top() + upH()} w={size().w} h={GAP} value={lowH()} set={setBelow} after />
      <Tabs tabs={PAGES} value={page()} choose={(q) => setPage(q as Page)} width={size().w} style={{ posType: 1, insetL: 0, insetT: pageY() }} />
      <Pane x={0} y={pageY() + look().tabs.height - 1} w={size().w} h={pageH() + 1}>{(w, h) => (
        <Switch>
          <Match when={page() === "timeline"}><PartHost win={p.win} width={w()} height={h()} bar={false}>{(part) => <Timeline width={part.width} height={part.height} colors={part.colors} client={client} hz={p.board.hz} keys={p.board.keys} touch={p.board.touch} handle={(t) => { part.handle(t); timeline = t; }} />}</PartHost></Match>
          <Match when={page() === "time"}><PartHost win={p.win} width={w()} height={h()} bar={false}>{(part) => <StatsGraph {...part} client={client} hz={p.board.hz} />}</PartHost></Match>
          <Match when={page() === "eval"}><PartHost win={p.win} width={w()} height={h()} first>{(part) => <Console {...part} rows={answers()} onEval={(code) => void client.evaluate(code)} onCopy={(text) => send({ t: "copy", text })} />}</PartHost></Match>
        </Switch>
      )}</Pane>
      <Show when={!alive()}>
        <View class="absolute flex-col items-center justify-center" style={{ insetL: 0, insetT: top(), width: size().w, height: bodyH(), bgColor: look().ground }}>
          <Label role="strong">{`${p.board.name}: ${stateWord(state()).toLowerCase()}`}</Label>
          <Show when={state()?.error}>{(error) => <Label tone="bad" width={size().w - 40} style={{ marginT: 4 }}>{firstLine(error())}</Label>}</Show>
          <Button label={state()?.state === "off" ? "Turn On" : "Start Again"} main press={() => power(id, true)} style={{ marginT: 10 }} />
        </View>
      </Show>
      <StatusBar cells={[
        { text: client.seeking() !== undefined ? `Going to frame ${client.seeking()}...` : query() ? `${count(hits(), "node")} found` : client.paused() ? `Paused at frame ${client.frame()}` : `${projectTitle(projectOn(id))} on the ${p.board.name}` },
        { text: count(client.nodes(), "node"), width: 90 }, { text: `${state()?.fps ?? 0} fps`, width: 70 }, { text: `${(state()?.ms ?? 0).toFixed(1)} ms a frame`, width: 110 }]} />
    </>
  );
}
