import { For, createSignal } from "solid-js";
import { createGesture } from "@pocketjs/framework/gesture";
import { Image, View } from "@pocketjs/framework/solid/components";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";
import { wrap, type Player } from "./player";
import { TRACKS } from "./tracks";

/** Finger travel from one cover to the next. */
const STEP = 180;
/** Degrees the record turns in a second. */
const SPIN = 80;
const EASE = 0.15;

const ease = (from: number, to: number, speed: number) => (Math.abs(to - from) < 0.002 ? to : from + (to - from) * speed);
const clamp = (v: number, limit: number) => Math.min(limit, Math.max(-limit, v));

export function Shelf(props: { player: Player }) {
  const { place, playing, seconds, go, toggle } = props.player;
  const [at, setAt] = createSignal(0); // the shelf's position, in covers
  const [out, setOut] = createSignal(0); // the record: 0 in its sleeve, 1 beside it
  let grabbed: number | undefined;

  // First the record goes into its sleeve, then the shelf moves, then the next record comes out.
  onFrame(() => {
    const away = grabbed !== undefined || Math.abs(at() - place()) > 0.1;
    setOut((v) => ease(v, playing() && !away ? 1 : 0, away ? 0.35 : EASE));
    if (grabbed === undefined && out() < 0.3) setAt((v) => ease(v, place(), EASE));
  });

  createGesture({
    axis: "x",
    region: { rect: () => ({ x: 0, y: 48, w: 480, h: 224 }) },
    onPanStart: () => (grabbed = at()),
    onPanMove: (c) => setAt(grabbed! - c.dx / STEP),
    onPanEnd(c) {
      go(Math.round(at() - clamp(c.vx / STEP / 8, 1)));
      grabbed = undefined;
    },
    onCancel: () => (grabbed = undefined),
    onTap: (c) => (c.x < 72 ? go(place() - 1) : c.x > 408 ? go(place() + 1) : toggle()),
  });

  /** How far cover `i` is from the front: 0 is in front, -1 the one on its left. The shelf is a circle. */
  const distance = (i: number) => {
    const half = TRACKS.length / 2;
    return wrap(i - at() + half) - half;
  };
  /** The cover in front makes room for its record. */
  const left = (far: number) => clamp(far, 1) * 270 - out() * 44 * (1 - Math.abs(clamp(far, 1)));
  const pose = (far: number) => ({
    translateX: left(far),
    translateZ: Math.abs(clamp(far, 1)) * -150,
    rotateY: clamp(far, 1) * -52,
    opacity: Math.max(0, Math.min(1, 2 - Math.abs(far))),
  });
  const front = () => wrap(Math.round(at()));
  return (
    <>
      <View class="absolute left-[142] top-[62] w-[196] h-[196]" style={{ translateX: left(distance(front())) + out() * 104, opacity: out() > 0.02 ? 1 : 0 }}>
        <Image src={TRACKS[front()]!.cover} class="absolute left-[64] top-[64] w-[68] h-[68]" style={{ rotate: seconds() * SPIN }} />
        <Image src="record.png" class="absolute left-0 top-0 w-[196] h-[196]" />
      </View>
      <View class="absolute left-0 top-[48] w-[480] h-[224] perspective-[700]">
        <For each={TRACKS}>{(t, i) => (
          <View class="absolute left-[136] top-[8] w-[208] h-[208]" style={pose(distance(i()))}>
            <Image src={t.cover} class="w-[208] h-[208]" />
          </View>
        )}</For>
      </View>
    </>
  );
}
