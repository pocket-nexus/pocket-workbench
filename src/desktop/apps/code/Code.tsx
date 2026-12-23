// The window everything starts in: a board, its project, the text, Run.
import { createEffect, createMemo, createSignal, on, Show } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { board, onUsb, openBoard, project } from "../../actions.ts";
import { boardOf, keep, kept, lookAt, ON_USB, power, projectTitle, reboot, send, status, usb } from "../../bench.ts";
import { CodeEditor, type CodeHandle } from "../../code/CodeEditor.tsx";
import { Tool, ToolBar, ToolGap } from "../../kit/Button.tsx";
import { chord } from "../../kit/keys.ts";
import { keyText } from "../../kit/Menu.tsx";
import { openContext } from "../../kit/menu.ts";
import { Label } from "../../kit/Part.tsx";
import { PartHost } from "../../kit/PartHost.tsx";
import { Pane, Splitter } from "../../kit/Pane.tsx";
import { StatusBar, type Cell } from "../../kit/StatusBar.tsx";
import { Tabs } from "../../kit/Tabs.tsx";
import { count, firstLine, isOn, stateWord, toneOf } from "../../lib/words.ts";
import { usbWord } from "../../lib/usb.ts";
import { contentSize } from "../../shell/Window.tsx";
import { look, metric } from "../../themes/look.ts";
import { open, type Win } from "../../windows.ts";
import { BoardPicker } from "../BoardPicker.tsx";
import { FileList } from "./FileList.tsx";
import { FindBar, FIND_H } from "./FindBar.tsx";
import { codeMenus, editItems, type CodeTools } from "./menus.ts";
import { build, building, edit, errors, file, goal, isDraft, problems, ran, revertAll, saveAndRun, setting, show, shut, source, tabs, text } from "./model.ts";
import { Problems } from "./Problems.tsx";

const HINT_H = 22, GAP = 4;
const [side, setSide] = createSignal(116), [below, setBelow] = createSignal(84);
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

