declare module "@babel/core" {
  export type NodePath<_T = any> = any;
  export type PluginObj = any;
  export function transformAsync(code: string, options: unknown): Promise<{ code?: string | null } | null>;
}
declare module "@babel/plugin-transform-modules-commonjs";
declare module "@babel/preset-typescript";
declare module "babel-preset-solid";
declare module "opentype.js" { export type Font = any; export type Path = any; const opentype: { parse(bytes: ArrayBuffer): Font }; export default opentype; }
declare module "pocketjs/platforms/web/wasm-ops.js" { export function createWasmUi(wasm: ArrayBuffer, options: { width: number; height: number; rasterDensity: number }): Promise<any>; }
declare module "pocketjs/platforms/web/runtime-glyphs.js" { export const canvasRasterizer: (options: object) => unknown; export const installRuntimeGlyphs: (ops: unknown, options: object) => { flush(): void } | null; }
