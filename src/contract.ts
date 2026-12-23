// What the parts of the workbench say to each other. Three realms:
//
//   page          the three.js scene, the device list, the compiler's client (src/page)
//   device worker one per board and one for the laptop: PocketJS wasm + one guest (src/runtime/device.worker.ts)
//   compiler      one worker: TypeScript in, guest script and pak out (src/runtime/compiler.worker.ts)
//
// The laptop's desktop is a PocketJS application like any other. It reaches the page through `globalThis.__bench` (BenchBridge).

export type BoardId = "tab5" | "stopwatch" | "sticks3" | "atoms3" | "atoms3r" | "corep4x" | "mosaicox" | "d125";
export type ThemeId = "classic" | "luna" | "aqua";

/** A board on the bench. Sizes are those of its host contract in @pocketjs/targets. */
export interface Board {
  id: BoardId;
  name: string;
  maker: string;
  soc: string;
  /** host id: what `pocket build --target` takes */
  target: string;
  /** module of @pocketjs/targets */
  module: string;
  /** logical pixels */
  width: number;
  height: number;
  /** device pixels to a logical pixel */
  density: number;
  /** guest turns a second */
  hz: number;
  round?: boolean;
  touch: boolean;
  /** fingers its touch panel reports at once; 1 when left out */
  contacts?: number;
  /** physical keys and the PocketJS button bit each one sets. With `hold` the firmware reports a click (`bit`, on release) or a hold (`hold`, after half a second), each for one frame. */
  keys: { name: string; bit: number; hold?: number }[];
  /** the board runs AOT builds only: no JS engine on it */
  aotOnly?: boolean;
  /** application the board starts with */
  project: string;
}

/** One application's source, as the editor and the compiler see it. Paths are relative; `main.tsx` is the entry. */
export interface Project {
  id: string;
  title: string;
  /** boards it was drawn for; the first is the one it opens for */
  boards: BoardId[];
  files: Record<string, string>;
  /** what `app.fonts.slots` holds in pocket.host.config.ts. Faces: regular, bold, mono, and the named display, display-bold, pixel */
  fonts?: { slot: number; px: number; face: string; lineHeight?: number }[];
  /** names of images beside the source, without their pixels: `<Image src="cover.png">` */
  images?: string[];
  /** images.json: pixel format (rgba8, rgba4, rgb565, indexed8) and bilinear sampling of a picture */
  imageMeta?: Record<string, { format?: string; linear?: boolean }>;
  /** pak entries taken as they are (pak.json): key -> file */
  raw?: Record<string, string>;
}

// ---- compiler -------------------------------------------------------------
export interface CompileRequest { id: number; project: Project; board: BoardShape }
/** The facts of a board a build depends on. */
export interface BoardShape { target: string; density: number; hz: number; touch: boolean; contacts?: number; pointer?: boolean }
/** `line` and `column` start at 1; 0 when the place is not known. */
export interface Diagnostic { file: string; line: number; column: number; message: string; severity: "error" | "warning" }
export interface Program {
  /** a classic script: installs globalThis.frame when evaluated */
  js: string;
  pak: Uint8Array;
}
export interface CompileResult { id: number; ok: boolean; ms: number; program?: Program; diagnostics: Diagnostic[] }

// ---- device worker --------------------------------------------------------
export interface Contact { surface: 0; id: number; x: number; y: number; cancelled: boolean }
export type TextEvent =
  | { kind: "key"; key: string; pressed: boolean; repeat: boolean }
  | { kind: "commit"; text: string }
  | { kind: "composition"; text: string; selectionStart: number; selectionEnd: number }
  | { kind: "compositionEnd" };
/** Facts of one guest turn (programs/web/wasm/src/browser.rs web_advance). */
export interface Facts { buttons: number; contacts?: Contact[]; pointer?: { surface: 0; x: number; y: number; buttons: number }; scroll?: [number, number]; text?: TextEvent[] }

export type ToDevice =
  | { t: "boot"; wasm: ArrayBuffer; program: Program; width: number; height: number; density: number; hz: number; host: string;
      /** the laptop: gets `globalThis.__bench` */ bench?: boolean;
      /** DevTools seek: play this tape without drawing up to `pauseAt`, then pause */ replay?: { tape: unknown; pauseAt: number } }
  /** run `turns` guest turns, then answer with `turn` */
  | { t: "turn"; facts: Facts; turns: number }
  /** a pixel buffer handed back for the next `turn` */
  | { t: "buffer"; buffer: ArrayBuffer }
  /** a DevTools line for the guest */
  | { t: "dev"; line: string }
  /** a DevTools panel is attached (the guest then sends its tree) */
  | { t: "listen"; on: boolean }
  /** page -> desktop */
  | { t: "bench"; message: BenchToDesktop }
  | { t: "preview"; id: BoardId; width: number; height: number; rgba: ArrayBuffer }
  /** send the picture again with the next turn, also when nothing changed */
  | { t: "redraw" };
