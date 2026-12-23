import { createMemo, createSignal, Show } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import type { BoardId } from "../../contract.ts";
import { openBoard } from "../actions.ts";
import { boardOf, boards, clearLines, lines, ON_USB, send, usb } from "../bench.ts";
import { Console } from "../debug/Console.tsx";
import { Button, ToolBar } from "../kit/Button.tsx";
import { Field } from "../kit/Field.tsx";
import { Label } from "../kit/Part.tsx";
import { Pane } from "../kit/Pane.tsx";
import { PartHost } from "../kit/PartHost.tsx";
import { Picker } from "../kit/Picker.tsx";
import { StatusBar } from "../kit/StatusBar.tsx";
import { counts } from "../lib/log.ts";
import { count } from "../lib/words.ts";
import { contentSize } from "../shell/Window.tsx";
import { look, metric } from "../themes/look.ts";
import type { Win } from "../windows.ts";
import { boardIcon } from "./BoardPicker.tsx";
import { show } from "./code/model.ts";

type Level = "log" | "warn" | "error";
const [only, setOnly] = createSignal<BoardId | "all" | "real">("all"), [level, setLevel] = createSignal<Level>("log"), [text, setText] = createSignal("");

export function ConsoleApp(p: { win: Win }) {
  const size = createMemo(() => contentSize(p.win)), name = () => { const id = only(); return id === "all" ? undefined : id === "real" ? (usb().board ? boardOf(usb().board!)?.name ?? "" : "") + ON_USB : boardOf(id)?.name; }, n = createMemo(() => counts(lines(), name()));
  p.win.setMenus(() => [{ label: "Console", items: () => [{ label: "Clear", run: clearLines }] }]);
  return (
    <>
      <ToolBar>
        <Picker<BoardId | "all" | "real"> value={only()} choices={[{ id: "all", label: "All boards", icon: "devices" }, ...boards().map((b) => ({ id: b.id, label: b.name, icon: boardIcon(b.id) })), ...(usb().board || only() === "real" ? ["-" as const, { id: "real" as const, label: name() && only() === "real" ? name()! : (boardOf(usb().board!)?.name ?? "") + ON_USB, icon: "usb" as const }] : [])]} choose={setOnly} width={138} style={{ marginR: 4 }} />
        <Picker<Level> value={level()} choices={[{ id: "log", label: "Everything" }, { id: "warn", label: "Warnings and errors" }, { id: "error", label: "Errors" }]} choose={setLevel} width={146} style={{ marginR: 4 }} />
        <Field win={p.win} width={Math.max(60, Math.min(200, size().w - 412))} value={text()} change={setText} hint="Filter" key={(k) => { if (k !== "Escape") return false; setText(""); return true; }} />
        <View class="flex-1" />
        <Button label="Clear" press={clearLines} width={56} />
      </ToolBar>
      <Pane x={0} y={look().bar} w={size().w} h={size().h - look().bar - metric().status}>{(w, h) => (
        <><PartHost win={p.win} width={w()} height={h()} first>{(part) => (
          <Console {...part} rows={lines()} boards={only() === "all"} filter={{ board: name(), level: level(), text: text() }} onCopy={(t) => send({ t: "copy", text: t })} onClear={clearLines}
            onOpen={only() === "all" || only() === "real" ? undefined : (file, line, column) => { openBoard(only() as BoardId); show(file, line, column); }} />
        )}</PartHost>
        <Show when={!lines().length}><Label color="#808080" width={w() - 24} style={{ posType: 1, insetL: 12, insetT: 8 }}>Nothing yet. What an app prints with console.log appears here.</Label></Show></>
      )}</Pane>
      <StatusBar cells={[{ text: name() ?? "All boards" }, { text: count(n().error, "error"), width: 80, tone: n().error ? "bad" : undefined }, { text: count(n().warn, "warning"), width: 90 }]} />
    </>
  );
}
