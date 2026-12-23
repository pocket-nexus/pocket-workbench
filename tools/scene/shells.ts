// M5Stack's published shells (m5stack/M5_Hardware, MIT), packed into shells.json: metres, X right, Y up, Z out of the screen, origin at the centre of the front opening.
import { BufferAttribute, BufferGeometry } from "three";
import data from "../../assets/src/shells.json" with { type: "json" };
const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const L = new Uint8Array(128); for (let i = 0; i < 64; i++) L[A.charCodeAt(i)] = i;
function b64(s: string): Uint8Array {
  let n = (s.length / 4) * 3; if (s.endsWith("==")) n -= 2; else if (s.endsWith("=")) n -= 1;
  const o = new Uint8Array(n); let j = 0;
  for (let i = 0; i < s.length; i += 4) {
    const v = (L[s.charCodeAt(i)] << 18) | (L[s.charCodeAt(i + 1)] << 12) | (L[s.charCodeAt(i + 2)] << 6) | L[s.charCodeAt(i + 3)];
    o[j++] = v >> 16; if (j < n) o[j++] = (v >> 8) & 255; if (j < n) o[j++] = v & 255;
  }
  return o;
}
type Part = { scale: number; p: string; n: string; i: string };
export function shell(device: string): Record<string, BufferGeometry> {
  const out: Record<string, BufferGeometry> = {};
  for (const [name, q] of Object.entries((data as unknown as Record<string, Record<string, Part>>)[device])) {
    const p = new Int16Array(b64(q.p).buffer), n = new Int8Array(b64(q.n).buffer), idx = new Uint32Array(b64(q.i).buffer);
    const P = new Float32Array(p.length), N = new Float32Array(n.length);
    for (let i = 0; i < p.length; i++) { P[i] = p[i] * q.scale * 0.001; N[i] = n[i] / 127; }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(P, 3)); g.setAttribute("normal", new BufferAttribute(N, 3)); g.setIndex(new BufferAttribute(idx, 1));
    out[name] = g;
  }
  return out;
}
