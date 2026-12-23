// The browser packs what `pocket compile` writes for the same app and board, and the board's host contract admits it.
import { describe, expect, test } from "bun:test";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { admissionHost, admitBundle } from "pocketjs/contracts/spec/admission.ts";
import { BUNDLE_SECTION, decodeBundle, decodeHostInputs, findSection, type Bundle } from "pocketjs/contracts/spec/bundle.ts";
import { profileDocument, targetProfile } from "pocketjs/hosts/contract.ts";
import { verifyBundle } from "pocketjs/tools/bundle.ts";
import { board } from "../../src/boards.ts";
import { FLASH_BOARDS, type FlashBoard } from "../../src/device/firmware.ts";
import { HOSTS } from "../../src/device/hosts.ts";
import { pack, PAK_ALIGN } from "../../src/device/pack.ts";
import { APPS, compile, fontFile, loadProject } from "../../tools/assets.ts";
import { ROOT } from "../../tools/paths.ts";

/** `pocket compile` of the same app for the host contract that the board's runtime is built with: the board's own without QuickJS bytecode. */
function official(id: FlashBoard): Bundle {
  const b = board(id), out = join(ROOT, ".build/official-pack", id), { bytecode: _, ...contract } = HOSTS[id], { title, fonts } = loadProject(b.project); cpSync(join(APPS, b.project), out, { recursive: true });
  // `pocket compile` takes font files of the app only.
  const faces: Record<string, string> = {}; for (const f of fonts ?? []) if (f.face !== "bold") { faces.own = "own.ttf"; cpSync(fontFile(f.face), join(out, "own.ttf")); }
  const app = { id: `dev.pocketjs.workbench.${b.project}`, title, output: b.project, entry: "main.tsx", framework: "solid", tickHz: b.hz, viewport: { fixed: { logical: [b.width, b.height], presentation: "native" } }, features: contract.capabilities, ...(fonts && { fonts: { slots: fonts.map((f) => ({ ...f, face: f.face === "bold" ? "bold" : "own" })), ...(faces.own && { faces }) } }) };
  writeFileSync(join(out, "host.json"), JSON.stringify(contract)); writeFileSync(join(out, "pocket.host.config.ts"), `import { defineHostConfig } from "@pocketjs/framework/host-config";\nimport target from "${b.module}";\nexport default defineHostConfig({ host: target, app: ${JSON.stringify(app)} as never });\n`);
  const run = Bun.spawnSync(["bun", join(ROOT, "node_modules/@pocketjs/framework/tools/pocket.ts"), "compile", "--config", join(out, "pocket.host.config.ts"), "--target", join(out, "host.json"), "--outdir", join(out, "out"), "--plan-dir", join(out, "out"), "--output", join(out, "app.pkb")], { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
  if (!run.success) throw new Error(run.stderr.toString() + run.stdout.toString()); return decodeBundle(new Uint8Array(readFileSync(join(out, "app.pkb"))));
}
const text = (bytes: Uint8Array | null) => new TextDecoder().decode(bytes!);

const plan = (b: Bundle) => { const { planHash: _, app: { fonts: __, ...app }, ...rest } = JSON.parse(text(findSection(b, BUNDLE_SECTION.plan))); return { app, ...rest }; };
const inputs = (b: Bundle) => { const { planHash: _, ...rest } = decodeHostInputs(findSection(b, BUNDLE_SECTION.hostInputs)!); return rest; };

describe("pack", () => {
  test.each([...FLASH_BOARDS])("%s: the bundle of pocket compile", async (id) => {
    const b = board(id), project = loadProject(b.project), { program } = await compile(project, b), image = await pack(program!, project, b), ours = verifyBundle(image), theirs = official(id);
    expect(ours.sections.map((s) => s.kind)).toEqual(theirs.sections.map((s) => s.kind)); expect({ ...ours, sections: 0 }).toEqual({ ...theirs, sections: 0 });
    // The plans, and with them their hashes, differ in app.fonts, which names files. Without fonts they are the same bytes.
    expect(plan(ours)).toEqual(plan(theirs)); expect(inputs(ours)).toEqual(inputs(theirs)); const same = project.fonts ? [BUNDLE_SECTION.identity] : [BUNDLE_SECTION.identity, BUNDLE_SECTION.plan, BUNDLE_SECTION.hostInputs];
    for (const kind of same) expect(text(findSection(ours, kind))).toBe(text(findSection(theirs, kind)));
    expect(text(findSection(ours, BUNDLE_SECTION.js)).replace(/\n*\0$/, "")).toBe(program!.js.trimEnd()); expect(Bun.hash(findSection(ours, BUNDLE_SECTION.pak)!)).toBe(Bun.hash(program!.pak));
    // What the native side checks before it runs a bundle, for this board and the others.
    for (const of of FLASH_BOARDS) expect([of, admitBundle(ours, admissionHost(profileDocument(board(of).target, targetProfile(HOSTS[of])), "")).ok]).toEqual([of, of === id]);
    const slot = /^app,.*,\s*(\d+)M\s*,?\s*$/m.exec(readFileSync(join(ROOT, `firmware/partitions/${id}.csv`), "utf8")); expect(image.length).toBeLessThan(Number(slot![1]) << 20);
  }, 60000);

  test("the pak starts at a multiple of 64 KiB, so an edit of the code leaves it where it is", async () => {
    const b = board("sticks3"), project = loadProject("pomodoro"), { program } = await compile(project, b), at = async (js: string) => { const image = await pack({ ...program!, js }, project, b), pak = findSection(decodeBundle(image), BUNDLE_SECTION.pak)!; return Buffer.from(image).indexOf(pak.subarray(0, 4096)); };
    const start = await at(program!.js); expect(start).toBeGreaterThan(0); expect(start % PAK_ALIGN).toBe(0); expect(await at(`${program!.js}\n// a little more`)).toBe(start);
  });

  test("the other boards take no app", () => { expect(pack({ js: "", pak: new Uint8Array() }, loadProject("dice"), board("atoms3"))).rejects.toThrow("AtomS3 takes no app"); });
});
