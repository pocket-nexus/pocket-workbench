// Outlines that more than one set draws, each in its own material. Big ones live in a square of 48, tools and states in one of 16.
import { arc, oval, type Point, polar, poly, rect, soft } from "./kit.ts";

export const QUESTION = "M16.6 18.2C16.6 9.4 31.6 9.4 31.6 18C31.6 23.4 24.2 23.4 24.2 29.4", QUESTION_DOT = oval(24.2, 36.4, 2.9);
export const LAND = "M10.5 15.5C13.5 10.5 19 7 25.5 6.3L29 8.5L26 10.6L28.5 12.6L25 15L25.6 17.6L21.6 18.4L20.6 21.6L17.8 20.8L16.8 23L20.2 25.6L18 26.4L13.4 22.6ZM20.4 27L26 27.4L31.4 31.6L29.4 35.4L26.6 37.6L24.4 42.2L22.2 41.4L21.4 35.6L18.6 31.2ZM34.8 12.4L38.6 12.6C41 15.4 42.6 18.8 43 22.4L42.8 27L40.6 30.8L38.6 33.6L36.4 29.4L36.6 25.6L32.6 24.2L31.8 20.4L34.4 17.6L33.4 15Z";
export const PALETTE = "M24 7.5C11.5 7.5 3 15.5 3 25.5C3 35.5 11 42.5 20.5 42.5C25.8 42.5 27.6 39.4 26.4 36.2C25 32.4 27.6 30 31.6 30.6C39 31.6 45 28.6 45 21.4C45 13 35.5 7.5 24 7.5Z";
export const BLOBS: readonly (readonly [string, number, number, number])[] = [["#e83a34", 11.4, 23, 3.7], ["#ffcf2e", 17.4, 15.4, 3.7], ["#46b53a", 27, 13.2, 3.7], ["#3484e4", 36, 18.6, 3.7]];
export const THUMB = oval(15.6, 33.6, 3.6, 3.1);
export const LEAF = { sheet: (w: number, h: number, cut: number) => poly([[-w / 2, -h / 2], [w / 2 - cut, -h / 2], [w / 2, -h / 2 + cut], [w / 2, h / 2], [-w / 2, h / 2]]), fold: (w: number, h: number, cut: number) => poly([[w / 2 - cut, -h / 2], [w / 2, -h / 2 + cut], [w / 2 - cut, -h / 2 + cut]]) };
/** Lines of program text: colour, start, length. */
export const CODE: readonly (readonly [string, number, number])[][] = [[["#b0389c", 0, 5], ["#2a66c8", 6.4, 8]], [["#2a66c8", 3, 6], ["#d2691e", 10.4, 7]], [["#2e9a4a", 3, 11]], [["#2a66c8", 3, 4], ["#b0389c", 8.4, 5]], [["#5c6a80", 0, 4]]];

