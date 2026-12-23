import { createSignal, For, Index, onMount, Show } from "solid-js";
import { Text, View, type NodeMirror } from "@pocketjs/framework/solid/components";
import { animate, jump } from "@pocketjs/framework/animation";
import { BTN, touches } from "@pocketjs/framework/input";
import { onButtonPress, onFrame } from "@pocketjs/framework/solid/lifecycle";
import { Game, LIVES, PADDLE, RADIUS, type Ball, type Block } from "./game";
import { createSparks } from "./Sparks";

const GROUND = "w-full h-full overflow-hidden bg-gradient-to-b from-[#1b1f4d] to-[#0a0c22]";
/** The ball, its trail and the paddle. */
const PLAYER = "#ffffff";

function BlockView(p: { block: Block }) {
  let node: NodeMirror | undefined;
  onMount(() => {
    if (!node) return;
    jump(node, "scale", p.block.delay ? 0 : 0.7);
    animate(node, "scale", 1, { dur: 320, easing: "out-back", delay: p.block.delay });
  });
  return (
    <View ref={node} class="absolute w-[52] h-[26] rounded-[7]" style={{
      insetL: p.block.x, insetT: p.block.y, bgColor: p.block.color, borderColor: "#ffffff", borderWidth: p.block.hits > 1 ? 3 : 0,
    }}>
      <Show when={p.block.ball}><View class="absolute left-[18] top-[5] w-[16] h-[16] rounded-full bg-white" /></Show>
    </View>
  );
}

function BallView(p: { ball: Ball }) {
  return (
    <>
      <Index each={p.ball.trail}>
        {(point, i) => {
          const size = RADIUS * 2 - 2 - i * 2;
          return (
            <View class="absolute left-0 top-0" style={{
              width: size, height: size, radius: size / 2, bgColor: PLAYER, opacity: 0.3 - i * 0.04,
              translateX: point().x - size / 2, translateY: point().y - size / 2,
            }} />
          );
        }}
      </Index>
      <View class="absolute left-0 top-0 w-[18] h-[18] rounded-full" style={{
        bgColor: PLAYER, translateX: p.ball.x - RADIUS, translateY: p.ball.y - RADIUS,
      }} />
    </>
  );
}

export default function App() {
  const state = new Game(), { burst, Sparks } = createSparks();
  // The game is a plain object that changes in place: reading `game()` asks to be told after every step.
  const [game, setGame] = createSignal(state, { equals: false });
  const [paused, setPaused] = createSignal(false);
  let paddle: NodeMirror | undefined, touched = false;
  onButtonPress(BTN.CROSS, () => (state.mode === "play" ? setPaused(!paused()) : state.touch(state.paddle, true)));
  onFrame(() => {
    const finger = touches()[0];
    if (finger) { setPaused(false); state.touch(finger.x, !touched); }
    touched = finger !== undefined;
    if (paused()) return;
    state.step();
    state.broken.forEach(burst);
    if (state.bounced && paddle) {
      jump(paddle, "translateY", PADDLE.y + 7);
      animate(paddle, "translateY", PADDLE.y, { dur: 220, easing: "out-back" });
    }
    setGame(state);
  });
  const over = () => game().mode === "over";

  return (
    <View class={GROUND}>
      <Text class="absolute left-0 top-[246] w-[480] text-center text-[96px] font-display-bold text-[#ffffff1c]">
        {over() ? "" : `${game().score}`}
      </Text>
      <Text class="absolute left-0 top-[350] w-[480] text-center text-lg font-bold text-[#ffd166]">
        {game().combo > 2 ? `${game().combo} in a row` : ""}
      </Text>
      <View class="absolute left-[14] top-[20] flex-row gap-2">
        <For each={Array.from({ length: LIVES }, (_, i) => i)}>
          {(i) => <View class="w-[14] h-[14] rounded-full bg-white transition-opacity duration-300" style={{ opacity: i < game().lives ? 1 : 0.2 }} />}
        </For>
      </View>
      <Text class="absolute right-[14] top-[15] text-lg font-bold text-[#ffffff90]">{`Round ${game().round + 1}`}</Text>

      <For each={game().blocks}>{(block) => <BlockView block={block} />}</For>
      <Sparks />
      <Index each={game().balls}>{(ball) => <BallView ball={ball()} />}</Index>
      <View ref={paddle} class="absolute left-0 top-0 w-[104] h-[16] rounded-full translate-y-[418]" style={{ bgColor: PLAYER, translateX: game().paddle - PADDLE.width / 2 }} />

      <Show when={game().mode === "demo"}>
        <Text class="absolute left-0 top-[446] w-[480] text-center text-lg font-bold text-white animate-pulse">Touch to play</Text>
      </Show>
      <View class={over() ? "absolute left-0 top-0 w-full h-full bg-[#0a0c22d0] flex-col items-center justify-center gap-2 transition-opacity duration-300"
        : "absolute left-0 top-0 w-full h-full bg-[#0a0c22d0] flex-col items-center justify-center gap-2 opacity-0 transition-opacity duration-300"}>
        <Text class="text-lg font-bold text-[#ffffff90]">Your score</Text>
        <Text class="text-[96px] font-display-bold text-white">{`${game().score}`}</Text>
        <Text class="text-lg font-bold text-[#ffd166]">{game().score === game().best ? "Your best so far" : `Best ${game().best}`}</Text>
        <Text class="text-lg font-bold text-white animate-pulse">Tap to play again</Text>
      </View>
      <Show when={paused()}>
        <Text class="absolute left-0 top-[446] w-[480] text-center text-lg font-bold text-white">Paused</Text>
      </Show>
    </View>
  );
}
