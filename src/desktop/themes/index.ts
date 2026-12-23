import type { ThemeId } from "../../contract.ts";
import { AQUA } from "./aqua.ts";
import { CLASSIC } from "./classic.ts";
import { look, setLook, type Look } from "./look.ts";
import { LUNA } from "./luna.ts";

export const LOOKS: readonly Look[] = [CLASSIC, LUNA, AQUA];
export const lookOf = (id: string | undefined) => LOOKS.find((l) => l.id === id);
/** Before anything is drawn. */
setLook(LUNA);
export function applyLook(id: ThemeId): Look { const before = look(); setLook(lookOf(id) ?? LUNA); return before; }
