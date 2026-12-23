// The component tree of the running app.
import { createEffect, createMemo, createSignal, untrack } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import type { PartHandle, PartProps } from "../parts.ts";
import type { DebugClient, TreeNode } from "./client.ts";
import { CELL, createScroll, fit, Grid, PITCH, type Cell, type GridRow } from "./Grid.tsx";

export interface TreeViewProps extends Omit<PartProps, "handle"> {
  client: DebugClient;
  handle?: (part: TreeHandle) => void;
  /** double click or Enter on a node, for instance to show where it is written (`findSource`) */
  onOpen?: (node: TreeNode) => void;
}
export interface TreeHandle extends PartHandle {
  /** Shows only nodes whose name, tag, class or text holds this, with those above them. Answers how many there are. */
  search(text: string): number;
  expandAll(): void; collapseAll(): void;
}
const LEFT = 6, INDENT = 12, ARROW = 12, TEXT_ROOM = 28;

export function TreeView(props: TreeViewProps) {
  const [closed, setClosed] = createSignal<ReadonlySet<number>>(new Set()), [query, setQuery] = createSignal(""), [over, setOver] = createSignal<number>(), [focused, setFocused] = createSignal(false);
  const holds = (n: TreeNode, q: string) => [n.name, n.tag, n.class, n.text].some((s) => s?.toLowerCase().includes(q));
  const matches = createMemo(() => { const q = query().trim().toLowerCase(), found = new Set<number>(); if (!q) return found; const visit = (n: TreeNode) => { if (holds(n, q)) found.add(n.id); n.children.forEach(visit); }; const root = props.client.tree(); if (root) visit(root); return found; });
  /** The nodes on show, top to bottom. */
  const rows = createMemo(() => {
    const all: TreeNode[] = [], root = props.client.tree(), shut = closed(), only = query().trim() ? matches() : undefined, keep = new Set<number>(); if (!root) return all;
    if (only) for (const id of only) for (let n = props.client.node(id); n && !keep.has(n.id); n = n.parent) keep.add(n.id);
    const visit = (n: TreeNode) => { if (only && !keep.has(n.id)) return; all.push(n); if (only || !shut.has(n.id)) n.children.forEach(visit); }; visit(root); return all;
  });
  const scroll = createScroll(() => rows().length, () => props.height, (s) => props.onScroll?.(s)), place = () => rows().findIndex((n) => n.id === props.client.selected());
  createEffect((last: number | undefined) => { const id = props.client.selected(); if (id !== undefined && id !== last) untrack(() => { for (let n = props.client.node(id)?.parent; n; n = n.parent) toggle(n, true); const at = place(); if (at >= 0) scroll.show(at); }); return id; });
  function toggle(n: TreeNode, open = closed().has(n.id)) { if (!n.children.length || open !== closed().has(n.id)) return; const next = new Set(closed()); if (open) next.delete(n.id); else next.add(n.id); setClosed(next); }
  const choose = (index: number) => { const n = rows()[Math.max(0, Math.min(rows().length - 1, index))]; if (n) { props.client.select(n.id); scroll.show(rows().indexOf(n)); } };

  const draw = (index: number): GridRow => {
    const n = rows()[index]!, c = props.colors, chosen = props.client.selected() === n.id, strong = chosen && focused(), pale = !!query().trim() && !matches().has(n.id), ink = (color: string) => (strong ? c.onAccent : chosen && color === c.muted ? c.text : pale ? c.muted : color);
    const cells: Cell[] = []; let x = LEFT + n.depth * INDENT;
    if (n.children.length) cells.push({ x, text: closed().has(n.id) && !query().trim() ? "▸" : "▾", color: ink(c.muted) }); x += ARROW;
    const add = (text: string, color: string) => { const shown = fit(text, Math.floor((props.width - x - LEFT) / CELL)); if (shown) cells.push({ x, text: shown, color: ink(color) }); x += (shown.length + 1) * CELL; };
    if (n.name) add(n.name, c.accent); add(n.tag, n.name ? c.muted : c.syntax.tag); if (n.text !== undefined) add(`"${fit(n.text, TEXT_ROOM)}"`, c.syntax.string); if (n.class) add(n.class, c.muted);
    return { cells, ...(chosen ? { ground: strong ? c.accent : c.selection } : over() === n.id ? { ground: c.currentLine } : {}) };
  };

  const handle: TreeHandle = {
    key(e) {
      if (e.kind !== "key" || !e.pressed) return false; const at = place(), n = rows()[at], page = Math.max(1, Math.floor(props.height / PITCH) - 1);
      switch (e.key) {
        case "ArrowUp": choose(at < 0 ? rows().length - 1 : at - 1); return true; case "ArrowDown": choose(at + 1); return true;
        case "PageUp": choose(at - page); return true; case "PageDown": choose(at + page); return true; case "Home": choose(0); return true; case "End": choose(rows().length - 1); return true;
        case "ArrowLeft": if (n?.children.length && !closed().has(n.id) && !query()) toggle(n, false); else if (n?.parent) props.client.select(n.parent.id); return true;
        case "ArrowRight": if (n && closed().has(n.id)) toggle(n, true); else if (n?.children.length) choose(at + 1); return true;
        case " ": if (n) toggle(n); return !!n; case "Enter": if (n) props.onOpen?.(n); return !!n;
        case "Escape": if (props.client.selected() === undefined) return false; props.client.select(undefined); return true;
      }
      return false;
    },
    pointer(kind, x, y, press) {
      if (kind === "leave") { setOver(); props.client.inspect(undefined); return; } const n = y < 0 || y >= props.height ? undefined : rows()[scroll.at(y)];
      if (kind === "hover") { if (over() !== n?.id) { setOver(n?.id); props.client.inspect(n?.id); } return; } if (kind !== "down" || !n) { if (kind === "down") props.client.select(undefined); return; }
      const arrow = LEFT + n.depth * INDENT; if (n.children.length && x >= arrow - 4 && x < arrow + ARROW) { toggle(n); return; }
      props.client.select(n.id); if (press.clicks === 2) { if (props.onOpen) props.onOpen(n); else toggle(n); }
    },
    wheel: (_, dy) => scroll.by(dy), scrollTo: scroll.scrollTo, focus: setFocused, cursor: () => "default",
    search(text) { setQuery(text); scroll.scrollTo(0); return matches().size; }, expandAll: () => setClosed(new Set<number>()),
    collapseAll() { const all = new Set<number>(), visit = (n: TreeNode) => { if (n.children.length && n.depth) all.add(n.id); n.children.forEach(visit); }, root = props.client.tree(); if (root) visit(root); setClosed(all); },
  };
  untrack(() => props.handle?.(handle));
  return <View class="absolute left-0 top-0 overflow-hidden contain-strict" style={{ width: props.width, height: props.height, bgColor: props.colors.ground }}><Grid scroll={scroll} width={props.width} row={draw} /></View>;
}
