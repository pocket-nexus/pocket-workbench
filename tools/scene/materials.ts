// Materials of the bench, as facts. The page gives each kind its shader (src/scene/materials.ts); the baker needs only the colours.
import { Color, MeshStandardMaterial } from "three";
export interface MaterialFacts {
  kind: "plain" | "glass" | "screen" | "mat" | "picture";
  /** micro texture of moulded plastic: its size in millimetres and its strength */ grain?: number; amp?: number;
  /** files of a "picture" material, below assets/, and the size of one repeat in metres */ map?: string; normal?: string; rough?: string; repeat?: number; turn?: boolean;
}
export type Material = MeshStandardMaterial & { userData: MaterialFacts };
const kept = new Map<string, Material>();
function make(name: string, color: number | [number, number, number], roughness: number, metalness: number, facts: MaterialFacts): Material {
  const c = Array.isArray(color) ? new Color().setRGB(...color) : new Color(color), key = `${name}|${c.r},${c.g},${c.b}|${roughness}|${metalness}|${JSON.stringify(facts)}`, have = kept.get(key); if (have) return have;
  const m = new MeshStandardMaterial({ name, color: c, roughness, metalness }) as Material; m.userData = facts; kept.set(key, m); return m;
}
export const plastic = (name: string, color: number | [number, number, number], roughness = 0.5, grain = 0.22, amp = 0.1, metalness = 0) => make(name, color, roughness, metalness, { kind: "plain", grain, amp });
export const plain = (name: string, color: number | [number, number, number], roughness: number) => make(name, color, roughness, 0, { kind: "plain" });
export const glass = () => make("glass", [0.0035, 0.0035, 0.004], 0.035, 0, { kind: "glass" });
export const metal = (name: string, rgb: [number, number, number], roughness = 0.25) => make(name, rgb, roughness, 1, { kind: "plain" });
export const mat = () => make("mat", [0.03, 0.04, 0.044], 0.6, 0, { kind: "mat" });
export const wood = (id: string, repeat: number, turn: boolean, tint: [number, number, number], average: [number, number, number], rough = 1) => {
  const m = make(id, tint, rough, 0, { kind: "picture", map: `${id}_diff.webp`, normal: `${id}_nor.webp`, rough: `${id}_rough.webp`, repeat, turn }); (m as { average?: number[] }).average = average.map((x, i) => x * tint[i]!); return m;
};
export const screen = () => make("screen", [0.003, 0.003, 0.0035], 0.035, 0, { kind: "screen" });
/** A picture laid out by the mesh's own UVs. */
export const picture = (name: string, map: string, roughness: number) => make(name, 0xffffff, roughness, 0, { kind: "picture", map });
