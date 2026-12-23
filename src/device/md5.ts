// MD5, which the boards' loader uses to say what is in their flash. The browser's own crypto leaves it out.
import { hex } from "./firmware.ts";

const K = Uint32Array.from({ length: 64 }, (_, i) => Math.abs(Math.sin(i + 1)) * 2 ** 32), S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];

export function md5(data: Uint8Array): string {
  const tail = new Uint8Array(((data.length % 64) + 72 > 128 ? 192 : 128)), whole = data.length - (data.length % 64), end = (data.length % 64) + 9 > 64 ? 128 : 64;
  tail.set(data.subarray(whole)); tail[data.length % 64] = 0x80;
  const length = new DataView(tail.buffer); length.setUint32(end - 8, data.length << 3, true); length.setUint32(end - 4, Math.floor(data.length / 2 ** 29), true);
  const h = Uint32Array.of(0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476), w = new Uint32Array(16);
  const block = (view: DataView, at: number) => {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(at + i * 4, true);
    let a = h[0]!, b = h[1]!, c = h[2]!, d = h[3]!;
    for (let i = 0; i < 64; i++) {
      const round = i >> 4, f = round === 0 ? (b & c) | (~b & d) : round === 1 ? (d & b) | (~d & c) : round === 2 ? b ^ c ^ d : c ^ (b | ~d);
      const g = round === 0 ? i : round === 1 ? (5 * i + 1) & 15 : round === 2 ? (3 * i + 5) & 15 : (7 * i) & 15;
      const x = (a + f + K[i]! + w[g]!) | 0, s = S[round * 4 + (i & 3)]!; a = d; d = c; c = b; b = (b + ((x << s) | (x >>> (32 - s)))) | 0;
    }
    h[0]! += a; h[1]! += b; h[2]! += c; h[3]! += d;
  };
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength); for (let at = 0; at < whole; at += 64) block(view, at);
  for (let at = 0; at < end; at += 64) block(length, at);
  return hex(new Uint8Array(h.buffer));
}
