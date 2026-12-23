// What is known of the selected node: what it is, where it is on the board's screen, and what its class says.
import { createMemo, Show, untrack } from "solid-js";
import { Text, View } from "@pocketjs/framework/solid/components";
import type { PartHandle, PartProps } from "../parts.ts";
import type { DebugClient, Rect } from "./client.ts";
import { CELL, createScroll, fit, Grid, PAD, PITCH, type Cell, type GridRow } from "./Grid.tsx";
import { explain } from "./utilities.ts";

export interface NodeInfoProps extends PartProps {
  client: DebugClient;
  /** the board's screen in logical pixels */
  screen: { width: number; height: number; round?: boolean };
}
const LEFT = 10, GAP = 12, /** the picture of the screen at most */ MAP_W = 128, MAP_H = 84;
const alike = (a: Rect | null, b: Rect | null) => a === b || (!!a && !!b && a.id === b.id && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);

export function NodeInfo(props: NodeInfoProps) {
  const node = createMemo(() => props.client.node(props.client.selected()));
  // While the pointer is over another node, the client knows where that one is: this one stays where it was last.
  const rect = createMemo<Rect | null>((last) => { const { client } = props, id = client.selected(), over = client.hovered(); if (over !== undefined && over !== id) return last?.id === id ? last : null; const r = client.rect(); return r?.id === id ? r : null; }, null, { equals: alike });
  const scale = createMemo(() => Math.min(MAP_W / props.screen.width, MAP_H / props.screen.height)), mapW = () => Math.round(props.screen.width * scale()), mapH = () => Math.round(props.screen.height * scale());
  const top = () => PAD + 2 * PITCH + 6 + mapH() + 10, room = () => Math.floor((props.width - 2 * LEFT) / CELL);
  const rows = createMemo<GridRow[]>(() => {
    const n = node(), c = props.colors, all: GridRow[] = []; if (!n) return all;
    const title = (text: string) => all.push({ cells: [{ x: LEFT, text, color: c.muted }] });
    if (n.text) { title("text"); for (let i = 0; i < n.text.length && i < 6 * room(); i += room() - 1) all.push({ cells: [{ x: LEFT + CELL, text: n.text.slice(i, i + room() - 1).replace(/\n/g, " "), color: c.syntax.string }] }); }
    if (n.class) {
      const list = n.class.split(" ").map((text) => ({ text, means: explain(text) })), wide = Math.min(Math.max(...list.map((u) => u.text.length)), Math.floor(room() * 0.55)); if (all.length) all.push({ cells: [] }); title("class");
      for (const { text, means } of list) { const x = LEFT + (wide + 3) * CELL; all.push({ cells: [{ x: LEFT + CELL, text: fit(text, wide), color: c.text }, { x: x + (means.hex ? 2 * CELL : 0), text: fit(means.text, room() - wide - 3 - (means.hex ? 2 : 0)), color: c.muted }], ...(means.hex && { swatch: { x, color: solid(means.hex), line: c.line } }) }); }
    }
    return all;
  });
  const scroll = createScroll(() => rows().length, () => Math.max(PITCH, props.height - top()), (s) => props.onScroll?.({ ...s, total: s.total + top(), view: props.height }));
  const path = () => { const names: string[] = []; for (let n = node()?.parent; n; n = n.parent) names.unshift(n.name ?? n.tag); const text = names.join(" › ") || "holds everything the app draws"; return text.length > room() ? `…${text.slice(1 - room())}` : text; };
  const facts = (): [string, number][] => { const r = rect(); return r ? [["x", r.x], ["y", r.y], ["width", r.width], ["height", r.height]] : []; };
  const Line = (p: Cell & { y: number }) => <Text class="absolute text-xs font-mono leading-[17]" style={{ insetL: p.x, insetT: p.y, textColor: p.color }}>{p.text}</Text>;

  const handle: PartHandle = {
    wheel: (_, dy) => scroll.by(dy), scrollTo: scroll.scrollTo, cursor: () => "default",
    key(e) { if (e.kind !== "key" || !e.pressed || !/^(Arrow|Page)(Up|Down)$/.test(e.key)) return false; scroll.by((e.key.endsWith("Up") ? -1 : 1) * (e.key.startsWith("P") ? props.height - top() : PITCH)); return true; },
  };
  untrack(() => props.handle?.(handle));
  return (
    <View class="absolute left-0 top-0 overflow-hidden contain-strict" style={{ width: props.width, height: props.height, bgColor: props.colors.ground }}>
      <Show when={node()} fallback={<Line x={LEFT} y={PAD} text={fit("Select a node in the tree.", room())} color={props.colors.muted} />}>{(n) => <>
        <Line x={LEFT} y={PAD} text={n().name ?? n().tag} color={n().name ? props.colors.accent : props.colors.syntax.tag} />
        <Line x={LEFT + ((n().name ?? n().tag).length + 1) * CELL} y={PAD} text={`${n().name ? `${n().tag} ` : ""}#${n().id}`} color={props.colors.muted} />
        <Line x={LEFT} y={PAD + PITCH} text={path()} color={props.colors.muted} />
        <View class="absolute overflow-hidden contain-strict" style={{ insetL: LEFT, insetT: PAD + 2 * PITCH + 6, width: mapW(), height: mapH(), radius: props.screen.round ? mapW() / 2 : 2, bgColor: props.colors.gutter, borderColor: props.colors.line, borderWidth: 1 }}>
          <Show when={rect()}>{(r) => <View class="absolute left-0 top-0" style={{ width: Math.max(3, r().width * scale()), height: Math.max(3, r().height * scale()), translateX: r().x * scale(), translateY: r().y * scale(), bgColor: `${props.colors.accent}40`, borderColor: props.colors.accent, borderWidth: 1 }} />}</Show>
        </View>
        <Show when={rect()} fallback={<Line x={LEFT + mapW() + GAP} y={PAD + 2 * PITCH + 4} text="not drawn" color={props.colors.muted} />}>
          {facts().map((_, i) => <><Line x={LEFT + mapW() + GAP} y={PAD + 2 * PITCH + 4 + i * PITCH} text={facts()[i]?.[0] ?? ""} color={props.colors.muted} /><Line x={LEFT + mapW() + GAP + 7 * CELL} y={PAD + 2 * PITCH + 4 + i * PITCH} text={String(facts()[i]?.[1] ?? "").padStart(5)} color={props.colors.syntax.number} /></>)}
        </Show>
        <View class="absolute left-0 overflow-hidden contain-strict" style={{ insetT: top(), width: props.width, height: Math.max(0, props.height - top()) }}><Grid scroll={scroll} width={props.width} row={(i) => rows()[i]!} /></View>
      </>}</Show>
    </View>
  );
}
const solid = (hex: string) => (hex.length < 6 ? `#${[...hex.slice(1, 4)].map((c) => c + c).join("")}` : hex.slice(0, 7));
