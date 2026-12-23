// The projects as folders, their sources as files.
import { createEffect, createMemo, createSignal, For, Match, Show, Switch, type JSX } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import type { IconName } from "../icon-names.ts";
import { openProject } from "../actions.ts";
import { boardOf, load, projects, projectTitle, run, sources } from "../bench.ts";
import { Tool, ToolBar, ToolGap } from "../kit/Button.tsx";
import { Icon } from "../kit/Icon.tsx";
import { area } from "../kit/input.ts";
import { Link } from "../kit/Link.tsx";
import { openContext, type MenuEntry } from "../kit/menu.ts";
import { InkOn, Label, Part } from "../kit/Part.tsx";
import { Pane } from "../kit/Pane.tsx";
import { Row, ROW } from "../kit/Row.tsx";
import { Scroll } from "../kit/Scroll.tsx";
import { StatusBar } from "../kit/StatusBar.tsx";
import { widthOf, wrap } from "../kit/text.ts";
import { count, sizeWord } from "../lib/words.ts";
import { contentSize } from "../shell/Window.tsx";
import { look, metric } from "../themes/look.ts";
import type { Win } from "../windows.ts";
import { fileIcon } from "./code/FileList.tsx";
import { show } from "./code/model.ts";

const CELL = { w: 92, h: 74 }, SIDE = 164;
interface Item { id: string; label: string; icon: IconName; folder: boolean }
/** The open folder: a project, or "" for all of them. */
const [folder, setFolder] = createSignal(""), [chosen, choose] = createSignal<string>();

export function Explorer(p: { win: Win }) {
  const size = createMemo(() => contentSize(p.win)), h = () => size().h - look().bar - metric().status, src = () => sources()[folder()];
  createEffect(() => { if (folder()) load(folder()); });
  const items = createMemo<Item[]>(() => (folder()
    ? [...Object.keys(src()?.project.files ?? {}).sort(), ...(src()?.project.images ?? [])].map((path) => ({ id: path, label: path, icon: fileIcon(path), folder: false }))
    : projects().map((q) => ({ id: q.id, label: q.title, icon: "folder", folder: true }))));
  const root = () => (look().shell === "dock" ? "Projects" : "My Projects"), title = () => (folder() ? projectTitle(folder()) : root());
  createEffect(() => p.win.setTitle(title()));
  const go = (id: string) => { choose(undefined); setFolder(id); }, up = () => { const from = folder(); go(""); choose(from || undefined); };
  const openIt = (i: Item) => { if (i.folder) go(i.id); else { const files = src()?.project.files; openProject(folder()); if (files && i.id in files) show(i.id); } };
  /** The project the tasks are about. */
  const target = () => folder() || chosen() || "", info = () => projects().find((q) => q.id === target()), home = () => info()?.boards.find(boardOf);
  const columns = () => Math.max(1, Math.floor((size().w - SIDE - metric().scrollbar - 8) / CELL.w)), rows = () => Math.ceil(items().length / columns());
  const move = (by: number) => { const at = items().findIndex((i) => i.id === chosen()); choose(items()[Math.max(0, Math.min(items().length - 1, at + by))]?.id); };
  p.win.setMenus(() => [{ label: "File", items: () => [{ label: "Open in Code", icon: "editor", disabled: !target(), run: () => openProject(target()) }, { label: "Up One Level", disabled: !folder(), run: up }] }]);
  p.win.keys = (e) => {
    if (e.kind !== "key" || !e.pressed) return false; const it = items().find((i) => i.id === chosen());
    if (e.key === "ArrowRight") move(1); else if (e.key === "ArrowLeft") move(-1); else if (e.key === "ArrowDown") move(columns()); else if (e.key === "ArrowUp") move(-columns()); else if (e.key === "Enter" && it) openIt(it); else if (e.key === "Backspace" && folder()) up(); else return false;
    return true;
  };
  const menuOf = (i: Item): MenuEntry[] => [{ label: "Open", bold: true, run: () => openIt(i) }, ...(i.folder ? [{ label: "Open in Code", icon: "editor" as const, run: () => openProject(i.id) }] : [])];

  const tasks = () => (
    <>
      <Link label="Open in Code" icon="editor" press={() => openProject(target())} />
      <Show when={home()}>{(id) => <Link label={`Run on ${boardOf(id())!.name}`} icon="run" press={() => run(id(), target(), false)} />}</Show>
      <Show when={folder()}><Link label="All projects" icon="folder" press={up} /></Show>
    </>
  );
  const details = () => {
    const it = items().find((i) => i.id === chosen()), text = it && !it.folder ? src()?.project.files[it.id] : undefined, q = info();
    if (it && !it.folder) return [it.label, ...(text === undefined ? ["Picture"] : [count(text.split("\n").length, "line"), sizeWord(text.length)]), ...(src()?.edited.includes(it.id) ? ["Changed by you"] : [])];
    return q ? [q.title, `For ${q.boards.map((b) => boardOf(b)?.name ?? b).join(", ")}`] : [root(), "Pick a project to see what it is for."];
  };
  const Details = (q: { width: number; untitled?: boolean }) => <For each={details().flatMap((d, i) => (i === 0 && q.untitled && d === title() ? [] : wrap(d, (i ? look().ui.face.body : look().ui.face.strong).slot, q.width)).map((text) => ({ text, first: i === 0 })))}>{(d) => <Label role={d.first ? "strong" : "body"}>{d.text}</Label>}</For>;

  return (
    <>
      <ToolBar>
        <Tool icon="revert" label="Back" press={up} disabled={!folder()} />
        <ToolGap />
        <Tool icon="editor" label="Open in Code" press={() => openProject(target())} disabled={!target()} />
      </ToolBar>
      <Switch>
        <Match when={look().id === "luna"}>
          <View class="absolute left-0 bg-gradient-to-b from-[#7ba2e7] to-[#6375d6] overflow-hidden" style={{ insetT: look().bar, width: SIDE, height: h() }}>
            <TaskBox y={10} title="Project Tasks" show={!!target()}>{tasks()}</TaskBox>
            <TaskBox y={target() ? 112 : 10} title="Details" show><Details width={SIDE - 44} /></TaskBox>
          </View>
        </Match>
        <Match when={look().id === "classic"}>
          <View class="absolute left-0 bg-white overflow-hidden" style={{ insetT: look().bar, width: SIDE, height: h() }}>
            <Icon name={folder() ? "folder-open" : "folder"} size={32} style={{ posType: 1, insetL: 10, insetT: 10 }} />
            <Label role="strong" width={SIDE - 20} style={{ posType: 1, insetL: 10, insetT: 48 }}>{title()}</Label>
            <View class="absolute left-0 top-[66] w-full h-[2] bg-gradient-to-r from-[#ff0000] via-[#ffd400] to-[#0060ff]" />
            <View class="absolute left-[10] top-[78] flex-col"><Details width={SIDE - 20} untitled /><View class="h-[8]" /><Show when={target()}>{tasks()}</Show></View>
          </View>
        </Match>
        <Match when={look().id === "aqua"}>
          <Pane x={0} y={look().bar} w={SIDE} h={h()} side>{(w, ih) => (
            <Scroll width={w()} height={ih()} total={(projects().length + 1) * ROW + 4}>{(room) => (
              <><Row y={2} width={room()} icon="folder" label={root()} bold on={!folder()} press={() => go("")} /><For each={projects()}>{(q, i) => <Row y={2 + (i() + 1) * ROW} width={room()} indent={14} icon="folder" label={q.title} on={folder() === q.id} press={() => go(q.id)} />}</For></>
            )}</Scroll>
          )}</Pane>
        </Match>
      </Switch>
      <Pane x={SIDE} y={look().bar} w={size().w - SIDE} h={h()}>{(w, ih) => (
        <Scroll width={w()} height={ih()} total={rows() * CELL.h + 12}>{() => (
          <View class="absolute left-0 top-0 w-full h-full" ref={area({ down: () => choose(undefined) })}>
            <For each={items()}>{(i, n) => (
              <FileIcon item={i} x={6 + (n() % columns()) * CELL.w} y={8 + Math.floor(n() / columns()) * CELL.h} on={chosen() === i.id} choose={() => choose(i.id)} open={() => openIt(i)} menu={(x, y) => openContext(x, y, menuOf(i))} />
            )}</For>
          </View>
        )}</Scroll>
      )}</Pane>
      <StatusBar cells={[{ text: count(items().length, folder() ? "file" : "project") }]} />
    </>
  );
}

