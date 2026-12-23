#!/usr/bin/env bun
// Runs the bench without its 3D picture and takes screenshots.
//
//   bun tools/sim.ts <project> [--board <id>] --do "frames:30; tap:320,200; shot:out.png"
//   bun tools/sim.ts desktop --do "wait:500; click:40,40; shot:desk.png"          the laptop, with every board running
//
// Time is virtual: a step runs as fast as the guests answer. Steps:
//   frames:N        N display frames (1/60 s)
//   tap:X,Y         a touch of two frames              hold:X,Y,N   a touch of N frames
//   drag:X0,Y0,X1,Y1[,N]   a touch (or, on the laptop, the pressed mouse) moved over N frames (12)
//   press:NAME[,N]  a key of the board held N frames (2)
//   click:X,Y  dblclick:X,Y  rclick:X,Y  hover:X,Y  wheel:X,Y,DY     the laptop's mouse
//   type:TEXT       characters      key:NAME   Enter, Backspace, ArrowLeft, Control+s ...
//   shot:FILE[,X,Y,W,H]   a PNG of the screen, or of a part of it in logical pixels
//   on:BOARD        the following steps act on this board (on:laptop returns)
//   status          prints every board's state          log        prints what guests logged
//   bench:JSON      a message as if the desktop had sent it (DesktopToBench)
//   usb:JSON        what a real board on the cable is doing (Usb); its log line with "says"
//   show:BOARD[,devtools]   what the buttons of a board's card on the page do      theme:ID   the page's switch for the look
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";
import { BOARDS, board as boardOf } from "../src/boards.ts";
import { LAPTOP, type BoardId, type DesktopToBench, type ThemeId, type Usb } from "../src/contract.ts";
import { Hub, type UsbPort } from "../src/runtime/hub.ts";
import { compile, loadProject, projectIds, spawnDevice, wasm } from "./assets.ts";

