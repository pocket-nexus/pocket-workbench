// The bench as the page shows it: bench.glb with its light maps, a live texture on every screen, and buttons that move.
import { ClampToEdgeWrapping, DataTexture, EquirectangularReflectionMapping, Group, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, Scene, SRGBColorSpace, TextureLoader, Vector3, type BufferGeometry, type Mesh, type MeshStandardMaterial, type Object3D, type Texture, type WebGPURenderer } from "three/webgpu";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { again } from "../again.ts";
import { LAPTOP, type Board, type BoardId } from "../contract.ts";
import { levels, total } from "../runtime/levels.ts";
import { material, type LightMaps } from "./materials.ts";

export type ScreenId = BoardId | "laptop";
export interface Screen { id: ScreenId; mesh: Mesh; texture: DataTexture; /** logical pixels */ width: number; height: number; /** 0 dark .. 1 on */ on: boolean; /** a new picture with its smaller copies; null when the screen goes dark */ show(all: ArrayBuffer | null): void; level: { value: number }; bright: number }
export interface Key { id: BoardId; name: string; mesh: Object3D; push: Vector3; home: Vector3; at: number; down: boolean }
export interface Bench { scene: Scene; screens: Map<ScreenId, Screen>; keys: Key[]; /** eases screens and buttons; true while something moves */ tick(dt: number): boolean }

export async function loadBench(base: string, boards: readonly Board[], renderer: WebGPURenderer, progress: (part: number) => void): Promise<Bench> {
  let done = 0; const count = 9, step = <T>(get: () => Promise<T>) => again(get).then((x) => { progress(++done / count); return x; });
  const picture = (name: string) => step(() => new TextureLoader().loadAsync(`${base}${name}`).then((t) => { t.flipY = false; t.colorSpace = NoColorSpace; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.anisotropy = 4; return t; }));
  const set = async (name: string): Promise<LightMaps> => { const [day, lamp, open] = await Promise.all(["day", "lamp", "open"].map((k) => picture(`light-${name}-${k}.webp`))) as [Texture, Texture, Texture]; return { day, lamp, open }; };
  const [gltf, table, things, room, back] = await Promise.all([step(() => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}bench.glb`)), set("table"), set("things"), step(() => new HDRLoader().loadAsync(`${base}room.hdr`)), step(() => new TextureLoader().loadAsync(`${base}room.webp`))]);
  const scene = new Scene(); room.mapping = EquirectangularReflectionMapping; scene.environment = room; back.mapping = EquirectangularReflectionMapping; back.colorSpace = SRGBColorSpace; scene.background = back; scene.backgroundIntensity = 0.45;

  const screens = new Map<ScreenId, Screen>(), keys: Key[] = [], root = new Group(); scene.add(root);
  const max = renderer.getMaxAnisotropy?.() ?? 8, own = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true; // three's WebGL path takes no levels of a data texture
  gltf.scene.updateMatrixWorld(true);
  for (const node of [...gltf.scene.children]) {
    const [id, what, name] = ((node.userData.name as string | undefined) ?? node.name).split(".") as [ScreenId, string | undefined, string | undefined], maps = node.name === "table" ? table : things;
    if (what === "screen") {
      const b = id === "laptop" ? LAPTOP : boards.find((x) => x.id === id); if (!b) continue; const mesh = meshes(node)[0]!, w = b.width * b.density, h = b.height * b.density;
      const sizes = levels(w, h), data = new Uint8Array(total(sizes)), texture = new DataTexture(data.subarray(0, w * h * 4), w, h, RGBAFormat); if (own) texture.mipmaps = sizes.map((l) => ({ data: data.subarray(l.at, l.at + l.width * l.height * 4), width: l.width, height: l.height })) as typeof texture.mipmaps; texture.colorSpace = SRGBColorSpace; texture.flipY = false; texture.magFilter = LinearFilter; texture.minFilter = LinearMipmapLinearFilter; texture.generateMipmaps = !own; texture.anisotropy = max;
      const m = material(mesh.material as MeshStandardMaterial, null, texture); mesh.material = m; lift(mesh); const s: Screen = { id, mesh, texture, width: b.width, height: b.height, on: false, show(all) { if (all) { data.set(new Uint8Array(all)); texture.needsUpdate = true; } s.on = all !== null; }, level: m.userData.level as { value: number }, bright: id === "laptop" ? 0.96 : 0.9 }; screens.set(id, s);
    } else {
      const made = new Map<unknown, unknown>(); for (const mesh of meshes(node)) { const from = mesh.material as MeshStandardMaterial; for (const t of [from.map, from.normalMap, from.roughnessMap]) if (t) t.wrapS = t.wrapT = RepeatWrapping; let m = made.get(from); if (!m) made.set(from, (m = material(from, maps))); mesh.material = m as MeshStandardMaterial; if (from.name === "legends") lift(mesh, 0.0001); }
      if (what === "key") keys.push({ id: id as BoardId, name: name!, mesh: node, push: new Vector3(...((node.userData.push as [number, number, number] | undefined) ?? [0, -1, 0])), home: node.position.clone(), at: 0, down: false });
    }
    root.add(node);
  }
  return {
    scene, screens, keys,
    tick(dt) {
      let moving = false; const ease = 1 - Math.exp(-dt * 9), quick = 1 - Math.exp(-dt * 40);
      for (const s of screens.values()) { const goal = s.on ? s.bright : 0, d = goal - s.level.value; if (Math.abs(d) > 0.002) { s.level.value += d * ease; moving = true; } else s.level.value = goal; }
      for (const k of keys) { const goal = k.down ? 1 : 0, d = goal - k.at; if (Math.abs(d) < 0.004) { if (k.at === goal) continue; k.at = goal; } else k.at += d * quick; k.mesh.position.copy(k.push).multiplyScalar(k.at * 0.0007).add(k.home); moving = true; }
      return moving;
    },
  };
}
const meshes = (o: Object3D): Mesh<BufferGeometry>[] => { const out: Mesh[] = []; o.traverse((x) => { if ((x as Mesh).isMesh) out.push(x as Mesh); }); return out; };
/** Screens lie on their glass, letters on their keys: a little air keeps the two apart at the depth buffer's resolution. */
function lift(mesh: Mesh, by = 0.00025) { const n = mesh.geometry.getAttribute("normal"), v = new Vector3(n.getX(0), n.getY(0), n.getZ(0)).transformDirection(mesh.matrixWorld), p = mesh.parent!; v.multiplyScalar(by).add(mesh.getWorldPosition(new Vector3())); mesh.position.copy(p.worldToLocal(v)); mesh.updateMatrixWorld(true); }
