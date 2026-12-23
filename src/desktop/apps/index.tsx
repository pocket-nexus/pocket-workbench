import type { App } from "../windows.ts";
import { About } from "./About.tsx";
import { Appearance } from "./Appearance.tsx";
import { Code } from "./code/Code.tsx";
import { ConsoleApp } from "./ConsoleApp.tsx";
import { Devices } from "./Devices.tsx";
import { DevTools } from "./devtools/DevTools.tsx";
import { Explorer } from "./Explorer.tsx";
import { ScreenApp } from "./ScreenApp.tsx";

export const APPS: App[] = [
  { id: "code", title: "Code", icon: "editor", size: { w: 700, h: 500 }, min: { w: 400, h: 260 }, at: { x: 104, y: 14 }, view: Code },
  { id: "devtools", title: "DevTools", icon: "devtools", size: { w: 700, h: 440 }, min: { w: 440, h: 300 }, at: { x: 170, y: 50 }, view: DevTools },
  { id: "console", title: "Console", icon: "console", size: { w: 580, h: 250 }, min: { w: 440, h: 140 }, at: { x: 230, y: 320 }, view: ConsoleApp },
  { id: "screen", title: "Screen", icon: "screen", size: { w: 420, h: 340 }, min: { w: 260, h: 220 }, at: { x: 560, y: 60 }, view: ScreenApp },
  { id: "devices", title: "Device Manager", icon: "devices", size: { w: 600, h: 340 }, min: { w: 540, h: 310 }, at: { x: 200, y: 110 }, view: Devices },
  { id: "explorer", title: "Projects", icon: "folder", size: { w: 580, h: 350 }, min: { w: 380, h: 240 }, at: { x: 160, y: 120 }, view: Explorer },
  { id: "appearance", title: "Appearance", icon: "appearance", size: { w: 448, h: 340 }, min: { w: 448, h: 340 }, at: { x: 290, y: 90 }, fixed: true, view: Appearance },
  { id: "about", title: "Welcome", icon: "help", size: { w: 440, h: 286 }, min: { w: 440, h: 286 }, at: { x: 300, y: 130 }, fixed: true, view: About },
];