export type FromDevice =
  | { t: "ready"; ms: number }
  /** `pixels` is absent when nothing changed. RGBA, width*density x height*density, top row first. */
  | { t: "turn"; pixels?: ArrayBuffer; ms: number; frame: number; cursor?: string; memory: number }
  | { t: "dev"; line: string }
  | { t: "log"; level: "log" | "warn" | "error"; text: string; frame: number }
  | { t: "failed"; phase: "boot" | "frame"; message: string }
  | { t: "bench"; message: DesktopToBench };

// ---- desktop <-> page -----------------------------------------------------
export type DeviceState = "off" | "booting" | "running" | "paused" | "building" | "failed" | "hung";
export interface DeviceStatus { id: BoardId; state: DeviceState; project: string; /** guest turns in the last second */ fps: number; /** cost of a turn, milliseconds */ ms: number; memory: number; frame: number; error?: string }

export type DesktopToBench =
  | { t: "hello" }
  /** the desktop debugs this board: DevTools lines and previews are its */
  | { t: "select"; id: BoardId | null }
  /** answered with `project` */
  | { t: "open"; project: string }
  /** keeps the text for this visit (localStorage), answered with `saved` */
  | { t: "save"; project: string; path: string; text: string }
  /** the shipped text again, answered with `project` */
  | { t: "revert"; project: string }
  /** compile the project and start it on the board, answered with `built`. With `usb` the build also goes to the board on the cable */
  | { t: "run"; id: BoardId; project: string; usb?: boolean }
  /** a real board: ask the visitor for its port, say which board it is, let it go */
  | { t: "usb"; do: "connect" | "disconnect" } | { t: "usb"; do: "name"; id: BoardId }
  /** the page shows the laptop's screen alone */
  | { t: "full" }
  | { t: "power"; id: BoardId; on: boolean }
  | { t: "reboot"; id: BoardId }
  /** a line of the DevTools protocol (docs/DEVTOOLS.md) for the selected board: pause, resume, step, getTree, inspect, eval, dumpTape, seek, replay */
  | { t: "dev"; id: BoardId; line: string }
  /** live picture of a board through takePreview(), as often as the desktop keeps up. `pixels`: how wide it is drawn; the picture is at least as fine */
  | { t: "watch"; id: BoardId; on: boolean; pixels?: number }
  /** a finger on a board's screen, in its logical pixels */
  | { t: "touch"; id: BoardId; phase: "down" | "move" | "up" | "cancel"; x: number; y: number }
  /** the camera goes to a board, or back to the laptop / the whole bench */
  | { t: "look"; at: BoardId | "laptop" | "bench" }
  /** a physical key of a board */
  | { t: "press"; id: BoardId; bit: number; down: boolean }
  | { t: "copy"; text: string }
  | { t: "link"; url: string }
  | { t: "keep"; key: string; value: string };
export type BenchToDesktop =
  | { t: "welcome"; boards: Board[]; projects: Omit<Project, "files">[]; kept: Record<string, string>; language: string }
  | { t: "status"; devices: DeviceStatus[] }
  | { t: "project"; project: Project; edited: string[] }
  | { t: "saved"; project: string; path: string }
  | { t: "built"; id: BoardId; project: string; ok: boolean; ms: number; bytes: number; diagnostics: Diagnostic[] }
  | { t: "dev"; id: BoardId; line: string }
  | { t: "log"; id: BoardId; level: "log" | "warn" | "error"; text: string; frame: number; /** from the board on the cable */ usb?: boolean }
  | { t: "usb"; usb: Usb }
  /** chosen on the page */
  | { t: "theme"; theme: ThemeId }
  /** the visitor asked for this board's source (Code) or its insides (DevTools) */
  | { t: "show"; id: BoardId; app: "code" | "devtools" };

/** A real board on a USB cable, as the page's flasher sees it (src/device/flasher.ts). */
export interface Usb {
  /** none: not connected. which: found, but its chip is on more than one board. ready: connected, `project` runs on it if it is set */
  state: "none" | "asking" | "checking" | "which" | "ready" | "writing" | "failed";
  /** why this browser cannot do it */ cannot?: string;
  chip?: string; board?: BoardId; /** what it may be */ boards?: BoardId[];
  /** the version of PocketJS's runtime on it; without one the next Run replaces its firmware */ runtime?: string;
  project?: string; step?: "connect" | "check" | "runtime" | "app" | "start"; /** 0 to 1 within the step */ part?: number;
  error?: string;
}
/** Boards whose app a browser can write: an Espressif chip, and a JavaScript engine on it. */
export const FLASHABLE: readonly BoardId[] = ["tab5", "stopwatch", "sticks3", "corep4x"];

/** `globalThis.__bench` in the laptop's guest. Poll once a frame. */
export interface BenchBridge {
  send(message: DesktopToBench): void;
  /** the next message, or undefined */
  receive(): BenchToDesktop | undefined;
  /** a watched board's newest picture, RGBA; undefined when it has not changed since the last call */
  takePreview(id: BoardId): { width: number; height: number; rgba: Uint8Array } | undefined;
}
/** The desktop's own screen. */
export const LAPTOP = { target: "workbench-laptop", width: 1024, height: 640, density: 2, hz: 60, touch: false, pointer: true } as const;
