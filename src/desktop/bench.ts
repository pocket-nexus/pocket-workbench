// The one place that talks to the page (globalThis.__bench): messages in become signals, calls become messages out.
import { createSignal, untrack } from "solid-js";
import type { BenchBridge, BenchToDesktop, Board, BoardId, DesktopToBench, DeviceStatus, Diagnostic, Project, ThemeId, Usb } from "../contract.ts";
import { appended, type Line } from "./lib/log.ts";

const bridge = (globalThis as { __bench?: BenchBridge }).__bench;
export const send = (m: DesktopToBench) => bridge?.send(m);

export interface Build { project: string; ok: boolean; ms: number; bytes: number; diagnostics: Diagnostic[]; /** counts builds, so two equal results are two events */ turn: number }
/** One project as the editor has it: the text on the page's side, and which files differ from the shipped ones. */
export interface Source { project: Project; edited: readonly string[]; /** counts the times the page sent the text, so an editor knows when to read it again */ turn: number }

const [boards, setBoards] = createSignal<readonly Board[]>([]);
const [projects, setProjects] = createSignal<readonly Omit<Project, "files">[]>([]);
const [devices, setDevices] = createSignal<Readonly<Record<string, DeviceStatus>>>({});
const [sources, setSources] = createSignal<Readonly<Record<string, Source>>>({});
const [builds, setBuilds] = createSignal<Readonly<Record<string, Build>>>({});
const [lines, setLines] = createSignal<readonly Line[]>([]);
const [selected, setSelected] = createSignal<BoardId | null>(null);
const [kept, setKept] = createSignal<Readonly<Record<string, string>> | null>(null);
/** The real board on the cable. */
const [usb, setUsb] = createSignal<Usb>({ state: "none" });
export { usb };
export { boards, builds, devices, kept, lines, projects, selected, sources };
export const boardOf = (id: BoardId) => boards().find((b) => b.id === id);
export const projectTitle = (id: string) => projects().find((p) => p.id === id)?.title ?? id;
export const status = (id: BoardId | null | undefined): DeviceStatus | undefined => (id ? devices()[id] : undefined);

/** After the name of the board on the cable, where the simulated one has it too. */
export const ON_USB = " (USB)";
type Listener<T> = (value: T) => void;
const devLines = new Set<Listener<{ id: BoardId; line: string }>>(), statuses = new Set<Listener<DeviceStatus[]>>(), shows = new Set<Listener<{ id: BoardId; app: "code" | "devtools" }>>(), themes = new Set<Listener<ThemeId>>();
const listen = <T,>(set: Set<Listener<T>>) => (f: Listener<T>) => { set.add(f); return () => { set.delete(f); }; };
/** Lines of the DevTools protocol from the selected board. */
export const onDevLine = listen(devLines);
/** Four times a second. */
export const onStatus = listen(statuses);
/** A board's card on the page: "Edit its code", "Debug". */
export const onShow = listen(shows);
/** The page's own switch for the look. */
export const onTheme = listen(themes);

let turn = 0;
function receive(m: BenchToDesktop) {
  switch (m.t) {
    case "welcome": setBoards(m.boards); setProjects(m.projects); setKept(m.kept); break;
    case "status": {
      const before = untrack(devices), next: Record<string, DeviceStatus> = {}; let changed = false;
      for (const d of m.devices) { const old = before[d.id]; if (old && (Object.keys(d) as (keyof DeviceStatus)[]).every((k) => old[k] === d[k]) && old.error === d.error) next[d.id] = old; else { next[d.id] = d; changed = true; } }
      if (changed) setDevices(next);
      for (const f of statuses) f(m.devices);
      break;
    }
    case "project": setSources((all) => ({ ...all, [m.project.id]: { project: m.project, edited: m.edited, turn: ++turn } })); break;
    case "saved": break;
    case "built": setBuilds((all) => ({ ...all, [m.id]: { project: m.project, ok: m.ok, ms: m.ms, bytes: m.bytes, diagnostics: m.diagnostics, turn: ++turn } })); break;
    case "dev": for (const f of devLines) f(m); break;
    case "show": for (const f of shows) f(m); break;
    case "usb": setUsb(m.usb); break;
    case "theme": for (const f of themes) f(m.theme); break;
    case "log": log(m.id, m.level, m.text, m.frame, m.usb); break;
  }
}
/** Lines carry the board's name, as the console shows it. */
const log = (id: BoardId, level: "log" | "warn" | "error", text: string, frame: number, real = false) => setLines((all) => appended(all, { board: (untrack(() => boardOf(id)?.name) ?? id) + (real ? ON_USB : ""), level, text, ...(real ? {} : { frame }) }));
export const clearLines = () => setLines([]);

/** Once a frame. A burst is spread over frames, so a chatty board cannot stop the desktop. */
export function poll() { for (let i = 0; i < 200; i++) { const m = bridge?.receive(); if (!m) return; receive(m); } }

// ---- what the desktop asks for ----
export const hello = () => send({ t: "hello" });
export function select(id: BoardId | null) { if (selected() === id) return; setSelected(id); send({ t: "select", id }); }
export function load(project: string) { if (!sources()[project]) send({ t: "open", project }); }
/** Remember a file's text, here and on the page. */
export function save(project: string, path: string, text: string) {
  const s = sources()[project]; if (!s || s.project.files[path] === text) return;
  setSources((all) => ({ ...all, [project]: { ...s, project: { ...s.project, files: { ...s.project.files, [path]: text } }, edited: s.edited.includes(path) ? s.edited : [...s.edited, path] } }));
  send({ t: "save", project, path, text });
}
export const revert = (project: string) => send({ t: "revert", project });
export const run = (id: BoardId, project: string, usb: boolean) => send({ t: "run", id, project, usb });
export const connect = () => send({ t: "usb", do: "connect" });
export const disconnect = () => send({ t: "usb", do: "disconnect" });
export const nameBoard = (id: BoardId) => send({ t: "usb", do: "name", id });
export const fullScreen = () => send({ t: "full" });
export const power = (id: BoardId, on: boolean) => send({ t: "power", id, on });
export const reboot = (id: BoardId) => send({ t: "reboot", id });
export const lookAt = (at: BoardId | "laptop" | "bench") => send({ t: "look", at });
export const dev = (id: BoardId, line: string) => send({ t: "dev", id, line });
export const keep = (key: string, value: string) => { setKept((k) => ({ ...k, [key]: value })); send({ t: "keep", key, value }); };
export const press = (id: BoardId, bit: number, down: boolean) => send({ t: "press", id, bit, down });
export const touch = (id: BoardId, phase: "down" | "move" | "up", x: number, y: number) => send({ t: "touch", id, phase, x, y });
export const watch = (id: BoardId, on: boolean, pixels?: number) => send({ t: "watch", id, on, pixels });
export const takePreview = (id: BoardId) => bridge?.takePreview(id);