const args = Bun.argv.slice(2), name = args[0], flag = (f: string) => { const i = args.indexOf(f); return i < 0 ? undefined : args[i + 1]; };
if (!name) { console.error("usage: bun tools/sim.ts <project|desktop> [--board id] --do \"steps\""); process.exit(2); }
const desktop = name === "desktop", ids = projectIds(), projects = ids.map(loadProject), store = new Map<string, string>();
for (const k of (flag("--keep") ?? "").split(";").filter(Boolean)) { const [a, b] = k.split("="); store.set("desktop", JSON.stringify({ ...JSON.parse(store.get("desktop") ?? "{}"), [a!]: b })); }
const own = desktop ? undefined : (flag("--board") as BoardId | undefined) ?? loadProject(name).boards[0]!;
const boards = desktop ? BOARDS.filter((b) => ids.includes(b.project)) : [boardOf(own!)], screens = new Map<string, Uint8Array>(), logs: string[] = []; let bad = false;
const usb: { status: Usb } & Omit<UsbPort, "status"> = { status: { state: "none" }, connect: async () => void logs.push("usb connect"), disconnect: async () => void logs.push("usb disconnect"), named: (id) => void logs.push(`usb name ${id}`), install: async (id, p) => void logs.push(`usb install ${p.id} on ${id}`) };
const hub = new Hub({
  usb,
  boards, projects, prebuilt: async () => undefined, spawn: spawnDevice, wasm: await wasm(), language: flag("--language") ?? "en", store: { get: (k) => store.get(k) ?? null, set: (k, v) => void (v === null ? store.delete(k) : store.set(k, v)) },
  desktop: desktop ? loadProject("desktop") : { js: "globalThis.frame=()=>{}", pak: new Uint8Array() },
  compile: async (p, b) => { const r = await compile(p, b); for (const d of r.diagnostics) { console.error(`${d.severity}: ${p.id}/${d.file}:${d.line}:${d.column} ${d.message}`); if (d.severity === "error" && !desktop) bad = true; } if (r.program && !args.includes("--quiet")) console.log(`built ${p.id} for ${b.target}: ${r.ms} ms, script ${r.program.js.length}, pak ${r.program.pak.length}`); return r; },
  picture: (id, px) => { if (px) screens.set(id, px.slice()); else screens.delete(id); }, look: (at) => logs.push(`look ${at}`), copy: (t) => logs.push(`copy ${JSON.stringify(t.slice(0, 80))}`), link: (u) => logs.push(`link ${u}`),
  changed: (s) => { if (s.state === "failed" || s.state === "hung") { bad = true; console.error(`${s.id} ${s.state}: ${s.error}`); } },
});
const fromDesktop = hub.fromDesktop.bind(hub); hub.fromDesktop = (m) => { if (args.includes("--messages")) console.log("desktop:", JSON.stringify(m).slice(0, 200)); return fromDesktop(m); };
const loop = setInterval(() => {}, 1000); let now = 0;
if (desktop) await hub.start(); else { await hub.run(own!, name); if (bad) process.exit(1); }
const live = () => [hub.laptop, ...[...hub.slots.values()].map((s) => s.device)].filter((d) => d && d.state !== "stopped");
async function frames(n: number) { for (let i = 0; i < n; i++) { now += 1000 / 60; hub.tick(now); const t = performance.now(); while (live().some((d) => (d as unknown as { asked: number }).asked) && performance.now() - t < 5000) await Bun.sleep(0); } }
const booted = performance.now(); while (live().some((d) => d!.state === "booting") && performance.now() - booted < 10000) await Bun.sleep(1);
let on: BoardId | "laptop" = desktop ? "laptop" : own!; const slot = () => hub.slots.get(on as BoardId)!, mouse = (x: number, y: number, b: number) => hub.laptop!.pointer(x, y, b);
for (const step of (flag("--do") ?? "frames:60; shot:/tmp/sim.png").split(/;\s*/).filter(Boolean)) {
  const at = step.indexOf(":"), verb = (at < 0 ? step : step.slice(0, at)).trim(), rest = at < 0 ? "" : step.slice(at + 1), v = rest.split(",").map(Number) as [number, number, number, number, number];
  switch (verb) {
    case "frames": await frames(v[0]); break;
    case "wait": await Bun.sleep(v[0]); await frames(2); break;
    case "tap": case "hold": slot().device!.touch(1, "down", v[0], v[1]); await frames(verb === "tap" ? 4 : v[2]); slot().device!.touch(1, "up", v[0], v[1]); await frames(3); break;
    case "drag": { const n = v[4] || 12, d = on === "laptop" ? undefined : slot().device!; if (d) d.touch(1, "down", v[0], v[1]); else { mouse(v[0], v[1], 0); await frames(1); mouse(v[0], v[1], 1); } await frames(1);
      for (let i = 1; i <= n; i++) { const x = v[0] + (v[2] - v[0]) * i / n, y = v[1] + (v[3] - v[1]) * i / n; if (d) d.touch(1, "move", x, y); else mouse(x, y, 1); await frames(1); } if (d) d.touch(1, "up", v[2], v[3]); else mouse(v[2], v[3], 0); await frames(3); break; }
    case "press": { const [n, k] = rest.split(","), key = slot().board.keys.find((x) => x.name === n!.trim()); if (!key) throw new Error(`${on} has no key ${n}`); hub.press(on as BoardId, key.bit, true); await frames(Number(k) || 2); hub.press(on as BoardId, key.bit, false); await frames(2); break; }
    case "click": case "rclick": case "dblclick": for (let i = 0; i < (verb === "dblclick" ? 2 : 1); i++) { mouse(v[0], v[1], 0); await frames(1); mouse(v[0], v[1], verb === "rclick" ? 2 : 1); await frames(2); mouse(v[0], v[1], 0); await frames(3); } break;
    case "hover": mouse(v[0], v[1], 0); await frames(3); break;
    case "wheel": mouse(v[0], v[1], 0); hub.laptop!.scroll(0, v[2]); await frames(3); break;
    case "type": for (const c of rest) { hub.laptop!.type({ kind: "commit", text: c }); await frames(1); } break;
    case "key": hub.laptop!.type({ kind: "key", key: rest, pressed: true, repeat: false }); await frames(1); hub.laptop!.type({ kind: "key", key: rest, pressed: false, repeat: false }); await frames(1); break;
    case "on": on = rest.trim() as BoardId; break;
    case "usb": { const { says, ...u } = JSON.parse(rest) as Usb & { says?: string }; usb.status = u; hub.usbChanged(); if (says) hub.usbLog(u.board!, says); await frames(3); break; }
    case "show": { const [id, app] = rest.split(","); hub.show(id!.trim() as BoardId, app ? "devtools" : "code"); await frames(20); break; }
    case "theme": hub.theme(rest.trim() as ThemeId); await frames(10); break;
    case "bench": await fromDesktop(JSON.parse(rest) as DesktopToBench); await frames(2); break;
    case "status": for (const s of hub.slots.values()) console.log(JSON.stringify(s.status)); console.log("laptop", hub.laptop?.state, "ms", hub.laptop?.ms.toFixed(2), "memory", hub.laptop?.memory); break;
    case "log": console.log(logs.splice(0).join("\n")); break;
    case "shot": { const [file, ...crop] = rest.split(","), px = screens.get(on), b = on === "laptop" ? LAPTOP : slot().board; if (!px) { console.error(`${on} shows nothing`); bad = true; break; } mkdirSync(dirname(file!) || ".", { recursive: true });
      let img = sharp(px, { raw: { width: b.width * b.density, height: b.height * b.density, channels: 4 } }); if (crop.length === 4) { const [x, y, w, h] = crop.map((n) => Math.round(Number(n) * b.density)) as [number, number, number, number]; img = img.extract({ left: x, top: y, width: w, height: h }); } await img.removeAlpha().png().toFile(file!); console.log("wrote", file); break; }
    default: throw new Error(`unknown step ${verb}`);
  }
}
clearInterval(loop); if (logs.length) console.log(logs.join("\n")); process.exit(bad ? 1 : 0);