export function Code(p: { win: Win }) {
  const [editor, setEditor] = createSignal<CodeHandle>(), [caret, setCaret] = createSignal({ line: 1, column: 1, selected: 0 }), [finding, find] = createSignal(false);
  const size = createMemo(() => contentSize(p.win)), top = () => look().bar, bodyH = () => size().h - top() - metric().status, name = () => boardOf(board())?.name ?? "", state = () => status(board());
  const left = () => clamp(side(), 80, size().w - 260), x = () => left() + GAP, w = () => size().w - x();
  const hint = () => !ran() && !kept()?.ran && !!setting() && file() === "App.tsx", hintH = () => (hint() ? HINT_H : 0), findH = () => (finding() ? FIND_H : 0);
  const listH = () => (problems().length ? clamp(below(), 50, bodyH() - 120) : 0), pageY = () => top() + look().tabs.height, editY = () => pageY() + hintH() + findH(), editH = () => bodyH() - (editY() - top()) - (listH() ? listH() + GAP : 0);

  createEffect(() => p.win.setTitle(`${project() ? projectTitle(project()) : "PocketJS"} - Code`));
  createEffect(() => { if (ran()) keep("ran", "1"); });
  // A project opens at the first thing worth changing; a problem or a node of the tree asks for its own place.
  const shown = new Set<string>();
  createEffect(on([editor, () => source()?.project.id], ([e, id]) => { const s = setting(); if (e && id && s && !shown.has(id)) { shown.add(id); if (!goal()) e.reveal(s.line, s.column); } }));
  createEffect(on([editor, goal], ([e, g]) => { if (e && g && g.path === file()) e.reveal(g.line, g.column); }));

  const tools: CodeTools = { editor, find: () => find(true) };
  p.win.setMenus(() => codeMenus(tools));
  p.win.keys = (e) => {
    const key = chord(e);
    if (key === "Mod+Enter" || key === "Mod+s" || key === "F9") saveAndRun(); else if (key === "Mod+f") find(true); else if (key === "Mod+p") open("explorer"); else return false;
    return true;
  };
  const message = (): Cell => {
    const s = state(), b = build();
    if (building()) return { text: `Building ${projectTitle(project())} for the ${name()}...` };
    if (b && !b.ok) return { text: `${count(errors().length, "error")}: not sent to the ${name()}`, tone: "bad" };
    if (s?.state === "failed" || s?.state === "hung") return { text: `${name()}: ${s.error ? firstLine(s.error) : stateWord(s)}`, tone: "bad" };
    const real = onUsb() ? usb() : undefined; if (real?.state === "writing" || real?.state === "failed") return { text: usbWord(real, name()), tone: real.state === "failed" ? "bad" : undefined };
    if (tabs().some(isDraft)) return { text: "Changed: press Run to see it on the board" };
    return { text: s?.project !== project() || !isOn(s) ? "Ready" : real?.state === "ready" && real.project === project() ? `Running here and on the ${name()}` : `Running on the ${name()}` };
  };
  const built = () => { const b = build(); return b?.ok && b.ms ? `Built in ${Math.round(b.ms)} ms` : ""; };
  return (
    <>
      <ToolBar>
        <BoardPicker real value={board()} choose={(id) => openBoard(id, false)} />
        <Tool icon="run" label="Run" press={saveAndRun} disabled={!source()} tip={`Save, build and start it on the board (${keyText("Mod+S")})`} />
        <Tool icon={isOn(state()) ? "stop" : "power"} label={isOn(state()) ? "Stop" : "Start"} press={() => power(board(), !isOn(state()))} tip="Turn the board off or on" />
        <Tool icon="reboot" press={() => reboot(board())} disabled={!isOn(state())} tip="Reboot the board" />
        <ToolGap />
        <Tool icon="revert" label="Revert" press={revertAll} disabled={!source()?.edited.length && !tabs().some(isDraft)} tip="Back to the shipped text" />
        <ToolGap />
        <Tool icon="camera" press={() => lookAt(board())} tip="Show me the board" />
        <Tool icon="devtools" press={() => open("devtools")} tip="DevTools" />
      </ToolBar>
      <FileList x={0} y={top()} w={left()} h={bodyH()} />
      <Splitter x={left()} y={top()} w={GAP} h={bodyH()} value={left()} set={(v) => setSide(clamp(v, 80, 300))} />
      <Tabs tabs={tabs().map((t) => ({ id: t, label: `${t}${isDraft(t) ? " *" : ""}` }))} value={file()} choose={show} close={tabs().length > 1 ? shut : undefined} width={w()} style={{ posType: 1, insetL: x(), insetT: top() }} />
      <Show when={hint()}>
        <View class="absolute flex-row items-center bg-[#ffffe1]" style={{ insetL: x(), insetT: pageY(), width: w(), height: HINT_H, paddingL: 8, gap: 6, borderColor: look().tabs.line === "#ffffff" ? "#808080" : look().tabs.line, borderWidth: 1 }}>
          <Label color="#000000" width={w() - 16}>{`${setting()!.isColor ? "Pick another color for" : "Change"} ${setting()!.name}, then press Run (${keyText("Mod+S")})`}</Label>
        </View>
      </Show>
      <Show when={finding() && editor()}>{(e) => <View class="absolute" style={{ insetL: x(), insetT: pageY() + hintH(), width: w(), height: FIND_H }}><FindBar win={p.win} y={0} width={w()} editor={e()} close={() => { e().find(""); find(false); e().focus?.(true); }} /></View>}</Show>
      <Pane x={x()} y={editY()} w={w()} h={editH()}>{(iw, ih) => (
        <PartHost win={p.win} width={iw()} height={ih()} first menu={(e) => openContext(e.sx, e.sy, editItems(tools))}>{(part) => (
          <CodeEditor {...part} file={`${project()}/${file()}`} text={text(file())} version={source()?.turn ?? 0} readOnly={!source()} diagnostics={problems().filter((d) => d.file === file())}
            handle={(h) => { part.handle(h); setEditor(h); }} onChange={(t) => edit(file(), t)} onCursor={(line, column, selected) => setCaret({ line, column, selected })} onSave={saveAndRun} onCopy={(t) => send({ t: "copy", text: t })} />
        )}</PartHost>
      )}</Pane>
      <Show when={listH()}>
        <Splitter x={x()} y={top() + bodyH() - listH() - GAP} w={w()} h={GAP} value={listH()} set={setBelow} after />
        <Problems x={x()} y={top() + bodyH() - listH()} w={w()} h={listH()} />
      </Show>
      <StatusBar cells={[message(), { text: built(), width: 104 }, { text: `Ln ${caret().line}, Col ${caret().column}`, width: 92 }, onUsb() ? { text: `${name()}${ON_USB}: ${usb().state === "ready" ? "Ready" : usb().state === "failed" ? "Stopped" : "Busy"}`, width: 150, tone: usb().state === "failed" ? "bad" : undefined } : { text: `${name()}: ${stateWord(state())}`, width: 150, tone: toneOf(state()) === "bad" ? "bad" : undefined }]} />
    </>
  );
}
