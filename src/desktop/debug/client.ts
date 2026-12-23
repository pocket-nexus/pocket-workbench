// The DevTools of one board, without a screen: speaks the protocol of docs/DEVTOOLS.md and keeps what it hears as signals.
// Lines go out through `send`, come in through `receive`; `tick` once a frame.
import { batch, createSignal } from "solid-js";
import type { DeviceStatus } from "../../contract.ts";

/** One node of the running app. A Text holds the text of all its runs. */
export interface TreeNode { id: number; tag: "Screen" | "View" | "Text" | "Image"; /** `debugName` in the source */ name?: string; class?: string; text?: string; depth: number; parent?: TreeNode; children: TreeNode[] }
export interface Rect { id: number; x: number; y: number; width: number; height: number }
export interface Sample { ms: number; fps: number }
export interface Evaluation { code: string; ok: boolean; value: string }
/** Input on the tape: frames `from` to `to`, both included. `keys` holds the bits of the buttons that were down. */
export interface TapeEvent { from: number; to: number; kind: "touch" | "key"; keys: number }

interface WireNode { i: number; t: string; n?: string; c?: string; x?: string; k?: WireNode[] }
interface WireTape { frames: number; masks: [number, number][]; touch?: [number, number[]][] }
type FromGuest =
  | { t: "hello"; frame: number } | { t: "tree"; frame: number; root: WireNode } | { t: "inspect"; id: number; rect: [number, number, number, number] | null }
  | { t: "stats"; frame: number; nodes: number; tapeLen: number; paused: boolean } | { t: "evalResult"; id: number; ok: boolean; value: string } | { t: "tape"; tape: WireTape } | { t: "error"; frame: number; message: string };

export const SAMPLES = 120;
const RESULTS = 100;
/** Desktop frames: how often a running board's tape is asked for, at most · how long a seek may take before the next one goes out · between two moves of the running frame number */
const TAPE_EVERY = 30, PATIENCE = 1200, STEADY = 6;
const TAGS: Record<string, TreeNode["tag"]> = { root: "Screen", surfaces: "Screen", view: "View", text: "Text", image: "Image" };

