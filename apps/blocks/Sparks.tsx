import { For } from "solid-js";
import { View, type NodeMirror } from "@pocketjs/framework/solid/components";
import { animate, jump } from "@pocketjs/framework/animation";
import { BLOCK, type Block } from "./game";

/** Pieces of a block, across and down. */
const ACROSS = 4, DOWN = 2, PIECES = ACROSS * DOWN;
const POOL = PIECES * 8;

/** `burst` starts the animations and the core plays them: no script runs while the pieces fly. */
export function createSparks() {
  const pieces: NodeMirror[] = [];
  let next = 0;
  const burst = (block: Block) => {
    for (let i = 0; i < PIECES; i++) {
      const piece = pieces[next++ % POOL]!;
      const x = block.x + ((i % ACROSS) * BLOCK.width) / ACROSS, y = block.y + (Math.floor(i / ACROSS) * BLOCK.height) / DOWN;
      const away = (i % ACROSS) - (ACROSS - 1) / 2, dur = 420 + ((next * 53) % 5) * 60;
      jump(piece, "bgColor", block.color);
      jump(piece, "translateX", x);
      jump(piece, "translateY", y);
      jump(piece, "scale", 1);
      jump(piece, "rotate", 0);
      animate(piece, "translateX", x + away * (26 + ((next * 37) % 20)), { dur, easing: "out" });
      animate(piece, "translateY", y + 50 + ((next * 29) % 60), { dur, easing: "in" });
      animate(piece, "rotate", away * 120, { dur, easing: "linear" });
      animate(piece, "scale", 0, { dur, easing: "in" });
    }
  };
  const Sparks = () => (
    <For each={Array.from({ length: POOL })}>
      {() => <View ref={(node) => pieces.push(node)} class="absolute left-0 top-0 w-[12] h-[12] rounded-[3] scale-0" />}
    </For>
  );
  return { burst, Sparks };
}
