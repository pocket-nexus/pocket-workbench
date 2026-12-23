import { onUsb, openReal, setReal } from "../actions.ts";
import { boardOf, boards, ON_USB, usb } from "../bench.ts";
import type { BoardId } from "../../contract.ts";
import type { IconName } from "../icon-names.ts";
import { Picker, type Choice } from "../kit/Picker.tsx";
import { isThere } from "../lib/usb.ts";
import { open } from "../windows.ts";

export const boardIcon = (id: BoardId) => `board-${id}` as IconName;
/** The simulated boards. `real`: also the one on the USB cable, and the way to connect one. */
export function BoardPicker(p: { value: BoardId; choose: (id: BoardId) => void; width?: number; real?: boolean }) {
  const list = (): (Choice<BoardId | "real" | "connect"> | "-")[] => {
    const all: ReturnType<typeof list> = boards().map((b) => ({ id: b.id, label: b.name, icon: boardIcon(b.id) })), u = usb(); if (!p.real) return all;
    return isThere(u) ? [...all, "-", { id: "real", label: boardOf(u.board!)!.name + ON_USB, icon: "usb" }] : [...all, "-", { id: "connect", label: "Connect a Board...", icon: "usb" }];
  };
  const pick = (id: BoardId | "real" | "connect") => { if (id === "real") openReal(); else if (id === "connect") open("usb"); else { setReal(false); p.choose(id); } };
  return <Picker value={p.real && onUsb() ? "real" : p.value} choices={list()} choose={pick} width={p.width ?? 136} tip={p.real ? "The board Run sends the app to" : "The board this window works with"} style={{ marginR: 4 }} />;
}
