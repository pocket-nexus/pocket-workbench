//! Light for the bench, worked out once: a path tracer over a triangle soup that answers two questions.
//!
//!   bench-light see   in out    which triangles can be seen from any of the given eyes?      -> u8 per triangle
//!   bench-light light in out    how much light reaches each of the given points?             -> 7 f32 per point:
//!                               daylight rgb and lamp rgb (irradiance / pi), and how open the point is (0..1)
//!
//! `in` is written by tools/scene/bake.ts: little-endian f32/u32 arrays, each with its length in front.
use std::{env, fs, sync::atomic::{AtomicUsize, Ordering}, thread};

type V = [f32; 3];
fn add(a: V, b: V) -> V { [a[0] + b[0], a[1] + b[1], a[2] + b[2]] }
fn sub(a: V, b: V) -> V { [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
fn mul(a: V, s: f32) -> V { [a[0] * s, a[1] * s, a[2] * s] }
fn had(a: V, b: V) -> V { [a[0] * b[0], a[1] * b[1], a[2] * b[2]] }
fn dot(a: V, b: V) -> f32 { a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
fn cross(a: V, b: V) -> V { [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
fn unit(a: V) -> V { let l = dot(a, a).sqrt(); if l > 0.0 { mul(a, 1.0 / l) } else { [0.0, 1.0, 0.0] } }

struct Input { bytes: Vec<u8>, at: usize }
impl Input {
    fn count(&mut self) -> usize { let n = u32::from_le_bytes(self.bytes[self.at..self.at + 4].try_into().unwrap()) as usize; self.at += 4; n }
    fn words(&mut self) -> Vec<[u8; 4]> { let n = self.count(); let v = self.bytes[self.at..self.at + n * 4].chunks_exact(4).map(|c| c.try_into().unwrap()).collect(); self.at += n * 4; v }
    fn floats(&mut self) -> Vec<f32> { self.words().into_iter().map(f32::from_le_bytes).collect() }
    fn ints(&mut self) -> Vec<u32> { self.words().into_iter().map(u32::from_le_bytes).collect() }
    fn points(&mut self) -> Vec<V> { self.floats().chunks_exact(3).map(|c| [c[0], c[1], c[2]]).collect() }
}

/// Two children side by side at `first`, or `count` triangles from `first`.
#[derive(Clone, Copy)]
struct Node { lo: V, hi: V, first: u32, count: u32 }
#[derive(Clone, Copy)]
struct Tri { a: V, e1: V, e2: V, id: u32 }
/// A triangle, or the part of a long thin one that lies in this box: whole slivers would overlap each other everywhere.
#[derive(Clone, Copy)]
struct Part { lo: V, hi: V, id: u32 }
struct Bvh { nodes: Vec<Node>, tris: Vec<Tri> }
fn grow(lo: &mut V, hi: &mut V, p: V) { for k in 0..3 { lo[k] = lo[k].min(p[k]); hi[k] = hi[k].max(p[k]); } }
/// An empty box (`NONE`) adds nothing.
fn join(lo: &mut V, hi: &mut V, b: &(V, V, u32)) { for k in 0..3 { lo[k] = lo[k].min(b.0[k]); hi[k] = hi[k].max(b.1[k]); } }
fn area(lo: V, hi: V) -> f32 { let d = sub(hi, lo); if d[0] < 0.0 { 0.0 } else { d[0] * d[1] + d[1] * d[2] + d[2] * d[0] } }
const NONE: (V, V) = ([f32::MAX; 3], [f32::MIN; 3]);
fn cut(shape: &[V], id: u32, flat: f32, depth: u32, out: &mut Vec<Part>) {
    let (mut lo, mut hi) = NONE; for p in shape { grow(&mut lo, &mut hi, *p); } let d = sub(hi, lo); let k = if d[0] > d[1] && d[0] > d[2] { 0 } else if d[1] > d[2] { 1 } else { 2 };
    if depth == 0 || d[k] < 0.004 || area(lo, hi) < flat * 3.0 + 1e-5 { out.push(Part { lo, hi, id }); return; }
    let mid = (lo[k] + hi[k]) * 0.5; let (mut a, mut b) = (Vec::with_capacity(8), Vec::with_capacity(8));
    for i in 0..shape.len() { let (p, q) = (shape[i], shape[(i + 1) % shape.len()]); if p[k] <= mid { a.push(p); } if p[k] >= mid { b.push(p); } if (p[k] < mid) != (q[k] < mid) && p[k] != mid && q[k] != mid { let mut x = add(p, mul(sub(q, p), (mid - p[k]) / (q[k] - p[k]))); x[k] = mid; a.push(x); b.push(x); } }
    for s in [a, b] { if s.len() > 2 { cut(&s, id, flat * 0.5, depth - 1, out); } }
}
impl Bvh {
    fn new(p: &[V]) -> Bvh {
        let mut parts = Vec::new(); for (i, t) in p.chunks_exact(3).enumerate() { let n = cross(sub(t[1], t[0]), sub(t[2], t[0])); cut(t, i as u32, dot(n, n).sqrt() * 0.5, 7, &mut parts); }
        let mut nodes = vec![Node { lo: NONE.0, hi: NONE.1, first: 0, count: parts.len() as u32 }]; let mut open = vec![0usize];
        while let Some(n) = open.pop() {
            let (first, count) = (nodes[n].first as usize, nodes[n].count as usize); let (mut lo, mut hi) = NONE; let (mut cl, mut ch) = NONE; let mid = |t: &Part| mul(add(t.lo, t.hi), 0.5);
            for t in &parts[first..first + count] { grow(&mut lo, &mut hi, t.lo); grow(&mut lo, &mut hi, t.hi); grow(&mut cl, &mut ch, mid(t)); }
            nodes[n].lo = lo; nodes[n].hi = hi; if count <= 2 { continue; }
            const B: usize = 24; let mut best = (area(lo, hi) * (count as f32 - 0.7), 3, 0);
            for k in 0..3 {
                let w = ch[k] - cl[k]; if w < 1e-9 { continue; } let mut bins = [(NONE.0, NONE.1, 0u32); B];
                for t in &parts[first..first + count] { let b = (((mid(t)[k] - cl[k]) / w * B as f32) as usize).min(B - 1); let (l, h, c) = &mut bins[b]; grow(l, h, t.lo); grow(l, h, t.hi); *c += 1; }
                let mut right = [0.0; B]; let (mut l, mut h) = NONE; let mut c = 0; for b in (1..B).rev() { join(&mut l, &mut h, &bins[b]); c += bins[b].2; right[b] = area(l, h) * c as f32; }
                let (mut l, mut h) = NONE; let mut c = 0; for b in 1..B { join(&mut l, &mut h, &bins[b - 1]); c += bins[b - 1].2; if c == 0 || c as usize == count { continue; } let cost = area(l, h) * c as f32 + right[b]; if cost < best.0 { best = (cost, k, b); } }
            }
            let (_, k, at) = best; if k == 3 && count <= 8 { continue; }
            let part = &mut parts[first..first + count]; let mut left = 0;
            if k < 3 { let w = ch[k] - cl[k]; for i in 0..count { let b = (((mid(&part[i])[k] - cl[k]) / w * B as f32) as usize).min(B - 1); if b < at { part.swap(i, left); left += 1; } } } else { left = count / 2; }
            let at = nodes.len(); nodes.push(Node { lo: NONE.0, hi: NONE.1, first: first as u32, count: left as u32 }); nodes.push(Node { lo: NONE.0, hi: NONE.1, first: (first + left) as u32, count: (count - left) as u32 });
            nodes[n].first = at as u32; nodes[n].count = 0; open.push(at); open.push(at + 1);
        }
        Bvh { nodes, tris: parts.iter().map(|t| { let q = &p[t.id as usize * 3..]; Tri { a: q[0], e1: sub(q[1], q[0]), e2: sub(q[2], q[0]), id: t.id } }).collect() }
    }
    /// The nearest triangle within `far` (or any, for a shadow): distance, id, and where in it.
    fn hit(&self, o: V, d: V, mut far: f32, any: bool) -> Option<(f32, u32, f32, f32)> {
        let inv = [1.0 / d[0], 1.0 / d[1], 1.0 / d[2]]; let mut found = None; let mut stack = [(0u32, 0.0f32); 64]; let mut top = 1;
        let enter = |n: &Node, far: f32| -> f32 { let (mut a, mut b) = (0.0f32, far); for k in 0..3 { let (p, q) = ((n.lo[k] - o[k]) * inv[k], (n.hi[k] - o[k]) * inv[k]); a = a.max(p.min(q)); b = b.min(p.max(q)); } if a <= b * 1.0000004 { a } else { f32::MAX } };
        while top > 0 {
            top -= 1; let (mut at, from) = stack[top]; if from > far { continue; }
            loop {
                let n = &self.nodes[at as usize];
                if n.count > 0 {
                    for t in &self.tris[n.first as usize..(n.first + n.count) as usize] {
                        let p = cross(d, t.e2); let det = dot(t.e1, p); if det.abs() < 1e-14 { continue; } let f = 1.0 / det; let s = sub(o, t.a); let u = f * dot(s, p); if !(0.0..=1.0).contains(&u) { continue; }
                        let q = cross(s, t.e1); let v = f * dot(d, q); if v < 0.0 || u + v > 1.0 { continue; } let l = f * dot(t.e2, q); if l > 0.0 && l < far { far = l; found = Some((l, t.id, u, v)); if any { return found; } }
                    }
                    break;
                }
                let (l, r) = (n.first, n.first + 1); let (a, b) = (enter(&self.nodes[l as usize], far), enter(&self.nodes[r as usize], far)); let (near, away, dn, da) = if a <= b { (l, r, a, b) } else { (r, l, b, a) };
                if dn == f32::MAX { break; } if da < f32::MAX { stack[top] = (away, da); top += 1; } at = near;
            }
        }
        found
    }
    fn clear(&self, from: V, to: V) -> bool { let d = sub(to, from); let l = dot(d, d).sqrt(); self.hit(from, mul(d, 1.0 / l), l - 2e-5, true).is_none() }
}

struct Rng(u64);
impl Rng { fn f(&mut self) -> f32 { self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407); let x = (((self.0 >> 18) ^ self.0) >> 27) as u32; (x.rotate_right((self.0 >> 59) as u32) >> 8) as f32 / 16777216.0 } }
fn frame(n: V) -> (V, V) { let s = if n[2] >= 0.0 { 1.0 } else { -1.0 }; let a = -1.0 / (s + n[2]); let b = n[0] * n[1] * a; ([1.0 + s * n[0] * n[0] * a, s * b, -s * n[0]], [b, s + n[1] * n[1] * a, -n[1]]) }
fn cosine(n: V, a: f32, b: f32) -> V { let r = a.sqrt(); let p = b * std::f32::consts::TAU; let (t, s) = frame(n); unit(add(add(mul(t, r * p.cos()), mul(s, r * p.sin())), mul(n, (1.0 - a).max(0.0).sqrt()))) }

/// A rectangle that shines to one side: centre, half edges, radiance.
struct Panel { at: V, u: V, v: V, n: V, size: f32, glow: V }
struct Lamp { at: V, dir: V, power: V, outer: f32, inner: f32, radius: f32 }
struct Sky { w: usize, h: usize, rgb: Vec<V>, sum: Vec<f32>, total: f32 }
impl Sky {
    fn new(w: usize, h: usize, rgb: Vec<V>) -> Sky { let mut sum = Vec::with_capacity(w * h); let mut t = 0.0; for y in 0..h { let s = ((y as f32 + 0.5) / h as f32 * std::f32::consts::PI).sin(); for x in 0..w { let c = rgb[y * w + x]; t += (c[0] + c[1] + c[2]) * s; sum.push(t); } } Sky { w, h, rgb, sum, total: t } }
    /// A direction chosen by brightness, and its radiance divided by its probability. three.js's layout: u = atan2(z, x), v from the top.
    fn pick(&self, r: &mut Rng) -> (V, V) {
        let t = r.f() * self.total; let i = self.sum.partition_point(|&s| s < t).min(self.sum.len() - 1); let (x, y) = (i % self.w, i / self.w); let th = (y as f32 + r.f()) / self.h as f32 * std::f32::consts::PI; let ph = ((x as f32 + r.f()) / self.w as f32 - 0.5) * std::f32::consts::TAU;
        let c = self.rgb[i]; let s = ((y as f32 + 0.5) / self.h as f32 * std::f32::consts::PI).sin(); let p = (c[0] + c[1] + c[2]) * s / self.total; let solid = std::f32::consts::TAU / self.w as f32 * std::f32::consts::PI / self.h as f32 * th.sin(); ([th.sin() * ph.cos(), th.cos(), th.sin() * ph.sin()], mul(c, solid / p.max(1e-20)))
    }
}
struct Scene { bvh: Bvh, normals: Vec<V>, of: Vec<u32>, albedo: Vec<V>, sky: Sky, panels: Vec<Panel>, lamp: Lamp }
impl Scene {
    /// Light that arrives at `p` straight from the sources, divided by pi: (daylight, lamp).
    fn direct(&self, p: V, n: V, r: &mut Rng) -> (V, V) {
        let mut day = [0.0; 3]; let pi = std::f32::consts::PI;
        let (d, l) = self.sky.pick(r); let c = dot(d, n); if c > 0.0 && self.bvh.hit(p, d, 1e9, true).is_none() { day = add(day, mul(l, c / pi)); }
        for w in &self.panels { let q = add(w.at, add(mul(w.u, r.f() * 2.0 - 1.0), mul(w.v, r.f() * 2.0 - 1.0))); let d = sub(q, p); let l2 = dot(d, d); let d1 = mul(d, 1.0 / l2.sqrt()); let c = dot(d1, n); let g = -dot(d1, w.n); if c > 0.0 && g > 0.0 && self.bvh.clear(p, q) { day = add(day, mul(w.glow, c * g * w.size / l2 / pi)); } }
        let k = &self.lamp; let j = loop { let v = [r.f() * 2.0 - 1.0, r.f() * 2.0 - 1.0, r.f() * 2.0 - 1.0]; if dot(v, v) <= 1.0 { break v; } }; let q = add(k.at, mul(j, k.radius)); let d = sub(q, p); let l2 = dot(d, d); let d1 = mul(d, 1.0 / l2.sqrt()); let c = dot(d1, n); let a = -dot(d1, k.dir);
        let lamp = if c > 0.0 && a > k.outer && self.bvh.clear(p, q) { let s = ((a - k.outer) / (k.inner - k.outer)).clamp(0.0, 1.0); mul(k.power, s * s * (3.0 - 2.0 * s) * c / l2 / pi) } else { [0.0; 3] };
        (day, lamp)
    }
    fn light(&self, p: V, n: V, g: V, samples: usize, r: &mut Rng) -> [f32; 7] {
        let mut out = [0.0f64; 7]; let side = (samples as f32).sqrt() as usize; let total = side * side;
        for i in 0..total {
            let mut at = add(p, mul(g, 1.5e-5)); let (mut day, mut lamp) = self.direct(at, n, r); let mut keep = [1.0f32; 3]; let mut dir = cosine(n, ((i % side) as f32 + r.f()) / side as f32, ((i / side) as f32 + r.f()) / side as f32);
            if dot(dir, g) > 0.0 { for bounce in 0..3 {
                let Some((l, id, u, v)) = self.bvh.hit(at, dir, 1e9, false) else { if bounce == 0 { out[6] += 1.0; } break }; if bounce == 0 { out[6] += (l / 0.08).min(1.0) as f64; }
                let t = id as usize * 3; let mut m = unit(add(add(mul(self.normals[t], 1.0 - u - v), mul(self.normals[t + 1], u)), mul(self.normals[t + 2], v))); if dot(m, dir) > 0.0 { m = mul(m, -1.0); }
                keep = had(keep, self.albedo[self.of[id as usize] as usize]); at = add(add(at, mul(dir, l)), mul(m, 2e-5)); let (a, b) = self.direct(at, m, r); day = add(day, had(keep, a)); lamp = add(lamp, had(keep, b)); dir = cosine(m, r.f(), r.f());
            } }
            for k in 0..3 { out[k] += day[k] as f64; out[3 + k] += lamp[k] as f64; }
        }
        out.map(|x| (x / total as f64) as f32)
    }
}
/// Splits `n` items over the threads, `step` at a time.
fn spread<T: Send + Copy + Default>(n: usize, wide: usize, step: usize, f: impl Fn(usize, &mut [T]) + Sync) -> Vec<T> {
    let mut out = vec![T::default(); n * wide]; let next = AtomicUsize::new(0); let threads = env::var("THREADS").ok().and_then(|t| t.parse().ok()).unwrap_or_else(|| thread::available_parallelism().map_or(4, |x| x.get()));
    struct Shared<T>(*mut T); unsafe impl<T> Sync for Shared<T> {} let base = Shared(out.as_mut_ptr()); let (base, next, f) = (&base, &next, &f);
    thread::scope(|s| for _ in 0..threads { s.spawn(move || loop { let i = next.fetch_add(step, Ordering::Relaxed); if i >= n { break; } for k in i..(i + step).min(n) { f(k, unsafe { std::slice::from_raw_parts_mut(base.0.add(k * wide), wide) }); } }); });
    out
}
fn main() {
    let a: Vec<String> = env::args().collect(); let mut f = Input { bytes: fs::read(&a[2]).expect("input"), at: 0 }; let p = f.points(); let t = std::time::Instant::now(); let bvh = Bvh::new(&p); eprintln!("  {} triangles in {} parts, {} nodes, {:?}", p.len() / 3, bvh.tris.len(), bvh.nodes.len(), t.elapsed());
    if a[1] == "see" {
        let eyes = f.points(); let seen = spread::<u8>(p.len() / 3, 1, 64, |t, out| {
            let (a, b, c) = (p[t * 3], p[t * 3 + 1], p[t * 3 + 2]); let n = cross(sub(b, a), sub(c, a)); if dot(n, n) == 0.0 { return; } let g = unit(n); let mut r = Rng(t as u64 * 7919 + 1);
            for e in eyes.iter() { for _ in 0..3 { let (u, v) = { let s = r.f().sqrt(); let w = r.f(); (s * (1.0 - w), s * w) }; let q = add(a, add(mul(sub(b, a), u), mul(sub(c, a), v))); let side = dot(sub(*e, q), g); if side <= 0.0 { break; } if bvh.clear(add(q, mul(g, 2e-5)), *e) { out[0] = 1; return; } } }
        });
        fs::write(&a[3], seen).unwrap(); return;
    }
    let normals = f.points(); let of = f.ints(); let albedo = f.points(); let size = f.ints(); let sky = Sky::new(size[0] as usize, size[1] as usize, f.points()); let samples = size[2] as usize;
    let panels = f.points().chunks_exact(4).map(|c| { let n = cross(c[1], c[2]); Panel { at: c[0], u: c[1], v: c[2], n: unit(n), size: 4.0 * dot(n, n).sqrt(), glow: c[3] } }).collect();
    let l = f.floats(); let lamp = Lamp { at: [l[0], l[1], l[2]], dir: [l[3], l[4], l[5]], power: [l[6], l[7], l[8]], outer: l[9], inner: l[10], radius: l[11] }; let q = f.points(); let s = Scene { bvh, normals, of, albedo, sky, panels, lamp };
    let out = spread::<f32>(q.len() / 3, 7, 256, |i, out| out.copy_from_slice(&s.light(q[i * 3], q[i * 3 + 1], q[i * 3 + 2], samples, &mut Rng(i as u64 * 104729 + 12345))));
    fs::write(&a[3], out.iter().flat_map(|x| x.to_le_bytes()).collect::<Vec<u8>>()).unwrap();
}
