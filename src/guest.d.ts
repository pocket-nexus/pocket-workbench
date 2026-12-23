/// <reference path="../node_modules/@pocketjs/framework/framework/src/jsx.d.ts" />
// Globals of a guest: a JavaScript engine without a DOM.
declare const console: { log(...args: unknown[]): void; warn(...args: unknown[]): void; error(...args: unknown[]): void };
declare function queueMicrotask(callback: () => void): void;
