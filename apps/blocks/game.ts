// The whole game without a screen: `touch` when there is a finger, then `step` once a frame.
import { PALETTES, ROUNDS } from "./rounds";

export const SIZE = 480;
export const PADDLE = { width: 104, height: 16, y: 418 };
export const BLOCK = { width: 52, height: 26, gap: 6, top: 58 };
export const RADIUS = 9;
export const LIVES = 3;
const TRAIL = 7, STEP = 3;
const START_SPEED = 5, TOP_SPEED = 8;
/** The widest angle off the paddle, in radians, and the number of last blocks the paddle helps to hit. */
const WIDEST = 1.05, HELP_BELOW = 5;
/** Frames: a new ball rests on the paddle, a finished game stays on the screen before it plays by itself again. */
const REST = 45, RESULT = 600;

export interface Block { x: number; y: number; color: string; hits: number; ball: boolean; /** milliseconds before it pops in */ delay: number }
export interface Point { x: number; y: number }
export interface Ball extends Point { vx: number; vy: number; rest: number; trail: Point[] }

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** Random numbers that repeat, so a DevTools replay plays the same game. */
function createRandom(seed: number) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

export class Game {
  /** "demo" plays by itself until somebody touches the screen. */
  mode: "demo" | "play" | "over" = "demo";
  blocks: Block[] = [];
  balls: Ball[] = [];
  paddle = SIZE / 2;
  target = SIZE / 2;
  score = 0;
  best = 0;
  lives = LIVES;
  round = 0;
  /** blocks hit since the ball last left the paddle */
  combo = 0;
  /** what the last step broke, for the sparks */
  broken: Block[] = [];
  /** the last step sent a ball back from the paddle */
  bounced = false;
  private frame = 0;
  private speed = START_SPEED;
  private readonly random = createRandom(7);

  constructor() { this.enter(0); }

  /** A finger is on the screen at `x`. When it lands it takes over the running demo or asks for a new game. */
  touch(x: number, lands: boolean) {
    if (lands && (this.mode === "demo" || (this.mode === "over" && this.frame > 30))) this.start();
    this.target = x;
  }

  private start() {
    if (this.mode === "over") this.enter(0);
    this.mode = "play"; this.score = 0; this.lives = LIVES; this.combo = 0; this.frame = 0;
    this.serve();
  }

  step() {
    this.frame++;
    this.broken = [];
    this.bounced = false;
    if (this.mode === "over") {
      if (this.frame > RESULT) { this.mode = "demo"; this.score = 0; this.lives = LIVES; this.enter(0); }
      return;
    }
    if (this.mode === "demo") this.playAlone();
    const reach = PADDLE.width / 2, gap = clamp(this.target, reach, SIZE - reach) - this.paddle;
    this.paddle += this.mode === "demo" ? clamp(gap, -8, 8) : gap * 0.5;
    this.balls = this.balls.map((ball) => ({ ...ball }));
    for (const ball of this.balls) this.move(ball);
    this.balls = this.balls.filter((ball) => ball.y < SIZE + 40);
    if (this.balls.length === 0) this.lose();
    if (this.blocks.length === 0) this.enter(this.round + 1);
  }

  private enter(round: number) {
    this.round = round;
    this.speed = Math.min(START_SPEED + round * 0.4, TOP_SPEED);
    const rows = ROUNDS[round % ROUNDS.length]!, colors = PALETTES[round % PALETTES.length]!;
    const left = (SIZE - 8 * BLOCK.width - 7 * BLOCK.gap) / 2;
    this.blocks = rows.flatMap((row, y) => [...row].flatMap((letter, x) => letter === "." ? [] : [{
      x: left + x * (BLOCK.width + BLOCK.gap),
      y: BLOCK.top + y * (BLOCK.height + BLOCK.gap),
      color: colors[y]!,
      hits: letter === "X" ? 2 : 1,
      ball: letter === "o",
      delay: 40 + 30 * (x + y),
    }]));
    this.serve();
  }

