// The bench's shaders. Diffuse light was path traced into light maps (tools/scene/bake.ts), so a surface shows
// `colour * light map` as its own glow and the renderer only adds what is mirrored. That keeps soft window light, contact
// shadows and colour bleeding at the price of two texture reads.
import { MeshStandardNodeMaterial, type MeshStandardMaterial, type Texture } from "three/webgpu";
import { abs, attribute, cameraPosition, clamp, dot, float, Fn, fract, fwidth, length, max, min, mix, mx_noise_float, mx_noise_vec3, normalize, normalMap, positionWorld, select, smoothstep, step, texture, uniform, uv, varying, vec2, vec3, normalWorldGeometry, transformNormalToView, normalWorld } from "three/tsl";

/** What bake.ts divided by: a light map holds square roots of light / RANGE. */
const RANGE = 6;
/** The side most of the daylight comes from. */
const WINDOW = normalize(vec3(-1.25, 1.35, -0.1));
/** 0..1: how much of each light is on. */
export const light = { day: uniform(1), lamp: uniform(0) };
export interface LightMaps { day: Texture; lamp: Texture; open: Texture }
type Node = any; // TSL's types do not follow a node through arithmetic
export interface Facts { kind: "plain" | "glass" | "screen" | "mat" | "picture"; grain?: number; amp?: number }

const mm: Node = positionWorld.mul(1000);
/** Millimetres that one pixel covers. */
const pixel: Node = length(fwidth(mm));
const near = (size: number): Node => clamp(float(1.4).sub(pixel.mul(2 / size)), 0, 1);
/** Lines `width` mm thick every `every` mm, never thinner than a pixel but fainter then. */
const lines = (x: Node, every: number, width: number): Node => { const d = abs(fract(x.div(every).add(0.5)).sub(0.5)).mul(every), w = max(fwidth(x), 0.02); return clamp(d.sub(width / 2).div(w).oneMinus(), 0, 1).mul(min(1, float(width).div(w).mul(1.4))); };

/** The cutting mat: a centimetre grid with a ruler round it, grained PVC. */
function mat() {
  const p: Node = mm.xz, inner: Node = min(float(450 - 14).sub(abs(p.x)), float(225 - 14).sub(abs(p.y)));
  const grid = max(max(lines(p.x, 10, 0.22), lines(p.y, 10, 0.22)).mul(0.42), max(lines(p.x, 50, 0.42), lines(p.y, 50, 0.42)).mul(0.8));
  const along = select(float(450).sub(abs(p.x)).lessThan(float(225).sub(abs(p.y))), p.y, p.x), ruler = max(lines(along, 5, 0.2), lines(along, 1, 0.16).mul(step(-1.6, inner))).mul(0.7);
  const ink = max(select(inner.greaterThan(-0.2), grid, ruler.mul(step(-3.2, inner))), clamp(float(0.25).sub(abs(inner)).div(max(fwidth(inner), 0.02)).add(0.5), 0, 1)).mul(mx_noise_float(mm.mul(1.6)).mul(0.2).add(0.9));
  return { color: mix(vec3(0.021, 0.03, 0.034).mul(mx_noise_float(mm.mul(0.045)).mul(0.14).add(1)), vec3(0.3, 0.36, 0.37), clamp(ink, 0, 1)), rough: mx_noise_float(mm.mul(0.03)).mul(0.06).add(0.6) };
}

export function material(from: MeshStandardMaterial, maps: LightMaps | null, screen?: Texture): MeshStandardNodeMaterial {
  const facts = from.userData as Facts, m = new MeshStandardNodeMaterial({ name: from.name, side: from.side }); let color: Node = vec3(from.color.r, from.color.g, from.color.b), rough: Node = float(from.roughness), metal: Node = float(from.metalness);
  if (from.map) { from.map.anisotropy = 8; color = texture(from.map, uv(0)).rgb.mul(color); }
  if (from.roughnessMap) { const t = texture(from.roughnessMap, uv(0)); rough = t.g.mul(rough); metal = t.b.mul(metal); }
  if (facts.kind === "mat") { const s = mat(); color = s.color; rough = s.rough; }

  // Small relief: a normal map, or the grain of moulded plastic where the camera is close enough to see it.
  let bent: Node | null = null;
  if (from.normalMap) { m.normalNode = normalMap(texture(from.normalMap, uv(0))); bent = normalWorld; }
  else if (facts.grain && facts.amp) { const g = mx_noise_vec3(mm.div(facts.grain)).mul(facts.amp * 1.1).mul(near(facts.grain * 2)); bent = normalize(normalWorldGeometry.add(g)); m.normalNode = transformNormalToView(bent); }
  else if (facts.kind === "mat") { const g = mx_noise_vec3(mm.mul(2.6)).mul(0.16).mul(near(0.5)); bent = normalize(normalWorldGeometry.add(g)); m.normalNode = transformNormalToView(bent); }

  let glow: Node = vec3(0);
  if (maps) {
    const at = uv(1), day = texture(maps.day, at).rgb, lamp = texture(maps.lamp, at).rgb; let lit: Node = day.mul(day).mul(RANGE).mul(light.day).add(lamp.mul(lamp).mul(RANGE).mul(light.lamp));
    // The light maps know the shape but not the relief: turn the light with it.
    if (bent) { const face = (n: Node) => max(dot(n, WINDOW), 0).mul(0.75).add(0.35); lit = lit.mul(clamp(face(bent).div(face(normalWorldGeometry)), 0.45, 1.7)); }
    // Rough metal mirrors so wide a part of the room that the light map says more about it than the room's picture.
    // (A number is worked out here: ThreeRT's shader compiler takes no smoothstep of constants.)
    const soft = (x: number) => { const t = Math.min(1, Math.max(0, (x - 0.3) / 0.45)); return float(t * t * (3 - 2 * t) * 0.75); }, wide: Node = from.roughnessMap || facts.kind === "mat" ? smoothstep(0.3, 0.75, rough).mul(0.75) : soft(from.roughness); glow = color.mul(lit).mul(mix(float(1), wide, metal)); m.aoNode = texture(maps.open, at).r.mul(mix(float(1), wide.oneMinus(), metal));
  }
  // Nothing is left for the renderer's own diffuse light: only metals keep their colour, as the colour of what they mirror.
  m.colorNode = color.mul(metal); m.roughnessNode = rough; m.metalnessNode = metal;
  if (screen) { const level = uniform(0); m.userData.level = level; const at = uv(0); glow = texture(screen, vec2(at.x, at.y)).rgb.mul(level); }
  m.emissiveNode = glow; return m;
}
void attribute; void cameraPosition; void varying;