function FileIcon(p: { item: Item; x: number; y: number; on: boolean; choose: () => void; open: () => void; menu: (x: number, y: number) => void }) {
  const face = () => look().font.icon, lines = () => wrap(p.item.label, face().slot, CELL.w - 8);
  return (
    <View class="absolute" style={{ insetL: p.x, insetT: p.y, width: CELL.w, height: CELL.h }} ref={area({ down: (e) => { if (e.clicks === 2) p.open(); else p.choose(); }, menu: (e) => { p.choose(); p.menu(e.sx, e.sy); } })}>
      <Icon name={p.item.icon} size={look().shell === "dock" ? 48 : 32} style={{ posType: 1, insetL: (CELL.w - (look().shell === "dock" ? 48 : 32)) / 2, insetT: look().shell === "dock" ? -4 : 4 }} />
      <For each={lines()}>{(text, i) => {
        const w = () => Math.ceil(widthOf(text, face().slot)) + 6, y = () => 42 + i() * face().line;
        return <><Show when={p.on}><View class="absolute" style={{ insetL: Math.round((CELL.w - w()) / 2), insetT: y(), width: w(), height: face().line, radius: look().shell === "dock" ? 7 : 0, bgColor: look().code.accent, hitPass: 1 }} /></Show><Label face={face()} color={p.on ? "#ffffff" : "#000000"} style={{ posType: 1, insetL: Math.round((CELL.w - w()) / 2) + 3, insetT: y() }}>{text}</Label></>;
      }}</For>
    </View>
  );
}

/** One of XP's boxes at the left of a folder. */
function TaskBox(p: { y: number; title: string; show: boolean; children: JSX.Element }) {
  return (
    <Show when={p.show}>
      <View class="absolute left-[10] flex-col" style={{ insetT: p.y, width: SIDE - 20 }}>
        <View class="h-[23] w-full bg-gradient-to-r from-[#ffffff] to-[#c6d3f7] rounded-[3] flex-row items-center px-[10]"><Label role="strong" color="#215dc6">{p.title}</Label></View>
        <Part part="canvas" paint={{ fill: "#d6dff7", border: "#ffffff" }} class="flex-col px-[10] py-[7]"><InkOn ink={{ text: "#215dc6", accent: "#215dc6" }}>{p.children}</InkOn></Part>
      </View>
    </Show>
  );
}