  private serve() {
    this.balls = [{ x: this.paddle, y: PADDLE.y - RADIUS, vx: 0, vy: -1, rest: REST, trail: [] }];
  }

  private lose() {
    this.lives--; this.combo = 0;
    if (this.mode === "demo") this.lives = LIVES;
    if (this.lives > 0) this.serve();
    else { this.mode = "over"; this.frame = 0; this.best = Math.max(this.best, this.score); }
  }

  /** Waits under the lowest falling ball, off centre so that it flies to a block. */
  private playAlone() {
    const ball = this.balls.reduce((a, b) => (b.vy > 0 && (a.vy <= 0 || b.y > a.y) ? b : a));
    this.target = ball.x - (this.angleToBlock(ball) / WIDEST) * (PADDLE.width / 2);
  }

  private angleToBlock(ball: Ball) {
    const block = this.blocks[Math.floor(this.frame / 90) % this.blocks.length];
    return !block ? 0 : clamp(Math.atan2(block.x + BLOCK.width / 2 - ball.x, PADDLE.y - block.y), -WIDEST, WIDEST);
  }

  private send(ball: Ball, angle: number) {
    ball.vx = this.speed * Math.sin(angle);
    ball.vy = -this.speed * Math.cos(angle);
  }

  private move(ball: Ball) {
    if (ball.rest > 0) {
      ball.x = this.paddle;
      if (--ball.rest === 0) this.send(ball, this.random() - 0.5);
      return;
    }
    ball.trail = [{ x: ball.x, y: ball.y }, ...ball.trail].slice(0, TRAIL);
    const steps = Math.ceil(this.speed / STEP);
    for (let i = 0; i < steps; i++) {
      ball.x += ball.vx / steps;
      ball.y += ball.vy / steps;
      if (ball.x < RADIUS) ball.vx = Math.abs(ball.vx);
      if (ball.x > SIZE - RADIUS) ball.vx = -Math.abs(ball.vx);
      if (ball.y < RADIUS) ball.vy = Math.abs(ball.vy);
      this.meetPaddle(ball);
      this.meetBlock(ball);
    }
  }

  private meetPaddle(ball: Ball) {
    const offset = (ball.x - this.paddle) / (PADDLE.width / 2 + RADIUS), depth = ball.y + RADIUS - PADDLE.y;
    if (ball.vy < 0 || depth < 0 || depth > PADDLE.height + RADIUS || Math.abs(offset) > 1) return;
    this.speed = Math.min(this.speed + 0.05, TOP_SPEED);
    this.combo = 0;
    // The edge of the paddle sends the ball off to the side.
    const angle = offset * WIDEST;
    this.send(ball, this.blocks.length < HELP_BELOW ? (angle + this.angleToBlock(ball)) / 2 : angle);
    this.bounced = true;
  }

  private meetBlock(ball: Ball) {
    for (const block of this.blocks) {
      const dx = ball.x - clamp(ball.x, block.x, block.x + BLOCK.width);
      const dy = ball.y - clamp(ball.y, block.y, block.y + BLOCK.height);
      if (dx * dx + dy * dy >= RADIUS * RADIUS) continue;
      if (Math.abs(dx) > Math.abs(dy)) ball.vx = Math.abs(ball.vx) * Math.sign(dx);
      else ball.vy = Math.abs(ball.vy) * Math.sign(dy || -ball.vy);
      this.hit(block);
      return;
    }
  }

  private hit(block: Block) {
    this.combo++;
    this.score += 10 * Math.min(this.combo, 10);
    this.broken.push(block);
    this.blocks = this.blocks.flatMap((b) => (b !== block ? [b] : b.hits > 1 ? [{ ...b, hits: b.hits - 1, delay: 0 }] : []));
    if (!block.ball) return;
    const ball: Ball = { x: block.x + BLOCK.width / 2, y: block.y + BLOCK.height / 2, vx: 0, vy: 0, rest: 0, trail: [] };
    this.send(ball, Math.PI + this.random() - 0.5);
    this.balls = [...this.balls, ball];
  }
}
