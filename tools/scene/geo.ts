// Small modelling kit: filleted outlines extruded with rounded edges, and swept tubes. All in metres.
import { BufferAttribute, BufferGeometry } from "three";

export type P2 = [number, number];
export type P3 = [number, number, number];

export function geometry(pos: number[], nor: number[], idx: number[], uv?: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  if (uv) g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  return g;
}

/** Counter-clockwise rounded rectangle. */
export function rrect(w: number, h: number, r: number, seg = 10, cx = 0, cy = 0): P2[] {
  const out: P2[] = [];
  r = Math.min(r, w / 2, h / 2);
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]] as const)
    for (let i = 0; i <= seg; i++) {
      const a = ((a0 + (90 * i) / seg) * Math.PI) / 180;
      out.push([cx + sx * (w / 2 - r) + r * Math.cos(a), cy + sy * (h / 2 - r) + r * Math.sin(a)]);
    }
  return out;
}

export function circle(r: number, seg = 96): P2[] {
  return Array.from({ length: seg }, (_, i) => [r * Math.cos((i / seg) * 2 * Math.PI), r * Math.sin((i / seg) * 2 * Math.PI)] as P2);
}

/** Every corner of a counter-clockwise polygon rounded with radius r. */
export function fillet(poly: P2[], r: number | number[], seg = 6): P2[] {
  const out: P2[] = [], n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i], a = poly[(i + n - 1) % n], b = poly[(i + 1) % n];
    let ax = a[0] - p[0], ay = a[1] - p[1], bx = b[0] - p[0], by = b[1] - p[1];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    ax /= la; ay /= la; bx /= lb; by /= lb;
    const half = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by))) / 2;
    const rr = Array.isArray(r) ? r[i] : r;
    const t = Math.min(rr / Math.tan(half), la * 0.45, lb * 0.45), R = t * Math.tan(half);
    const cl = R / Math.sin(half), mx = ax + bx, my = ay + by, ml = Math.hypot(mx, my) || 1;
    const cx = p[0] + (mx / ml) * cl, cy = p[1] + (my / ml) * cl;
    const a0 = Math.atan2(p[1] + ay * t - cy, p[0] + ax * t - cx);
    let d = Math.atan2(p[1] + by * t - cy, p[0] + bx * t - cx) - a0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    for (let k = 0; k <= seg; k++) out.push([cx + R * Math.cos(a0 + (d * k) / seg), cy + R * Math.sin(a0 + (d * k) / seg)]);
  }
  return out;
}

function earclip(p: P2[]): number[] {
  const v = p.map((_, i) => i), out: number[] = [];
  const cr = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 0;
  while (v.length > 3 && guard++ < 20000) {
    let done = false;
    for (let i = 0; i < v.length; i++) {
      const a = v[(i + v.length - 1) % v.length], b = v[i], c = v[(i + 1) % v.length];
      const area = cr(p[a], p[b], p[c]);
      if (area < -1e-16) continue;
      if (area > 1e-16 && v.some((q) => q !== a && q !== b && q !== c && cr(p[a], p[b], p[q]) > 1e-15 && cr(p[b], p[c], p[q]) > 1e-15 && cr(p[c], p[a], p[q]) > 1e-15)) continue;
      if (area > 1e-16) out.push(a, b, c);
      v.splice(i, 1);
      done = true;
      break;
    }
    if (!done) break;
  }
  if (v.length === 3) out.push(v[0], v[1], v[2]);
  return out;
}

