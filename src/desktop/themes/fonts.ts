import { FACES, PIXEL_FACES, type Face, type TextRole } from "@pocketjs/framework/ui";

/** Never read: the compiler bakes a font slot when it finds a class that uses it. Slots 24 to 27 are named in project.json. */
export const BAKED = ["text-[11px]", "text-[11px] font-bold", "text-[13px]", "text-[13px] font-bold", "text-base font-bold"];

export const SMALL: Face = { slot: 24, size: 11, line: 14 }, SMALL_BOLD: Face = { slot: 25, size: 11, line: 14, bold: true };
export const LARGE: Face = { slot: 26, size: 13, line: 16 }, LARGE_BOLD: Face = { slot: 27, size: 13, line: 16, bold: true };
/** A bitmap face, one font pixel to a logical pixel: the desktop of 1998. */
export const PIXEL: Readonly<Record<TextRole, Face>> = PIXEL_FACES;
export const COMPACT: Readonly<Record<TextRole, Face>> = { body: SMALL, strong: SMALL_BOLD, title: SMALL_BOLD, caption: SMALL, mono: FACES.mono };
export const ROOMY: Readonly<Record<TextRole, Face>> = { body: { slot: 0, size: 12, line: 16 }, strong: { slot: 7, size: 12, line: 16, bold: true }, title: LARGE_BOLD, caption: SMALL, mono: FACES.mono };
