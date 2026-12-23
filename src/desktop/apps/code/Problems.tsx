import { For } from "solid-js";
import { board } from "../../actions.ts";
import { boardOf, status } from "../../bench.ts";
import { Row, ROW } from "../../kit/Row.tsx";
import { Label, Part } from "../../kit/Part.tsx";
import { Pane } from "../../kit/Pane.tsx";
import { Scroll } from "../../kit/Scroll.tsx";
import { count, isOn } from "../../lib/words.ts";
import { crashed, errors, problems, show } from "./model.ts";

const HEAD = 20;
/** What the compiler has to say, and where a running app stopped. A click goes to the place. */
export function Problems(p: { x: number; y: number; w: number; h: number }) {
  const s = () => status(board()), name = () => boardOf(board())?.name ?? "";
  const title = () => {
    if (crashed()) return `The app on the ${name()} crashed.`;
    if (!errors().length) return count(problems().length, "warning");
    return `${count(errors().length, "error")}. ${isOn(s()) ? `The ${name()} still runs the last build that worked.` : "Nothing was sent to the board."}`;
  };
  return (
    <>
      <Part part="section" state={{ variant: "panel" }} height={HEAD} class="absolute flex-row items-center" style={{ insetL: p.x, insetT: p.y, width: p.w, paddingL: 6 }}><Label tone={errors().length ? "bad" : "warn"} width={p.w - 12}>{title()}</Label></Part>
      <Pane x={p.x} y={p.y + HEAD} w={p.w} h={p.h - HEAD}>{(w, h) => (
        <Scroll width={w()} height={h()} total={problems().length * ROW}>{(inner) => (
          <For each={problems()}>{(d, i) => <Row y={i() * ROW} width={inner()} icon={d.severity} on={false} label={`${d.file}:${d.line}  ${d.message}`} tip={d.message} press={() => show(d.file, d.line, d.column)} />}</For>
        )}</Scroll>
      )}</Pane>
    </>
  );
}
