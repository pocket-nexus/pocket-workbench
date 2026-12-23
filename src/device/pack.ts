// A built program as the bundle that `pocket compile` writes: the image of a board's app partition.
import { POCKET_BINDING_GENERATION } from "pocketjs/contracts/spec/binding-generation.ts";
import { BUNDLE_ALIGN, BUNDLE_HEADER_SIZE, BUNDLE_SECTION, BUNDLE_SECTION_SIZE, encodeBundle, encodeHostInputs, encodeIdentity } from "pocketjs/contracts/spec/bundle.ts";
import { deriveModality } from "pocketjs/contracts/spec/modality.ts";
import { canonicalJsonText, canonicalProfileJson, compiledProfile } from "pocketjs/contracts/spec/profile.ts";
import { profileDocument, targetProfile } from "pocketjs/hosts/contract.ts";
import type { Board, Program, Project } from "../contract.ts";
import { isFlashBoard, sha256 } from "./firmware.ts";
import { HOSTS } from "./hosts.ts";

/** The pictures and fonts start at a multiple of this, so they keep their place while the code changes length, and the
 *  flasher finds them unchanged (PIECE in flasher.ts is a multiple of it). */
export const PAK_ALIGN = 0x10000;
const utf8 = (s: string) => new TextEncoder().encode(s), align = (n: number, to: number) => Math.ceil(n / to) * to;

export async function pack(program: Program, project: Project, board: Board): Promise<Uint8Array> {
  if (!isFlashBoard(board.id)) throw new Error(`${board.name} takes no app from the browser`);
  // The plan is that of framework/compiler/app-plan.ts, which needs a file system. It differs in one fact: app.fonts names
  // font files, and the fonts are in the pak.
  const view = targetProfile(HOSTS[board.id]), document = profileDocument(board.target, view), profileHash = `sha256:${await sha256(utf8(canonicalProfileJson(document)))}`;
  const app = { id: `dev.pocketjs.workbench.${project.id}`, title: project.title, version: "0.1.0", entry: "main.tsx", output: project.id, framework: "solid" };
  const viewport = { logical: [board.width, board.height], physical: [board.width * board.density, board.height * board.density], presentation: "native", rasterDensity: board.density, policy: "fixed" } as const;
  const content = {
    profile: { ...compiledProfile(document), tickHz: board.hz }, profileHash, app, presentation: { id: "default", entry: app.entry }, target: { id: board.target, hostAbi: POCKET_BINDING_GENERATION },
    viewport, modality: deriveModality(view), animation: view.display.animation, features: Object.fromEntries(view.capabilities.map((c) => [c, true])), companions: [],
  };
  const planHash = `sha256:${await sha256(utf8(canonicalJsonText(content)))}`, plan = utf8(canonicalJsonText({ ...content, planHash })), identity = encodeIdentity({ output: app.output, id: app.id, title: app.title });
  const hostInputs = encodeHostInputs({ hostAbi: POCKET_BINDING_GENERATION, tickHz: board.hz, logicalWidth: board.width, logicalHeight: board.height, physicalWidth: viewport.physical[0], physicalHeight: viewport.physical[1], rasterDensity: board.density, presentation: "native", profileHash, planHash });

  // QuickJS reads the script in place and needs the NUL behind it. The space before the NUL is white space of the script.
  const source = utf8(program.js), at = [identity, plan].reduce((n, s) => n + align(s.length, BUNDLE_ALIGN), align(BUNDLE_HEADER_SIZE + 5 * BUNDLE_SECTION_SIZE, BUNDLE_ALIGN));
  const js = new Uint8Array(align(at + source.length + 1, PAK_ALIGN) - at).fill(10); js.set(source); js[js.length - 1] = 0;
  return encodeBundle({ hostAbi: POCKET_BINDING_GENERATION, profileHash, sections: [
    { kind: BUNDLE_SECTION.identity, bytes: identity }, { kind: BUNDLE_SECTION.plan, bytes: plan }, { kind: BUNDLE_SECTION.js, bytes: js }, { kind: BUNDLE_SECTION.pak, bytes: program.pak }, { kind: BUNDLE_SECTION.hostInputs, bytes: hostInputs },
  ] });
}
