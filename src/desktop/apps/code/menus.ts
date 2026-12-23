import { board, openBoard } from "../../actions.ts";
import { boards, fullScreen, lookAt, power, reboot, status } from "../../bench.ts";
import type { CodeHandle } from "../../code/CodeEditor.tsx";
import type { Command } from "../../code/keys.ts";
import type { IconName } from "../../icon-names.ts";
import type { MenuEntry, MenuTitle } from "../../kit/menu.ts";
import { isOn } from "../../lib/words.ts";
import { open } from "../../windows.ts";
import { file, revertAll, saveAndRun, shut, tabs } from "./model.ts";

export interface CodeTools { editor: () => CodeHandle | undefined; find: () => void }
export function editItems(t: CodeTools): MenuEntry[] {
  const item = (label: string, command: Command, keys?: string): MenuEntry => ({ label, keys, run: () => t.editor()?.run(command) });
  return [item("Undo", "undo", "Mod+Z"), item("Redo", "redo", "Mod+Shift+Z"), "-", item("Cut", "cut", "Mod+X"), item("Copy", "copy", "Mod+C"), "-", item("Select All", "selectAll", "Mod+A"), item("Toggle Comment", "comment", "Mod+/"), "-", { label: "Find...", icon: "search", keys: "Mod+F", run: t.find }];
}
export const codeMenus = (t: CodeTools): MenuTitle[] => [
  { label: "File", items: () => [{ label: "Save and Run", icon: "run", keys: "Mod+S", run: saveAndRun }, "-", { label: "Revert to the Shipped Text", icon: "revert", run: revertAll }, "-", { label: "Open a Project...", icon: "folder", run: () => open("explorer") }, { label: "Close This File", disabled: tabs().length < 2, run: () => shut(file()) }] },
  { label: "Edit", items: () => editItems(t) },
  { label: "Board", items: () => [
    ...boards().map((b): MenuEntry => ({ label: b.name, icon: `board-${b.id}` as IconName, bold: b.id === board(), run: () => openBoard(b.id) })), "-",
    { label: isOn(status(board())) ? "Turn Off" : "Turn On", icon: "power", run: () => power(board(), !isOn(status(board()))) }, { label: "Reboot", icon: "reboot", disabled: !isOn(status(board())), run: () => reboot(board()) }, { label: "Show Me the Board", icon: "camera", run: () => lookAt(board()) }, "-", { label: "USB Board...", icon: "usb", run: () => open("usb") }] },
  { label: "View", items: () => [{ label: "DevTools", icon: "devtools", run: () => open("devtools") }, { label: "Console", icon: "console", run: () => open("console") }, { label: "Simulator", icon: "screen", run: () => open("screen") }, "-", { label: "Full Screen", run: fullScreen }] },
];
