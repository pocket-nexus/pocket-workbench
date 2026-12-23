// The device manager: boards by maker, and the facts of one of them.
import { createMemo, createSignal, For, Show } from "solid-js";
import { Image, View } from "@pocketjs/framework/solid/components";
import type { Board, BoardId } from "../../contract.ts";
import { board, debugBoard, openBoard, projectOn } from "../actions.ts";
import { boardOf, boards, lookAt, ON_USB, power, projectTitle, reboot, status, usb } from "../bench.ts";
import { Button } from "../kit/Button.tsx";
import { Fold } from "../kit/Fold.tsx";
import { Icon } from "../kit/Icon.tsx";
import { area } from "../kit/input.ts";
import { openContext, type MenuEntry } from "../kit/menu.ts";
import { Label } from "../kit/Part.tsx";
import { CLEAR, disc, line, over, picture, textureSide, type Rgba } from "../kit/pixels.ts";
import { Pane, Splitter } from "../kit/Pane.tsx";
import { Row, ROW } from "../kit/Row.tsx";
import { Scroll } from "../kit/Scroll.tsx";
import { StatusBar } from "../kit/StatusBar.tsx";
import { wrap } from "../kit/text.ts";
import { count, firstLine, isOn, stateWord, toneOf } from "../lib/words.ts";
import { isThere } from "../lib/usb.ts";
import { contentSize } from "../shell/Window.tsx";
import { color, look, metric } from "../themes/look.ts";
import { open, type Win } from "../windows.ts";
import { boardIcon } from "./BoardPicker.tsx";

const FACT = 18, BADGE = 9;
const [side, setSide] = createSignal(200);

/** A red cross on a board that is off, a yellow warning on one that needs help. */
const badge = (kind: "off" | "help") => picture(`badge-${kind}`, BADGE, BADGE, (x, y): Rgba => {
  if (kind === "off") return [224, 24, 24, Math.max(line(x, y, 1.5, 1.5, 7.5, 7.5, 2), line(x, y, 7.5, 1.5, 1.5, 7.5, 2))];
  return over([0, 0, 0, Math.max(line(x, y, 4.5, 2.2, 4.5, 4.6, 1.3), disc(x, y, 4.5, 6.6, 0.8))], over([255, 214, 0, disc(x, y, 4.5, 4.5, 4)], over([90, 70, 0, disc(x, y, 4.5, 4.5, 4.5)], CLEAR)));
});
const badgeOf = (id: BoardId): "off" | "help" | undefined => { const s = status(id); return !isOn(s) ? "off" : toneOf(s) === "bad" ? "help" : undefined; };

const boardMenu = (id: BoardId): MenuEntry[] => {
  const on = isOn(status(id));
  return [
    { label: "Edit Its Code", icon: "editor", bold: true, run: () => openBoard(id) }, { label: "Debug", icon: "devtools", disabled: !on, run: () => debugBoard(id) }, { label: "Show Me the Board", icon: "camera", run: () => lookAt(id) }, "-",
    { label: on ? "Turn Off" : "Turn On", icon: "power", run: () => power(id, !on) }, { label: "Reboot", icon: "reboot", disabled: !on, run: () => reboot(id) },
  ];
};

