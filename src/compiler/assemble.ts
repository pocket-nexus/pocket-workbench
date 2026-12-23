/** An app without the framework in front of it. */
export interface Guest { facts: object; modules: Record<string, string> }
/** The script a board evaluates: its facts, the framework, then the app's modules, each under its own name. */
export function assemble(guest: Guest, framework: string): string {
  const text = (x: unknown) => JSON.stringify(x).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return `globalThis.__board=${text(guest.facts)};\n${framework}\n(function(){var M=globalThis.__pocketModules,C={},S=${text(guest.modules)};
function R(n){if(n.slice(0,2)!=="./")return M[n];n=n.slice(2);if(C[n])return C[n].exports;var m=C[n]={exports:{}};(globalThis.__evaluate||eval)("(function(require,module,exports){"+S[n]+"\\n})\\n//# sourceURL="+n)(R,m,m.exports);return m.exports}R("./main.tsx")})();\n`;
}
