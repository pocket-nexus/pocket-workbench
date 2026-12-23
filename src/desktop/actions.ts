// What several parts of the desktop start: open a board's code, look into it.
import { batch, createSignal } from "solid-js";
import type { BoardId } from "../contract.ts";
import { boardOf, load, projects, run, status, usb } from "./bench.ts";
import { closeMenus } from "./kit/menu.ts";
import { open, pair, type SimId } from "./windows.ts";

/** The board the desktop is about: Code runs on it, DevTools and Screen look at it. */
const [board, setBoard] = createSignal<BoardId>("tab5");
/** The project in the Code window. */
const [project, setProject] = createSignal("");
export { board, project };
/** Run writes to the board on the cable too. */
const [real, setReal] = createSignal(false);
export { setReal };
export const onUsb = () => real() && usb().state !== "none" && usb().board === board();
export const runProject = (id: string) => run(board(), id, onUsb());

/** What runs on a board, or what it starts with while nothing does. */
export const projectOn = (id: BoardId) => status(id)?.project ?? boardOf(id)?.project ?? "";
/** Every window follows: Run must never send one board's app to another because a different window picked the board. */
export function pickBoard(id: BoardId) { const runs = projectOn(id); closeMenus(); batch(() => { setBoard(id); setProject(runs); }); load(runs); }
export const simOf = (id: BoardId): SimId => `sim:${id}`;
/** The code, and beside it the board that runs it. `again`: also when the windows were moved since. */
export function openBoard(id: BoardId, again = true) { pickBoard(id); pair("code", simOf(id), again); }
export function debugBoard(id: BoardId, again = true) { pickBoard(id); pair("devtools", simOf(id), again); }
/** A project in Code, with a board it was drawn for: the one in use when it is one of them. */
export function openProject(id: string) {
  const fits = projects().find((p) => p.id === id)?.boards.filter(boardOf) ?? [], [first] = fits;
  closeMenus(); batch(() => { if (first && projectOn(board()) !== id && !fits.includes(board())) setBoard(first); setProject(id); }); load(id); pair("code", simOf(board()));
}