type Line = { head: string } | { board: Board } | { real: true };
export function Devices(p: { win: Win }) {
  const [chosen, choose] = createSignal<BoardId>(board()), [shut, setShut] = createSignal<readonly string[]>([]);
  const size = createMemo(() => contentSize(p.win)), h = () => size().h - metric().status, left = () => Math.max(130, Math.min(side(), size().w - 220)), now = () => boardOf(chosen());
  const lines = createMemo<Line[]>(() => [...new Set(boards().map((b) => b.maker))].flatMap((maker): Line[] => [{ head: maker }, ...(shut().includes(maker) ? [] : boards().filter((b) => b.maker === maker).map((b) => ({ board: b })))]).concat({ head: "USB" }, shut().includes("USB") ? [] : { real: true }));
  const fold = (maker: string) => void setShut((all) => (all.includes(maker) ? all.filter((m) => m !== maker) : [...all, maker]));
  const running = () => boards().filter((b) => ["running", "paused"].includes(status(b.id)?.state ?? "")).length;
  const step = (by: number) => { const all = lines().flatMap((l) => ("board" in l ? [l.board.id] : [])), at = all.indexOf(chosen()); choose(all[Math.max(0, Math.min(all.length - 1, at + by))] ?? chosen()); };
  p.win.setMenus(() => [{ label: "Board", items: () => boardMenu(chosen()) }]);
  p.win.keys = (e) => { if (e.kind !== "key" || !e.pressed) return false; if (e.key === "ArrowDown") step(1); else if (e.key === "ArrowUp") step(-1); else if (e.key === "Enter") openBoard(chosen()); else return false; return true; };
  return (
    <>
      <Pane x={0} y={0} w={left()} h={h()} side>{(w, inner) => (
        <Scroll width={w()} height={inner()} total={(lines().length + 1) * ROW + 4}>{(room) => (
          <>
            <Row y={2} width={room()} icon="computer" label="Workbench" bold on={false} press={() => {}} />
            <For each={lines()}>{(l, i) => {
              const y = () => 2 + (i() + 1) * ROW;
              if ("head" in l) return <Row y={y()} width={room()} indent={20} icon="folder" label={l.head} on={false} press={() => {}} open={() => fold(l.head)}><View class="absolute left-[4] top-0 w-[18]" style={{ height: ROW }} ref={area({ down: () => fold(l.head) })}><Fold open={!shut().includes(l.head)} style={{ posType: 1, insetL: 5, insetT: 5 }} /></View></Row>;
              if ("real" in l) return <Row y={y()} width={room()} indent={38} icon="usb" label={isThere(usb()) ? `${boardOf(usb().board!)!.name}${ON_USB}` : "Connect a board..."} on={false} press={() => open("usb")} />;
              const id = l.board.id;
              return (
                <Row y={y()} width={room()} indent={38} icon={boardIcon(id)} label={l.board.name} on={chosen() === id} press={() => choose(id)} open={() => openBoard(id)} menu={(e) => { choose(id); openContext(e.sx, e.sy, boardMenu(id)); }}>
                  <Show when={badgeOf(id)}>{(kind) => <Image src={badge(kind())} style={{ posType: 1, insetL: 51, insetT: 9, width: textureSide(BADGE), height: textureSide(BADGE), hitPass: 1 }} />}</Show>
                </Row>
              );
            }}</For>
          </>
        )}</Scroll>
      )}</Pane>
      <Splitter x={left()} y={0} w={4} h={h()} value={left()} set={setSide} />
      <Show when={now()} keyed>{(b) => <Facts board={b} x={left() + 4} w={size().w - left() - 4} h={h()} />}</Show>
      <StatusBar cells={[{ text: `${running()} of ${count(boards().length, "board")} running` }]} />
    </>
  );
}

const AOT = "The real board has no JavaScript engine: its apps are compiled ahead of time. On this bench the same source runs as a script.";
function Facts(p: { board: Board; x: number; w: number; h: number }) {
  const b = p.board, s = () => status(b.id), on = () => isOn(s());
  const facts = (): [string, string][] => [
    ["Status", stateWord(s())], ["Application", projectTitle(projectOn(b.id))], ["Speed", on() ? `${s()!.fps} fps, ${s()!.ms.toFixed(1)} ms a frame` : "-"],
    ["Chip", b.soc], ["Screen", `${b.width} x ${b.height}${b.density > 1 ? ` at ${b.density}x` : ""}${b.round ? ", round" : ""}`], ["Input", [b.touch ? "touch" : "", b.keys.length ? count(b.keys.length, "key") : ""].filter(Boolean).join(", ")], ["Target", b.target],
  ];
  const note = () => firstLine(s()?.error ?? (b.aotOnly ? AOT : "")), noteLines = createMemo(() => wrap(note(), look().ui.face.body.slot, p.w - 28).slice(0, 4));
  return (
    <View class="absolute overflow-hidden" style={{ insetL: p.x, insetT: 0, width: p.w, height: p.h }}>
      <Icon name={boardIcon(b.id)} size={48} style={{ posType: 1, insetL: 12, insetT: 10 }} />
      <Label role="strong" width={p.w - 80} style={{ posType: 1, insetL: 70, insetT: 18 }}>{b.name}</Label>
      <Label tone="muted" width={p.w - 80} style={{ posType: 1, insetL: 70, insetT: 34 }}>{b.maker}</Label>
      <View class="absolute left-[12] right-[12] top-[66] h-[1]" style={{ bgColor: color().line }} />
      <For each={facts()}>{([name, value], i) => (
        <>
          <Label tone="muted" style={{ posType: 1, insetL: 12, insetT: 74 + i() * FACT }}>{`${name}:`}</Label>
          <Label tone={i() === 0 ? toneOf(s()) ?? "plain" : "plain"} width={p.w - 104} style={{ posType: 1, insetL: 92, insetT: 74 + i() * FACT }}>{value}</Label>
        </>
      )}</For>
      <For each={noteLines()}>{(text, i) => <Label tone={s()?.error ? "bad" : "muted"} style={{ posType: 1, insetL: 12, insetT: 82 + facts().length * FACT + i() * 15 }}>{text}</Label>}</For>
      <View class="absolute left-[12] bottom-[10] flex-row gap-2">
        <Button label="Edit Code" main press={() => openBoard(b.id)} />
        <Button label={on() ? "Turn Off" : "Turn On"} press={() => power(b.id, !on())} />
        <Button label="Reboot" press={() => reboot(b.id)} disabled={!on()} />
        <Button label="Show Me" press={() => lookAt(b.id)} />
      </View>
    </View>
  );
}
