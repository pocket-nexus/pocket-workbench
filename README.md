# PocketJS Workbench

Eight development boards on a 3D workbench. Every screen runs a real [PocketJS](https://pocketjs.dev) app: touch it, press
the board's keys, or walk over to the laptop, change the app's code and see the board restart with it.

**[workbench.pocketjs.dev](https://workbench.pocketjs.dev)** · [Open in ThreeRT](threert://github.com/pocket-nexus/pocket-workbench)

![The workbench: a laptop, eight boards on wooden stands, a microscope and tools](docs/bench.webp)

## What runs there

| Board | Chip | Screen | App |
| --- | --- | --- | --- |
| M5Stack Tab5 | ESP32-P4 | 1280 × 720, touch | Thermostat |
| M5Stack StopWatch | ESP32-S3 | 466 × 466 round, touch, two keys | Stopwatch |
| M5Stack StickS3 | ESP32-S3 | 135 × 240, two keys | Focus timer |
| M5Stack AtomS3 | ESP32-S3 | 128 × 128, one key | Dice |
| M5Stack AtomS3R | ESP32-S3 | 128 × 128, one key | Pocket pet |
| M5Stack CoreP4X | ESP32-P4 | 480 × 480, touch | Record player |
| SiFli MosaicoX | SF32LB57 | 480 × 480, touch, one key | Blocks |
| ArtInChip D125 Demo 132 | D125 | 1024 × 600, touch | Pump station |

Screen size, density, frame rate, touch contacts and keys are those of each board's target in
[`@pocketjs/targets`](https://www.npmjs.com/package/@pocketjs/targets); a test compares them. Each board is one worker
with PocketJS's WebAssembly runtime; the browser's JavaScript engine takes the place of QuickJS.

What a browser cannot show: a board's speed (yours is faster), its colours, and its sensors, radio and sound. The AtomS3
target takes only apps that MicroTS compiles to native code, because QuickJS does not fit its memory; here both run as JavaScript.

## The laptop

Its desktop is a PocketJS app too. The bar above it switches between three looks (98, XP and Aqua) and shows the desktop
in full screen, without the laptop round it. "Edit its code" on a board, or a click on the laptop after you looked at a
board, opens that board's code with the board beside it.

![The laptop's desktop: an app's code, and the board that runs it in a window beside it](docs/laptop.webp)

The desktop has

- **Code**: an editor for every app's files. **Run** (Ctrl+S) builds the project in the browser and restarts the board.
  An app with an error does not replace the one that runs.
- **Simulator**: a board in a window of its own. The mouse is a finger on its screen, and its keys are below.
- **DevTools**: the running app's tree with styles and layout, a time line that goes back frame by frame, frame times,
  and a console that evaluates in the app.
- **USB Board**: connects a [real board](#real-boards), and Run writes to it.
- **Console**, **Device Manager**, and **Appearance** for wallpapers.

Edits stay in your browser. **Revert** returns to the original.

## Real boards

The Tab5, CoreP4X, StopWatch and StickS3 also take an app from the page over Web Serial (Chrome or Edge on a computer).
Each has one generic runtime (`firmware/`): the board's target from `@pocketjs/targets`, which runs the bundle in a flash
partition of its own, checked by its hash and read in place. The flasher (`src/device/`) writes the runtime once, and after
that the 256 KiB pieces of the app that changed. The board's former firmware is overwritten; its NVS partition is kept.
An empty or damaged partition, or an app that stops the board twice while it starts, gives a screen that says so.

`bun tools/firmware.ts [board...]` builds the runtimes into `.build/firmware/`. It needs ESP-IDF 6.0, and Espressif's Rust
toolchain for the ESP32-S3. `firmware/firmware.lock.json` pins their SHA-256, and `bun run build` adds those that match.
`bun tools/firmware.ts --qemu && bun tools/firmware-qemu.ts` writes a runtime and an app to QEMU's ESP32-S3 with the same
flasher and starts them. QEMU has no ESP32-P4. None of the four has been written on real hardware yet.

## Working on it

```sh
bun install
bun run build     # the site in dist/
bun run serve     # http://localhost:4173
bun run typecheck
bun run test
```

`bun tools/sim.ts <project|desktop> --do "tap:320,200; frames:30; shot:out.png"` runs an app, or the desktop with all
boards, without the 3D picture and takes screenshots.

| Folder | |
| --- | --- |
| `apps/` | One PocketJS project for each board |
| `src/desktop/` | The laptop's desktop: windows, themes, editor, DevTools |
| `src/runtime/` | Boards as workers, and the hub that connects them to the laptop |
| `src/compiler/` | PocketJS's compiler for the browser, tested against the official build frame by frame |
| `src/device/`, `firmware/` | Real boards: the flasher and the runtimes it writes |
| `src/scene/`, `src/page/` | The bench in three.js (WebGPU, or WebGL 2 where there is none) and the page |
| `tools/scene/` | Models, and the path tracer that makes the light maps |
| `tools/icons/` | The three icon sets, drawn in code |

Useful addresses: `?board=tab5` opens a board, `?webgl` uses WebGL, `?inline` runs everything on one thread, as ThreeRT does.

`bun tools/threert.ts <checkout of ThreeRT>` packages a build for the [ThreeRT](https://github.com/meshy-dev/ThreeRT) app.
A ThreeRT binary you build yourself on macOS needs the `com.apple.security.cs.allow-jit` entitlement, which the released app
has: without it all JavaScript and WebAssembly is interpreted, and the boards miss their frame rate.
`bunx wrangler deploy` publishes `dist/`. All that `index.html` loads lies in one folder named after its content (`dist/v/<hash>/`),
so a page never mixes the files of two versions while a deployment spreads.

## Licence

MIT. Models, fonts and textures of others are listed in [NOTICE.md](NOTICE.md).
