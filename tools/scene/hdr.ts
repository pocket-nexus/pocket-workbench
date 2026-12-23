// Radiance .hdr files, read and written. Pixels are rgb floats, top row first.
export interface Hdr { width: number; height: number; rgb: Float32Array }
export function readHdr(bytes: Uint8Array): Hdr {
  let p = 0; const line = () => { let s = ""; while (bytes[p] !== 10) s += String.fromCharCode(bytes[p++]!); p++; return s; };
  while (line() !== ""); const [, h, , w] = line().split(" "); const width = Number(w), height = Number(h), rgb = new Float32Array(width * height * 3), row = new Uint8Array(width * 4);
  for (let y = 0; y < height; y++) {
    p += 4; for (let c = 0; c < 4; c++) for (let x = 0; x < width;) { let n = bytes[p++]!; if (n > 128) { n -= 128; const v = bytes[p++]!; while (n--) row[c * width + x++] = v; } else while (n--) row[c * width + x++] = bytes[p++]!; }
    for (let x = 0; x < width; x++) { const e = row[width * 3 + x]!, k = e ? 2 ** (e - 136) : 0; for (let c = 0; c < 3; c++) rgb[(y * width + x) * 3 + c] = (row[c * width + x]! + 0.5) * k; }
  }
  return { width, height, rgb };
}
export function writeHdr({ width, height, rgb }: Hdr): Uint8Array {
  const out: number[] = [...new TextEncoder().encode(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`)];
  for (let y = 0; y < height; y++) {
    const row = new Uint8Array(width * 4); out.push(2, 2, width >> 8, width & 255);
    for (let x = 0; x < width; x++) { const i = (y * width + x) * 3, m = Math.max(rgb[i]!, rgb[i + 1]!, rgb[i + 2]!); if (m < 1e-32) continue; const e = Math.ceil(Math.log2(m) + 1e-9), k = 256 / 2 ** e; for (let c = 0; c < 3; c++) row[c * width + x] = Math.min(255, Math.floor(rgb[i + c]! * k)); row[width * 3 + x] = e + 128; }
    for (let c = 0; c < 4; c++) for (let x = 0; x < width;) {
      const at = (k: number) => row[c * width + k]; let n = 1; while (x + n < width && n < 127 && at(x + n) === at(x)) n++;
      if (n > 3) { out.push(128 + n, at(x)!); x += n; continue; }
      let k = x; while (k < width && k - x < 128 && !(k + 3 < width && at(k) === at(k + 1) && at(k) === at(k + 2) && at(k) === at(k + 3))) k++;
      out.push(k - x); while (x < k) out.push(at(x++)!);
    }
  }
  return new Uint8Array(out);
}
/** Averages down to `width`, turned about the vertical axis by `turn` degrees and scaled by `gain`. */
export function reduceHdr(h: Hdr, width: number, turn: number, gain: number): Hdr {
  const n = h.width / width, height = h.height / n, rgb = new Float32Array(width * height * 3), shift = Math.round((turn / 360) * h.width);
  for (let y = 0; y < h.height; y++) for (let x = 0; x < h.width; x++) { const i = (y * h.width + ((x + shift + h.width * 2) % h.width)) * 3, o = (Math.floor(y / n) * width + Math.floor(x / n)) * 3; for (let c = 0; c < 3; c++) rgb[o + c]! += (h.rgb[i + c]! * gain) / (n * n); }
  return { width, height, rgb };
}
