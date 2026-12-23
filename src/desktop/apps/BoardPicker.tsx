import { boards } from "../bench.ts";
import type { BoardId } from "../../contract.ts";
import type { IconName } from "../icon-names.ts";
import { Picker } from "../kit/Picker.tsx";

export const boardIcon = (id: BoardId) => `board-${id}` as IconName;
export const BoardPicker = (p: { value: BoardId; choose: (id: BoardId) => void; width?: number }) => (
  <Picker value={p.value} choices={boards().map((b) => ({ id: b.id, label: b.name, icon: boardIcon(b.id) }))} choose={p.choose} width={p.width ?? 136} tip="The board this window works with" style={{ marginR: 4 }} />
);
