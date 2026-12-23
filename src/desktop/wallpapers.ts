// Written by tools/icons/build.ts: do not edit.
import type { ThemeId } from "../contract.ts";

/** Pictures in logical pixels of the 1024 x 640 desktop; what lies outside of it is cut off. */
export interface Tile { src: string; x: number; y: number; width: number; height: number }
/** `color` fills the desktop where no picture lies, and before it is there. */
export interface Wallpaper { id: string; name: string; color: string; tiles: readonly Tile[] }
/** The first of each theme is its default. */
export const WALLPAPERS: Readonly<Record<ThemeId, readonly Wallpaper[]>> = {
  classic: [{ id: "teal", name: "None", color: "#008080", tiles: [] }, { id: "clouds", name: "Clouds", color: "#4488cc", tiles: [{ src: "art/wallpaper/clouds.png", x: 0, y: 0, width: 512, height: 512 }, { src: "art/wallpaper/clouds.png", x: 512, y: 0, width: 512, height: 512 }, { src: "art/wallpaper/clouds.png", x: 0, y: 512, width: 512, height: 512 }, { src: "art/wallpaper/clouds.png", x: 512, y: 512, width: 512, height: 512 }] }],
  luna: [{ id: "hill", name: "Summer hill", color: "#4f8fe0", tiles: [{ src: "art/wallpaper/hill-00.png", x: 0, y: 0, width: 512, height: 512 }, { src: "art/wallpaper/hill-10.png", x: 512, y: 0, width: 512, height: 512 }, { src: "art/wallpaper/hill-01.png", x: 0, y: 512, width: 512, height: 128 }, { src: "art/wallpaper/hill-11.png", x: 512, y: 512, width: 512, height: 128 }] }, { id: "blue", name: "None", color: "#004e98", tiles: [] }],
  aqua: [{ id: "waves", name: "Light waves", color: "#3f7fcb", tiles: [{ src: "art/wallpaper/waves-00.png", x: 0, y: 0, width: 512, height: 512 }, { src: "art/wallpaper/waves-10.png", x: 512, y: 0, width: 512, height: 512 }, { src: "art/wallpaper/waves-01.png", x: 0, y: 512, width: 512, height: 128 }, { src: "art/wallpaper/waves-11.png", x: 512, y: 512, width: 512, height: 128 }] }, { id: "graphite", name: "None", color: "#5d6f8c", tiles: [] }],
};