/** The outline (CCW, XY) extruded from z0 to z1, both rims rounded with radius `bevel`. UV = XY normalised to its box. */
export function extrude(o: P2[], z0: number, z1: number, bevel = 0, seg = 4): BufferGeometry {
  const n = o.length, pos: number[] = [], nor: number[] = [], idx: number[] = [], uv: number[] = [];
  const xs = o.map((p) => p[0]), ys = o.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const N: P2[] = o.map((p, i) => {
    const a = o[(i + n - 1) % n], b = o[(i + 1) % n];
    const e = (q: P2, r: P2): P2 => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]); return l < 1e-9 ? [0, 0] : [(r[1] - q[1]) / l, -(r[0] - q[0]) / l]; };
    const u = e(a, p), v = e(p, b), x = u[0] + v[0], y = u[1] + v[1], l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  });
  const ring = (inset: number, z: number, nz: number) => {
    const at = pos.length / 3, k = Math.sqrt(Math.max(0, 1 - nz * nz));
    for (let i = 0; i < n; i++) {
      const x = o[i][0] - N[i][0] * inset, y = o[i][1] - N[i][1] * inset;
      pos.push(x, y, z); nor.push(N[i][0] * k, N[i][1] * k, nz); uv.push((x - x0) / (x1 - x0), (y - y0) / (y1 - y0));
    }
    return at;
  };
  const cap = earclip(o.map((p, i) => [p[0] - N[i][0] * bevel, p[1] - N[i][1] * bevel]));
  const front = ring(bevel, z1, 1), back = ring(bevel, z0, -1);
  for (let i = 0; i < cap.length; i += 3) { idx.push(front + cap[i], front + cap[i + 1], front + cap[i + 2]); idx.push(back + cap[i], back + cap[i + 2], back + cap[i + 1]); }
  const rings: number[] = [];
  for (let k = 0; k <= (bevel ? seg : 0); k++) { const a = bevel ? (Math.PI / 2) * (1 - k / seg) : 0; rings.push(ring(bevel * (1 - Math.cos(a)), z1 - bevel * (1 - Math.sin(a)), Math.sin(a))); }
  for (let k = 0; k <= (bevel ? seg : 0); k++) { const a = bevel ? (Math.PI / 2) * (k / seg) : 0; rings.push(ring(bevel * (1 - Math.cos(a)), z0 + bevel * (1 - Math.sin(a)), -Math.sin(a))); }
  for (let k = 0; k + 1 < rings.length; k++)
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = rings[k], b = rings[k + 1]; idx.push(a + i, b + i, a + j, a + j, b + i, b + j); }
  return geometry(pos, nor, idx, uv);
}

/** A flat face in the XY plane with 0..1 UVs across its box. */
export function face(o: P2[], z: number): BufferGeometry {
  const xs = o.map((p) => p[0]), ys = o.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return geometry(o.flatMap((p) => [p[0], p[1], z]), o.flatMap(() => [0, 0, 1]), earclip(o), o.flatMap((p) => [(p[0] - x0) / (x1 - x0), (p[1] - y0) / (y1 - y0)]));
}

/** A round tube along a Catmull-Rom curve through the points. */
export function tube(points: P3[], r: number, steps = 24, around = 16): BufferGeometry {
  const c: P3[] = [];
  const g = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i + 1 < points.length; i++)
    for (let s = 0; s < steps; s++) {
      const t = s / steps, [a, b, d, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
      c.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t)) as P3);
    }
  c.push(points[points.length - 1]);
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  let u: P3 = [0, 1, 0];
  c.forEach((p, i) => {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, t: P3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
    if (i === 0 && Math.abs(t[1]) > 0.9) u = [1, 0, 0];
    const d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2];
    u = [u[0] - d * t[0], u[1] - d * t[1], u[2] - d * t[2]];
    const ul = Math.hypot(...u); u = [u[0] / ul, u[1] / ul, u[2] / ul];
    const v: P3 = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    for (let k = 0; k < around; k++) {
      const q = (k / around) * 2 * Math.PI, nx = [0, 1, 2].map((m) => u[m] * Math.cos(q) + v[m] * Math.sin(q));
      pos.push(p[0] + nx[0] * r, p[1] + nx[1] * r, p[2] + nx[2] * r); nor.push(nx[0], nx[1], nx[2]);
    }
    if (i) for (let k = 0; k < around; k++) { const j = (k + 1) % around, A = (i - 1) * around, B = i * around; idx.push(A + k, A + j, B + k, A + j, B + j, B + k); }
  });
  return geometry(pos, nor, idx);
}