export type DebugClient = ReturnType<typeof createDebugClient>;
/** `hz`: guest turns a second of the board. */
export function createDebugClient(send: (line: string) => void, hz = 60) {
  const say = (message: object) => send(JSON.stringify(message));
  const [tree, setTree] = createSignal<TreeNode>(), [selected, setSelected] = createSignal<number>(), [hovered, setHovered] = createSignal<number>(), [rect, setRect] = createSignal<Rect | null>(null);
  const [paused, setPaused] = createSignal(false), [frame, setFrame] = createSignal(0), [length, setLength] = createSignal(0), [first, setFirst] = createSignal(0), [events, setEvents] = createSignal<TapeEvent[]>([]), [seeking, setSeeking] = createSignal<number>();
  const [samples, setSamples] = createSignal<Sample[]>([]), [results, setResults] = createSignal<Evaluation[]>([]), [nodes, setNodes] = createSignal(0);
  let byId = new Map<number, TreeNode>(), asked = 0, refreshIn = 0, tapeIn = 0, watching = false, next: number | undefined, waited = 0, turns = 0, exact = 0, last = 0;
  const waiting = new Map<number, { code: string; done: (result: Evaluation) => void }>();

  const at = (n: number) => { exact = n; setFrame(n); if (n > length()) setLength(n); };
  const look = () => { const id = hovered() ?? selected() ?? 0; if (id === last) return; last = id; say({ t: "inspect", id }); if (!id) setRect(null); };
  /** The tree of a paused board comes only when asked for, and only the guest knows its frame. */
  const refresh = (guestTurns = 0) => { refreshIn = Math.ceil((guestTurns + 2) * 60 / hz) + 1; };
  const go = (to: number) => { waited = 0; setSeeking(to); say({ t: "seek", frame: to }); };

  function read(wire: WireNode, depth: number, parent?: TreeNode): TreeNode {
    const node: TreeNode = { id: wire.i, tag: TAGS[wire.t] ?? "View", depth, children: [], ...(parent && { parent }), ...(wire.n && { name: wire.n }), ...(wire.c && { class: wire.c }) };
    const runs = (wire.k ?? []).filter((k) => k.t === "#text"); if (runs.length || wire.x) node.text = (wire.x ?? "") + runs.map((k) => k.x ?? "").join("");
    // Below the screen are the framework's layers, for the app and for what opens over it: they say nothing.
    const kids = (wire.k ?? []).flatMap((k) => (k.t === "#text" ? [] : depth === 0 && k.t === "view" && !k.c && !k.n ? (k.k ?? []) : [k]));
    byId.set(node.id, node); node.children = kids.map((k) => read(k, depth + 1, node)); return node;
  }
  function receive(line: string) {
    let m: FromGuest; try { m = JSON.parse(line) as FromGuest; } catch { return; }
    batch(() => {
      switch (m.t) {
        case "hello": if (seeking() === undefined) restart(); last = 0; break;
        case "tree": byId = new Map(); setTree(read(m.root, 0)); setNodes(byId.size); at(m.frame); if (selected() !== undefined && !byId.has(selected()!)) select(undefined); break;
        case "inspect": if (m.id === (hovered() ?? selected())) setRect(m.rect && { id: m.id, x: m.rect[0], y: m.rect[1], width: m.rect[2], height: m.rect[3] }); break;
        case "stats": {
          setPaused(m.paused); at(m.frame); setFirst(m.frame - m.tapeLen);
          if (m.paused && seeking() !== undefined) { setSeeking(); if (next !== undefined && next !== m.frame) go(next); else { refresh(); look(); } next = undefined; }
          // A moving node: where it is now.
          else if (last) say({ t: "inspect", id: last });
          break;
        }
        case "evalResult": { const w = waiting.get(m.id); if (!w) break; waiting.delete(m.id); const result = { code: w.code, ok: m.ok, value: m.value }; setResults((all) => [...all.slice(1 - RESULTS), result]); w.done(result); if (paused()) refresh(); break; }
        // After a seek the guest has recorded up to that frame only: the longer tape is the session.
        case "tape": if (m.tape.frames >= length() - 3 * TAPE_EVERY || !events().length) setEvents(eventsOf(m.tape)); if (m.tape.frames > length()) setLength(m.tape.frames); break;
      }
    });
  }
  /** Another program runs on the board: nothing of the last one holds. */
  function restart() { batch(() => { byId = new Map(); setTree(); setSelected(); setHovered(); setRect(null); setPaused(false); setEvents([]); setLength(0); setFirst(0); at(0); setSeeking(); setSamples([]); next = undefined; last = 0; for (const w of waiting.values()) w.done({ code: w.code, ok: false, value: "The board started again before it answered" }); waiting.clear(); }); }
  function select(id: number | undefined) { setSelected(id); look(); }
  function pause() { if (!paused()) { setPaused(true); say({ t: "pause" }); refresh(); } }
  function seek(to: number) { if (first() > 0) return; const target = Math.max(1, Math.min(Math.round(to), length())); if (seeking() === undefined) go(target); else next = target; }

  return {
    // ---- what is known ----
    tree, nodes, node: (id: number | undefined) => (tree(), id === undefined ? undefined : byId.get(id)), selected, hovered,
    /** where the hovered or else the selected node is, in the board's pixels; null when it is not drawn */ rect,
    paused, /** the frame the board is at */ frame, /** frames recorded; more than `frame` after a seek */ length, /** oldest frame on the tape: more than 0 after ten minutes, and then there is no way back */ first, events,
    /** the frame a seek is on its way to */ seeking,
    /** the last SAMPLES measurements, oldest first */ samples, results,

    // ---- what comes in ----
    receive, restart,
    /** a board's status, as often as the page sends it */
    status(s: Pick<DeviceStatus, "state" | "ms" | "fps">) {
      if (s.state === "off" || s.state === "failed" || s.state === "hung") { setSeeking(); next = undefined; }
      if (s.state === "running") setSamples((all) => [...all.slice(1 - SAMPLES), { ms: s.ms, fps: s.fps }]);
    },
    /** once a frame */
    tick() {
      if (refreshIn && --refreshIn === 0) say({ t: "getTree" });
      if (seeking() !== undefined && ++waited > PATIENCE) { setSeeking(); next = undefined; }
      if (paused() || seeking() !== undefined) return;
      // The guest tells its frame twice a second; in between it runs on at the board's rate.
      exact += hz / 60; if (++turns % STEADY === 0) { const n = exact; at(Math.floor(n)); exact = n; }
      // A tape with more on it costs the board more to write down.
      if (watching && --tapeIn <= 0) { tapeIn = TAPE_EVERY + events().length; say({ t: "dumpTape" }); }
    },

    // ---- what to do ----
    select, inspect: (id: number | undefined) => { setHovered(id); look(); },
    pause, resume() { if (paused()) { setPaused(false); say({ t: "resume" }); } },
    /** Plays frames one a turn; a negative number goes back, which replays the tape. */
    step(n = 1) { if (n < 0) { seek(frame() + n); return; } pause(); say({ t: "step", n }); at(frame() + n); refresh(n); },
    /** One seek is on its way at a time; of those asked for meanwhile the last one follows. */
    seek,
    getTree: () => say({ t: "getTree" }),
    /** Evaluates in the app's global scope, between two frames. */
    evaluate(code: string) { const id = ++asked; return new Promise<Evaluation>((done) => { waiting.set(id, { code, done }); say({ t: "eval", id, code }); }); },
    /** Keeps `events` up to date while a timeline is on show. */
    watchTape(on: boolean) { watching = on; tapeIn = 0; if (on && paused()) say({ t: "dumpTape" }); },
  };
}

/** Runs of frames with a finger on the glass or a button down. */
export function eventsOf(tape: Pick<WireTape, "masks" | "touch">): TapeEvent[] {
  const found: TapeEvent[] = []; let at = 0;
  for (const [mask, run] of tape.masks) { if (mask) found.push({ from: at, to: at + run - 1, kind: "key", keys: mask }); at += run; }
  let touch: TapeEvent | undefined; for (const [frame] of tape.touch ?? []) if (touch && frame <= touch.to + 1) touch.to = frame; else found.push((touch = { from: frame, to: frame, kind: "touch", keys: 0 }));
  return found.sort((a, b) => a.from - b.from);
}

/** Where a node is written: by its name, its class or its text. The place that says most of these wins. */
export function findSource(node: TreeNode, files: Record<string, string>): { file: string; line: number; column: number } | undefined {
  const words = [node.name && `debugName="${node.name}"`, node.class && `"${node.class}"`, node.text && node.text.length > 1 && node.text].filter((w): w is string => !!w); let best: { file: string; line: number; column: number; score: number } | undefined;
  for (const [file, text] of Object.entries(files)) if (/\.tsx$/.test(file)) text.split("\n").forEach((line, i) => {
    const found = words.filter((w) => line.includes(w)); if (!found.length) return;
    const tag = line.lastIndexOf("<", line.indexOf(found[0]!)), score = found.reduce((sum, w) => sum + w.length, 0) + (line.startsWith(`<${node.tag}`, tag) ? 4 : 0);
    if (score > (best?.score ?? 0)) best = { file, line: i + 1, column: Math.max(0, tag) + 1, score };
  });
  return best && { file: best.file, line: best.line, column: best.column };
}
