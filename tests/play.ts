// Runs a program on a board in a worker, with virtual time, and tells what its screen showed.
import { board } from "../src/boards.ts";
import type { BoardId, Program } from "../src/contract.ts";
import { Device } from "../src/runtime/device.ts";
import { spawnDevice, wasm } from "../tools/assets.ts";
const runtime = await wasm();
export interface Play { frames: number; /** frame -> what a finger or key does */ input?: Record<number, (d: Device) => void> }
export async function play(id: BoardId, program: Program, { frames, input = {} }: Play): Promise<{ pictures: string[]; last: Uint8Array; error?: string }> {
  const pictures: string[] = []; let last = new Uint8Array(), error: string | undefined;
  const device = new Device({ spawn: spawnDevice, wasm: runtime, program, board: board(id) }, { picture(px) { last = px.slice(); pictures.push(`${device.frame} ${Bun.hash(px)}`); }, failed: (phase, message) => { error = `${phase}: ${message}`; } });
  const idle = async () => { while ((device as unknown as { asked: number }).asked && device.state !== "stopped") await Bun.sleep(0); };
  await idle(); for (let i = 0; i < frames && device.state !== "stopped"; i++) { input[i]?.(device); device.tick((i + 1) * 1000 / board(id).hz); await idle(); }
  device.stop(); return { pictures, last, error };
}
