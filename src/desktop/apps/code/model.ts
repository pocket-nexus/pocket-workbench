// What the Code window works on. It lives outside the window: closing it loses no text.
import { createMemo, createSignal } from "solid-js";
import type { Diagnostic } from "../../../contract.ts";
import { board, project, runProject } from "../../actions.ts";
import { builds, revert, save, sources, status, type Source } from "../../bench.ts";
import { errorsIn, firstLine, firstSetting, placeIn } from "../../lib/words.ts";

/** Where the editor should go. A new object each time, so the same place can be asked for twice. */
export interface Goal { path: string; line: number; column: number }
const [open, setOpen] = createSignal<Readonly<Record<string, readonly string[]>>>({}), [current, setCurrent] = createSignal<Readonly<Record<string, string>>>({});
const [drafts, setDrafts] = createSignal<Readonly<Record<string, string>>>({}), [goal, setGoal] = createSignal<Goal>();
export { goal };

const NONE: readonly string[] = [];
const key = (path: string, of = project()) => `${of}/${path}`;
export const source = (): Source | undefined => sources()[project()];
/** The application first, then what starts it, then the rest. */
const place = (path: string) => (path === "App.tsx" ? 0 : path === "main.tsx" ? 1 : /\.tsx?$/.test(path) ? 2 : 3);
export const paths = createMemo(() => { const s = source(); return s ? Object.keys(s.project.files).sort((a, b) => place(a) - place(b) || a.localeCompare(b)) : NONE; });
/** The file that shows. A project opens with its application. */
export const file = () => { const f = current()[project()]; return f && paths().includes(f) ? f : paths()[0] ?? ""; };
export const tabs = () => open()[project()]?.filter((p) => paths().includes(p)) ?? (file() ? [file()] : NONE);
export const text = (path: string) => drafts()[key(path)] ?? source()?.project.files[path] ?? "";
/** Changed since it was last on a board. */
export const isDraft = (path: string) => key(path) in drafts();
/** Differs from the text PocketJS ships. */
export const isEdited = (path: string) => isDraft(path) || !!source()?.edited.includes(path);

export function show(path: string, line = 0, column = 1) {
  const all = tabs(); setOpen((o) => ({ ...o, [project()]: all.includes(path) ? all : [...all, path] })); setCurrent((c) => ({ ...c, [project()]: path }));
  if (line) setGoal({ path, line, column });
}
export function shut(path: string) {
  const all = tabs(), at = all.indexOf(path), rest = all.filter((p) => p !== path); if (!rest.length) return;
  if (file() === path) setCurrent((c) => ({ ...c, [project()]: rest[Math.min(at, rest.length - 1)]! }));
  setOpen((o) => ({ ...o, [project()]: rest }));
}
export function edit(path: string, now: string) {
  const next = { ...drafts() }; if (now === source()?.project.files[path]) delete next[key(path)]; else next[key(path)] = now;
  setDrafts(next);
}
const forget = () => setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([k]) => !k.startsWith(`${project()}/`))));

const [ran, setRan] = createSignal(false);
/** The visitor has run something: the first hint has done its work. */
export { ran };
export function saveAndRun() { for (const path of paths()) if (isDraft(path)) save(project(), path, text(path)); forget(); setRan(true); runProject(project()); }
/** The shipped text again, and on the board. */
export function revertAll() { forget(); revert(project()); runProject(project()); }

const NOTHING: readonly Diagnostic[] = [];
/** The last build of this project on this board. */
export const build = () => { const b = builds()[board()]; return b?.project === project() ? b : undefined; };
/** What stopped the app on the board, when it stopped by itself. */
const crash = createMemo(() => { const s = status(board()); return s?.state === "failed" && s.project === project() ? s.error : undefined; });
export const crashed = () => crash() !== undefined;
/** What the compiler says, or else the line that threw. */
export const problems = createMemo((): readonly Diagnostic[] => {
  const found = build()?.diagnostics ?? NOTHING, trace = crash(), at = trace && placeIn(trace, paths());
  return at ? [...found, { ...at, message: firstLine(trace), severity: "error" }] : found;
});
export const errors = createMemo(() => errorsIn(problems()));
export const building = () => status(board())?.state === "building";
export const setting = createMemo(() => { const f = paths()[0]; return f === "App.tsx" ? firstSetting(source()?.project.files[f] ?? "") : undefined; });
