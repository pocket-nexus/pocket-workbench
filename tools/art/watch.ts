// Draws the pictures of apps/stopwatch: bun tools/art/watch.ts
import sharp from "sharp";
const OUT = new URL("../../apps/stopwatch/", import.meta.url).pathname, C = 256;
// Black plates with ring-shaped openings; the arcs are drawn under them, so every edge is antialiased.
const ring = (a: number, b: number) => `M${C - b} ${C}a${b} ${b} 0 1 0 ${2 * b} 0a${b} ${b} 0 1 0 ${-2 * b} 0zM${C - a} ${C}a${a} ${a} 0 1 0 ${2 * a} 0a${a} ${a} 0 1 0 ${-2 * a} 0z`;
const plate = (rings: [number, number][], extra = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><path fill-rule="evenodd" d="M0 0h512v512h-512z${rings.map(([a, b]) => ring(a, b)).join("")}" fill="#000"/>${extra}</svg>`;
let ticks = "";
for (let i = 0; i < 60; i++) { const big = i % 5 === 0; ticks += `<rect x="${C - (big ? 1.5 : 1)}" y="${C - 199}" width="${big ? 3 : 2}" height="${big ? 13 : 7}" rx="1" fill="${big ? "#ffffff" : "#77777f"}" transform="rotate(${i * 6} ${C} ${C})"/>`; }
const save = (name: string, svg: string) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(OUT + name);
await save("dial.png", plate([[208, 222]], ticks));
await save("rings.png", plate([[208, 222], [189, 203], [170, 184]]));
