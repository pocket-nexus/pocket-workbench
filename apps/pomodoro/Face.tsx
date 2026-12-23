import { createEffect, createMemo, For, on, type JSX } from "solid-js";
import { Text, View, type NodeMirror } from "@pocketjs/framework/solid/components";
import { animate, jump } from "@pocketjs/framework/animation";
import { BTN } from "@pocketjs/framework/input";
import { canChooseLength, CHEER, paused, SESSIONS, type Phase, type Timer } from "./timer";

const NAMES: Record<Phase, string> = { focus: "Focus", break: "Break", rest: "Rest" };
const CHEERS: Record<Phase, string> = { focus: "Back to it", break: "Well done", rest: "All four!" };

/** A digit in a cell of its own, so a narrow 1 does not move its neighbour. It drops in when it changes. */
function Digit(p: { x: number; y: number; ink: string; children: string }) {
  let node: NodeMirror | undefined;
  const digit = createMemo(() => p.children);
  createEffect(on(digit, () => {
    if (!node) return;
    jump(node, "translateY", -10);
    animate(node, "translateY", 0, { dur: 160, easing: "out" });
  }, { defer: true }));
  return (
    <View class="absolute w-[60] flex-col items-center" style={{ insetL: p.x, insetT: p.y }}>
      <Text ref={node} class="text-[96px] font-display-bold leading-[80]" style={{ textColor: p.ink }}>{digit()}</Text>
    </View>
  );
}

function Dots(p: { done: number; ink: string }) {
  return (
    <View class="absolute right-[12] top-[15] flex-row gap-[5]">
      <For each={Array.from({ length: SESSIONS }, (_, i) => i)}>
        {(i) => <View class="w-[9] h-[9] rounded-full border-2" style={{ borderColor: p.ink, bgColor: i < p.done ? p.ink : "#00000000" }} />}
      </For>
    </View>
  );
}

/** The name of a key and what it does now. It fills while the key is down. */
function Key(p: { name: string; down: boolean; ink: string; paper: string; children: JSX.Element }) {
  return (
    <View class="flex-row items-center gap-1">
      <View class="w-[17] h-[17] rounded-[5] border-2 flex-row items-center justify-center" style={{
        borderColor: p.ink, bgColor: p.down ? p.ink : "#00000000",
      }}>
        <Text class="text-xs font-bold" style={{ textColor: p.down ? p.paper : p.ink }}>{p.name}</Text>
      </View>
      <Text class="text-xs font-bold" style={{ textColor: p.ink }}>{p.children}</Text>
    </View>
  );
}

export function Face(p: { timer: Timer; keys: number; ink: string; paper: string }) {
  const digits = () => {
    const seconds = Math.ceil(p.timer.left - 0.001);
    return `${Math.floor(seconds / 60)}`.padStart(2, "0") + `${seconds % 60}`.padStart(2, "0");
  };
  return (
    <>
      <Text class="absolute left-[12] top-[10] text-sm font-bold" style={{ textColor: p.ink }}>{NAMES[p.timer.phase]}</Text>
      <Dots done={p.timer.done} ink={p.ink} />
      <Digit x={7} y={36} ink={p.ink}>{digits()[0]!}</Digit>
      <Digit x={68} y={36} ink={p.ink}>{digits()[1]!}</Digit>
      <Digit x={7} y={116} ink={p.ink}>{digits()[2]!}</Digit>
      <Digit x={68} y={116} ink={p.ink}>{digits()[3]!}</Digit>
      <View class="absolute left-[11] top-[211] w-[114] flex-row justify-between">
        <Key name="A" down={(p.keys & BTN.CIRCLE) !== 0} ink={p.ink} paper={p.paper}>
          {p.timer.running ? "Pause" : paused(p.timer) ? "Go on" : "Start"}
        </Key>
        <Key name="B" down={(p.keys & BTN.CROSS) !== 0} ink={p.ink} paper={p.paper}>
          {canChooseLength(p.timer) ? "Time" : "Skip"}
        </Key>
      </View>
    </>
  );
}

/** Rings that widen and fade while the finished session gets its dot. */
export function Cheer(p: { timer: Timer; color: string }) {
  const seconds = () => CHEER - p.timer.cheer;
  const Ring = (r: { delay: number }) => {
    const t = () => Math.min(1, Math.max(0, (seconds() - r.delay) / 1.8)), size = () => 130 + 180 * (1 - (1 - t()) ** 3);
    return (
      <View class="absolute arc-start-[0] arc-sweep-[360]" style={{
        insetL: 67.5 - size() / 2, insetT: 112 - size() / 2, width: size(), height: size(),
        arcWidth: 2 + 8 * (1 - t()), opacity: t() === 0 ? 0 : 1 - t(), bgColor: p.color,
      }} />
    );
  };
  return (
    <>
      <Ring delay={0} /><Ring delay={0.5} /><Ring delay={1} />
      <Dots done={p.timer.done} ink={p.color} />
      <Text class="absolute left-0 top-[98] w-[135] text-center text-xl font-bold" style={{ textColor: p.color }}>{CHEERS[p.timer.phase]}</Text>
    </>
  );
}
