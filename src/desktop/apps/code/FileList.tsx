import { For, Show } from "solid-js";
import { project } from "../../actions.ts";
import { projectTitle } from "../../bench.ts";
import type { IconName } from "../../icon-names.ts";
import { Label } from "../../kit/Part.tsx";
import { Pane } from "../../kit/Pane.tsx";
import { Row, ROW } from "../../kit/Row.tsx";
import { Scroll } from "../../kit/Scroll.tsx";
import { open } from "../../windows.ts";
import { file, isEdited, paths, show, source } from "./model.ts";

export const fileIcon = (path: string): IconName => (/\.tsx?$/.test(path) ? "file-code" : /\.(png|svg)$/.test(path) ? "file-image" : "file-text");
/** The project's folder. An M marks the files that are not as they were shipped. */
export function FileList(p: { x: number; y: number; w: number; h: number }) {
  const pictures = () => source()?.project.images?.filter((i) => !i.includes("@")) ?? [];
  return (
    <Pane x={p.x} y={p.y} w={p.w} h={p.h} side>{(w, h) => (
      <Scroll width={w()} height={h()} total={(1 + paths().length + pictures().length) * ROW + 4}>{(inner) => (
        <>
          <Row y={2} width={inner()} icon="folder-open" label={projectTitle(project())} bold on={false} press={() => {}} open={() => open("explorer")} />
          <For each={paths()}>{(path, i) => (
            <Row y={2 + (i() + 1) * ROW} width={inner()} indent={14} icon={fileIcon(path)} label={path} on={file() === path} press={() => show(path)} keep={16}>
              <Show when={isEdited(path)}><Label tone={file() === path ? "plain" : "accent"} style={{ posType: 1, insetR: 5, insetT: 2 }}>M</Label></Show>
            </Row>
          )}</For>
          <For each={pictures()}>{(name, i) => <Row y={2 + (i() + 1 + paths().length) * ROW} width={inner()} indent={14} icon="file-image" label={name} on={false} press={() => {}} />}</For>
        </>
      )}</Scroll>
    )}</Pane>
  );
}
