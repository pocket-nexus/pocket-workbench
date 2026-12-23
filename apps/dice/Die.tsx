import { For, Show } from "solid-js";
import { View } from "@pocketjs/framework/solid/components";
import { facing, pose, SIDES, type Pose } from "./throw";

/** Three rows of three: "o" is a pip. */
const PIPS = ["", "....o....", "o.......o", "o...o...o", "o.o...o.o", "o.o.o.o.o", "o.oo.oo.o"];
const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export interface Skin { body: [number, number, number]; pip: string }

const hex = (n: number) => Math.round(n).toString(16).padStart(2, "0");
const lit = (skin: Skin, light: number) => `#${skin.body.map((c) => hex(c * light)).join("")}`;

/** `ground` colours every cell for the 3D painter: it sorts by depth, and a pip must not end up behind its own face. */
function Face(p: { value: number; size: number; skin: Skin; ground?: string }) {
  const cell = () => p.size / 3, pip = () => Math.round(p.size / 10) * 2;
  const Bar = (b: { w: number; h: number }) => (
    <View class="absolute" style={{
      insetL: (cell() - b.w) / 2, insetT: (cell() - b.h) / 2, width: b.w, height: b.h, radius: pip() / 2, translateZ: 1, bgColor: p.skin.pip,
    }} />
  );
  return (
    <For each={CELLS}>
      {(i) => (
        <View class="absolute" style={{
          insetL: (i % 3) * cell(), insetT: Math.floor(i / 3) * cell(), width: cell(), height: cell(), bgColor: p.ground ?? "#00000000",
        }}>
          <Show when={PIPS[p.value]![i] === "o"}>
            {/* 3D draws plain rectangles only, so there two crossed bars make a round pip. */}
            <Show when={p.ground} fallback={<Bar w={pip()} h={pip()} />}>
              <Bar w={pip()} h={pip() * 0.6} />
              <Bar w={pip() * 0.6} h={pip()} />
            </Show>
          </Show>
        </View>
      )}
    </For>
  );
}

function Cube(p: { pose: Pose; from: number; to: number; size: number; skin: Skin }) {
  const half = () => p.size / 2;
  const value = (side: number) => (side === 0 ? p.from : side === 1 ? p.to : ((p.to + side) % 6) + 1);
  return (
    <View class="absolute left-0 top-0" style={{
      width: p.size, height: p.size, translateZ: p.pose.height - half(),
      rotateX: p.pose.turn[0], rotateY: p.pose.turn[1], rotate: p.pose.turn[2],
    }}>
      <For each={SIDES}>
        {({ turn, normal }, i) => {
          const light = () => facing(normal, p.pose.turn);
          return (
            <View class="absolute left-0 top-0" style={{
              width: p.size, height: p.size, opacity: light() > 0 ? 1 : 0, rotateX: turn[0], rotateY: turn[1],
              translateX: normal[0] * half(), translateY: normal[1] * half(), translateZ: normal[2] * half(),
            }}>
              <Face value={value(i())} size={p.size} skin={p.skin} ground={lit(p.skin, 0.65 + 0.35 * light())} />
            </View>
          );
        }}
      </For>
    </View>
  );
}

/** `from` is on top at frame 0 of the throw, `to` at its end. */
export function Die(p: { from: number; to: number; frame: number; side: number; x: number; y: number; size: number; skin: Skin }) {
  const now = () => pose(p.frame, p.side);
  const height = () => now()?.height ?? 0;
  return (
    <View class="absolute" style={{
      insetL: p.x - p.size / 2, insetT: p.y - p.size / 2, width: p.size, height: p.size, translateX: ((now()?.x ?? 0) * p.size) / 84,
    }}>
      <View class="absolute left-0 top-0 rounded-[14] bg-[#00000040]" style={{ width: p.size, height: p.size, translateY: 6 + height() * 0.4 }} />
      <Show when={now()} fallback={
        <View class="absolute left-0 top-0 rounded-[14]" style={{ width: p.size, height: p.size, bgColor: lit(p.skin, 1) }}>
          <Face value={p.to} size={p.size} skin={p.skin} />
        </View>
      }>
        {(pose) => (
          <View class="absolute left-0 top-0 perspective-[300]" style={{ width: p.size, height: p.size }}>
            <Cube pose={pose()} from={p.from} to={p.to} size={p.size} skin={p.skin} />
          </View>
        )}
      </Show>
    </View>
  );
}
