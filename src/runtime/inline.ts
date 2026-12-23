// Stands in for a worker where a page has none (ThreeRT's native page): the same script on the page's own thread, with a
// global object of its own. Messages arrive at once and by reference. An endless loop cannot be stopped here.
type Listener = (e: { data: unknown }) => void;
const BOUND = ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "fetch"] as const;

export class InlineWorker {
  onmessage: Listener | null = null; onerror: ((e: { message: string }) => void) | null = null;
  private readonly heard: Listener[] = []; private live = true;
  constructor(script: string) {
    const page = globalThis as unknown as Record<string, unknown>, own = Object.create(globalThis) as Record<string, unknown>;
    // Defined, not assigned: some of the page's own (`self`) are accessors that refuse another object.
    const put = (name: string, value: unknown) => Object.defineProperty(own, name, { value, writable: true, configurable: true, enumerable: true });
    for (const n of BOUND) if (typeof page[n] === "function") put(n, (page[n] as (...a: unknown[]) => unknown).bind(globalThis));
    for (const n of ["performance", "crypto", "navigator", "location"]) put(n, page[n]); for (const n of ["document", "window", "ui", "frame", "__pak"]) put(n, undefined); // as in a new worker; ThreeRT's page has a `ui` of its own
    put("console", Object.assign(Object.create(console), { log: console.log.bind(console), warn: console.warn.bind(console), error: console.error.bind(console) }));
    put("process", { env: { NODE_ENV: "production" }, platform: "browser", versions: { node: "20.0.0" }, version: "v20.0.0", argv: [], cwd: () => "/", on() {}, emitWarning() {}, nextTick: (f: (...a: unknown[]) => void, ...a: unknown[]) => queueMicrotask(() => f(...a)) });
    put("postMessage", (data: unknown) => { if (this.live) this.onmessage?.({ data }); });
    put("addEventListener", (type: string, f: Listener) => { if (type === "message") this.heard.push(f); });
    for (const n of ["globalThis", "self", "global"]) put(n, own);
    // Direct eval inside a function whose parameters carry the names, so `globalThis` in the script is `own`.
    const evaluate = new Function("globalThis", "self", "global", "console", "process", "$", "return eval($)") as (...a: unknown[]) => unknown;
    const run = (code: string) => evaluate(own, own, own, own.console, own.process, code); put("__evaluate", run); run(script);
  }
  postMessage(data: unknown) { if (this.live) for (const f of this.heard) f({ data }); }
  terminate() { this.live = false; this.heard.length = 0; }
}
/** Starts workers from one script's text, or their stand-ins. */
export function spawner(script: string, inline = typeof Worker === "undefined"): () => Worker {
  if (inline) return () => new InlineWorker(script) as unknown as Worker;
  const url = URL.createObjectURL(new Blob([script], { type: "text/javascript" })); return () => new Worker(url);
}
