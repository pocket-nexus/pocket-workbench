// How a die moves through the air. Everything here is a pure function of the frame, so it can be tested without a screen.

/** A throw is three hops. `turn` is in degrees around x, y and z, and all three together put the back of the die in front. */
const HOPS = [
  { frames: 15, height: 74, move: 14, turn: [360, 0, 90] },
  { frames: 9, height: 34, move: -14, turn: [0, 180, 0] },
  { frames: 5, height: 8, move: 0, turn: [0, 0, 0] },
];
export const THROW_FRAMES = HOPS.reduce((sum, hop) => sum + hop.frames, 0);

export interface Pose { x: number; height: number; turn: [number, number, number] }

/** `side` is 1 or -1: the direction it rolls in. Undefined when the die lies still. */
export function pose(frame: number, side: number): Pose | undefined {
  const p: Pose = { x: 0, height: 0, turn: [0, 0, 0] };
  if (frame < 0) return p;
  for (const hop of HOPS) {
    const t = Math.min(1, frame / hop.frames);
    p.x += side * hop.move * t;
    hop.turn.forEach((degrees, axis) => (p.turn[axis]! += side * degrees * t));
    if (t < 1) return { ...p, height: hop.height * 4 * t * (1 - t) };
    frame -= hop.frames;
  }
  return undefined;
}

/** The frame of the first hop at which a die is this high: a throw in mid-air goes on from there. */
export const frameAt = (height: number) => (HOPS[0]!.frames / 2) * (1 - Math.sqrt(1 - height / HOPS[0]!.height));

/** The six faces of a cube: how each is turned away from the front, and where it points. */
export const SIDES: { turn: [number, number]; normal: [number, number, number] }[] = [
  { turn: [0, 0], normal: [0, 0, 1] },
  { turn: [0, 180], normal: [0, 0, -1] },
  { turn: [0, 90], normal: [1, 0, 0] },
  { turn: [0, -90], normal: [-1, 0, 0] },
  { turn: [90, 0], normal: [0, -1, 0] },
  { turn: [-90, 0], normal: [0, 1, 0] },
];

/** How much a side faces the viewer: 1 straight on, 0 edge on, below 0 on the far side. */
export function facing([nx, ny, nz]: [number, number, number], turn: Pose["turn"]): number {
  const [x, y] = turn.map((degrees) => (degrees * Math.PI) / 180) as Pose["turn"];
  return -ny * Math.sin(x) + (nz * Math.cos(y) - nx * Math.sin(y)) * Math.cos(x);
}

/** Random numbers that repeat for the same seed, so a DevTools replay throws the same dice. */
export function createRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 2 ** 32;
  };
}
