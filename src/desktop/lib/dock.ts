// Where a dock's icons are and how large, for a pointer above it.
export interface DockItem { x: number; size: number }
export interface DockShape { items: DockItem[]; /** the plate */ left: number; width: number; height: number; /** the line between applications and the rest */ rule: number }

const REST = 40, FULL = 66, REACH = 92, GAP = 6, PAD = 8, RULE = 14, PLATE = 54;
/** 1 under the pointer, falling to 0 at REACH. */
const near = (distance: number) => (distance >= REACH ? 0 : Math.cos((distance / REACH) * (Math.PI / 2)) ** 2);

/** `grown` 0..1 is how far the magnification has come in. Distances are measured on the dock at rest, so icons do not run from the pointer. */
export function dockLayout(o: { count: number; split: number; pointer: number; grown: number; screen: number }): DockShape {
  const rest = o.count * REST + (o.count - 1) * GAP + RULE, start = (o.screen - rest) / 2;
  const sizes = Array.from({ length: o.count }, (_, i) => REST + (FULL - REST) * o.grown * (o.pointer < 0 ? 0 : near(Math.abs(o.pointer - (start + i * (REST + GAP) + (i >= o.split ? RULE : 0) + REST / 2)))));
  const total = sizes.reduce((a, b) => a + b, 0) + (o.count - 1) * GAP + RULE, items: DockItem[] = [];
  // Growth pushes to both sides of the pointer in proportion to where it is over the dock.
  const share = Math.min(1, Math.max(0, (o.pointer - start) / rest)), left = start - (total - rest) * (o.grown ? share : 0.5);
  let x = left, rule = 0;
  sizes.forEach((size, i) => { if (i === o.split) { rule = x - GAP / 2 + RULE / 2; x += RULE; } items.push({ x, size }); x += size + GAP; });
  return { items, left: left - PAD, width: total + 2 * PAD, height: Math.max(PLATE, Math.max(...sizes) + 14), rule };
}