// ---- tools, in a square of 16
export const PLAY = soft([[3.25, 1.6], [13.9, 7.8], [3.25, 14]], 1.2);
// Edges lie a quarter off the grid, so that an outline of half a pixel ends on it.
export const PAUSE = [rect(2.25, 2.25, 4.5, 11.5, 0.9), rect(8.25, 2.25, 4.5, 11.5, 0.9)];
export const STEP = [soft([[1.75, 1.9], [9.4, 8], [1.75, 14.1]], 1), rect(10.25, 2.25, 3.5, 11.5, 0.8)];
export const STOP = rect(2.25, 2.25, 11.5, 11.5, 1.4);
export const REWIND = [soft([[7.75, 2.4], [0.9, 7.9], [7.75, 13.4]], 0.9), soft([[14.25, 2.4], [7.4, 7.9], [14.25, 13.4]], 0.9)];
/** A band along a circle that ends in an arrow head. Angles run clockwise from the top. */
export function around(cx: number, cy: number, r: number, width: number, from: number, to: number, head: number, length: number): string {
  const o = r + width / 2, i = r - width / 2, cw = to > from, sweep = cw ? 1 : 0, big = Math.abs(to - from) > 180 ? 1 : 0, p = (q: Point) => q.map((v) => v.toFixed(3)).join(" ");
  const [tx, ty] = polar(0, 0, 1, to + (cw ? 90 : -90)), c = polar(cx, cy, r, to), tip: Point = [c[0] + tx * length, c[1] + ty * length];
  return `M${p(polar(cx, cy, o, from))}A${o} ${o} 0 ${big} ${sweep} ${p(polar(cx, cy, o, to))}L${p(polar(cx, cy, r + head, to))}L${p(tip)}L${p(polar(cx, cy, r - head, to))}L${p(polar(cx, cy, i, to))}A${i} ${i} 0 ${big} ${1 - sweep} ${p(polar(cx, cy, i, from))}Z`;
}
export const REBOOT = [around(8, 8, 4.9, 2.3, -78, 52, 2.7, 4), around(8, 8, 4.9, 2.3, 102, 232, 2.7, 4)];
export const REVERT = "M1.2 6.4L6.6 1.4V4.4H9.2C12.8 4.4 14.8 6.8 14.8 9.8C14.8 12.4 13 14.2 10.4 14.4V11.6C11.4 11.4 11.9 10.7 11.9 9.7C11.9 8.4 11 7.6 9.2 7.6H6.6V11.2Z";
export const POWER = { ring: arc(8, 8.4, 3.7, 38, 322), bar: "M8 3.4V7.8" };
export const FLOPPY = { body: "M2.1 1.25H11.8L13.75 3.2V12.9A.85.85 0 0 1 12.9 13.75H2.1A.85.85 0 0 1 1.25 12.9V2.1A.85.85 0 0 1 2.1 1.25Z", label: rect(3.5, 7.5, 8, 6), shutter: rect(4.5, 1.5, 6, 4), slot: rect(8, 2, 1.5, 2.5) };
export const ARROW = poly([[0, 0], [0, 8.6], [2, 6.8], [3.4, 9.8], [5, 9.1], [3.7, 6.2], [6.3, 6.1]]);
export const CAMERA = { body: "M1.7 4.25H4.2L5.2 2.25H9.8L10.8 4.25H13.3A.95.95 0 0 1 14.25 5.2V12.3A.95.95 0 0 1 13.3 13.25H1.7A.95.95 0 0 1 .75 12.3V5.2A.95.95 0 0 1 1.7 4.25Z", lens: [7.5, 8.7] as Point };
export const TRIANGLE = soft([[7.75, 0.6], [15, 13.75], [0.5, 13.75]], 1.8);
/** A USB-C plug that points up, its cable leaving below: tip, body, sleeve, cable, and the sign on it. The middle of the body is 0, 0. */
export const PLUG = { tip: "M-5.2 -10V-17C-5.2 -19.4 -4 -20.4 -2 -20.4H2C4 -20.4 5.2 -19.4 5.2 -17V-10Z", body: "M-8.2 -8C-8.2 -9.8 -7.4 -10.6 -5.6 -10.6H5.6C7.4 -10.6 8.2 -9.8 8.2 -8V6C8.2 9 6.4 10.6 3.6 10.6H-3.6C-6.4 10.6 -8.2 9 -8.2 6Z", sleeve: "M-3.2 10.4H3.2L2.6 16.4H-2.6Z", cable: "M0 16C0 23 3 26.4 9 26.4C16 26.4 17 20 21 16", sign: "M0 6.6V-5.4M0 3.8L-3.8 .8V-1.6M0 1.6L3.8 -1.2V-3.6", ends: [[0, 6.9, 1.7], [-3.8, -2.2, 1.35]] as const, square: [2.7, -5.6, 2.2] as const, arrow: "M-1.9 -4.8L0 -8L1.9 -4.8Z" };
