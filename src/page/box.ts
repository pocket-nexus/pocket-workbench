export interface Box { x: number; y: number; w: number; h: number }
/** The largest box of the shape `w` : `h` in the middle of a page, on whole device pixels. */
export function contained(w: number, h: number, page: { w: number; h: number }, scale = 1): Box {
  const W = Math.round(page.w * scale), H = Math.round(page.h * scale), k = Math.min(W / w, H / h), a = Math.min(W, Math.round(w * k)), b = Math.min(H, Math.round(h * k));
  return { x: Math.floor((W - a) / 2) / scale, y: Math.floor((H - b) / 2) / scale, w: a / scale, h: b / scale };
}
