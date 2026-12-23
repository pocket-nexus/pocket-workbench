import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { colorsIn, Syntax, tokenize, type Line, type TokenKind } from "../../src/desktop/code/tokens.ts";
import { ROOT } from "../../tools/paths.ts";

const sources = [join(ROOT, "apps"), join(ROOT, "src/desktop/code")].flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).map((f) => join(dir, f)));
/** "keyword:const text:x" of a line. */
const read = (text: string, state = "o") => { const line = tokenize(text, state); return line.tokens.map((t) => `${t.kind}:${text.slice(t.start, t.end)}`).join(" "); };
const kindOf = (text: string, part: string, state = "o"): TokenKind | undefined => { const at = text.indexOf(part); return tokenize(text, state).tokens.find((t) => t.start <= at && t.end > at)?.kind; };
const whole = (lines: string[], jsx = true) => { let state = "o"; return lines.map((l) => { const r = tokenize(l, state, jsx); state = r.end; return r; }); };

describe("tokenize", () => {
  test("statements", () => {
    expect(read("const [target, setTarget] = createSignal(22);")).toBe("keyword:const punctuation:[ text:target punctuation:, text:setTarget punctuation:] punctuation:= call:createSignal punctuation:( number:22 punctuation:);");
    expect(read("x = 0.16e-3 + .5 - 0xff // rest")).toBe("text:x punctuation:= number:0.16e-3 punctuation:+ number:.5 punctuation:- number:0xff comment:// rest");
    expect(read(`import type { Board } from "./contract.ts";`)).toBe(`keyword:import keyword:type punctuation:{ text:Board punctuation:} keyword:from string:"./contract.ts" punctuation:;`);
  });
  test("words that are only sometimes keywords", () => {
    expect(kindOf("const from = 1", "from")).toBe("text"); expect(kindOf("move({ from, to })", "from")).toBe("text"); expect(kindOf("a.default.type", "default")).toBe("text");
    expect(kindOf("for (const x of items)", "of ")).toBe("keyword"); expect(kindOf(`{ type: "a" }`, "type")).toBe("text"); expect(kindOf("x as const", "as")).toBe("keyword"); expect(kindOf("async () => 1", "async")).toBe("keyword");
  });
  test("types", () => {
    expect(kindOf("(p: { x: number; k: string }) => 1", "number")).toBe("type"); expect(kindOf("let s: State;", "State")).toBe("type"); expect(kindOf("createSignal<Player | null>(null)", "Player")).toBe("type");
    expect(kindOf("createSignal<Player | null>(null)", "createSignal")).toBe("call"); expect(kindOf("interface Props extends Base {", "Base")).toBe("type"); expect(kindOf("bgColor: ACCENT", "ACCENT")).toBe("text"); expect(kindOf("new Map()", "Map")).toBe("type");
  });
  test("strings, templates and what is in them", () => {
    expect(read("`${target()}°`")).toBe("string:` punctuation:${ call:target punctuation:()} string:°`");
    expect(read("`a ${b ? `c ${d}` : {}} e`")).toBe("string:`a  punctuation:${ text:b punctuation:? string:`c  punctuation:${ text:d punctuation:} string:` punctuation:: punctuation:{}} string: e`");
    expect(tokenize("const s = `one", "o").end).toBe("o `"); expect(read("two` + 1", "o `")).toBe("string:two` punctuation:+ number:1");
    expect(read(String.raw`"a \" b" + 'c'`)).toBe(String.raw`string:"a \" b" punctuation:+ string:'c'`);
  });
  test("a slash divides after a value and starts a pattern elsewhere", () => {
    expect(read("(a - 14) / 16 / 2")).not.toContain("string"); expect(kindOf("x = /[/]\\w+/g.test(y)", "/[/]")).toBe("string"); expect(kindOf("return /a b/", "/a")).toBe("string");
  });
  test("comments over lines", () => {
    expect(tokenize("a /* b", "o").end).toBe("v *"); expect(read("c */ d", "v *")).toBe("comment:c */ text:d");
    expect(read("{/* note */}", "o >View")).toBe("punctuation:{ comment:/* note */ punctuation:}");
  });
  test("JSX", () => {
    expect(read(`<Text class="text-sm" style={{ insetL: p.x }}>{p.k} is</Text>`)).toBe(`punctuation:< tag:Text attribute:class punctuation:= string:"text-sm" attribute:style punctuation:={{ text:insetL punctuation:: text:p punctuation:. text:x punctuation:}}>{ text:p punctuation:. text:k punctuation:} text: is punctuation:</ tag:Text punctuation:>`);
    expect(tokenize("  return ( <View", "o").end).toBe("o <View"); expect(tokenize("<View>", "o").end).toBe("o >View"); expect(tokenize("<View />", "o").end).toBe("v");
    expect(tokenize("<><View></View></>", "o").end).toBe("v"); expect(tokenize("a < b && c > d", "o").end).toBe("v"); expect(read("const id = <T,>(x: T) => x")).not.toContain("tag:");
    expect(tokenize("<View onPress={() => a > 1}", "o").end).toBe("o <View"); expect(tokenize("const m = new Map<string, number>()", "o").end).toBe("v");
  });
  test("a tag that is being typed does not swallow the next one", () => expect(tokenize("<Te <View>", "o").end).toBe("o >Te >View"));
  test("an element left open does not colour the rest of the file", () => expect(tokenize("<View><Text></View>;", "o").end).toBe("o"));
});

describe("sources", () => {
  for (const file of sources) test(file.slice(ROOT.length + 1), () => {
    const lines = readFileSync(file, "utf8").split("\n"), read = whole(lines, file.endsWith("x"));
    expect(read.at(-1)!.end.slice(1)).toBe("");
    read.forEach((line, i) => { let at = 0; for (const t of line.tokens) { expect(t.start).toBeGreaterThanOrEqual(at); expect(t.end).toBeGreaterThan(t.start); expect(lines[i]!.slice(at, t.start).trim()).toBe(""); at = t.end; } expect(lines[i]!.slice(at).trim()).toBe(""); });
  });
});

describe("Syntax", () => {
  const start = readFileSync(join(ROOT, "apps/thermostat/App.tsx"), "utf8").split("\n"), plain = (l: Line) => ({ tokens: l.tokens, end: l.end });
  test.each([1, 2, 3, 4, 5, 6, 7, 8])("stays equal to a fresh reading through random edits %d", (first) => {
    let seed = first; const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n; const lines = [...start], syntax = new Syntax(lines, "tsx"), pieces = ["`", "/*", "*/", "<View>", "</View>", "{", "}", "\"", "x", "//", ">", "/>", "<Text"];
    for (let n = 0; n < 600; n++) {
      const line = random(lines.length), removed = Math.min(random(3), lines.length - line), text = lines[line]!, col = random(text.length + 1), added = random(4) === 0 ? [] : random(3) ? [text.slice(0, col) + pieces[random(pieces.length)] + text.slice(col)] : [text.slice(0, col), text.slice(col)];
      if (lines.length - removed + added.length < 2) continue;
      lines.splice(line, removed, ...added); syntax.change(line, removed, added.length);
      if (random(3)) { const at = random(lines.length); expect(plain(syntax.line(at))).toEqual(whole(lines.slice(0, at + 1)).at(-1)!); }
      if (lines.length < 20) { const at = random(lines.length); lines.splice(at, 0, ...start); syntax.change(at, 0, start.length); }
    }
    whole(lines).forEach((l, i) => expect(plain(syntax.line(i))).toEqual(l));
  });
  test("an edit costs one line", () => {
    const lines = Array.from({ length: 5000 }, (_, i) => start[i % start.length]!), syntax = new Syntax(lines, "tsx"); syntax.line(4999); let read = 0; const own = syntax.read.bind(syntax); syntax.read = (t, s) => { read++; return own(t, s); };
    lines[10] += " "; syntax.change(10, 1, 1); syntax.line(4999); expect(read).toBe(1);
    lines.splice(20, 1, "", lines[20]!); syntax.change(20, 1, 2); syntax.line(5000); expect(read).toBe(3);
  });
  test("knows whether an element has its closing tag", () => {
    const at = (text: string) => { const lines = text.replace("|", "").split("\n"), line = text.split("\n").findIndex((l) => l.includes("|")); return new Syntax(lines, "tsx").closed(line, text.split("\n")[line]!.indexOf("|")); };
    expect(at("<View>|")).toBe(false); expect(at("<View>|</View>")).toBe(true); expect(at("(<View>\n<View>|\n</View>)")).toBe(false); expect(at("(<View>\n<View>|</View>\n</View>)")).toBe(true);
    expect(at("<View><Text>|</View>")).toBe(false); expect(at("<View>{a && <Text>|}</View>")).toBe(false); expect(at("<View>{a && <Text>|<B/></Text>}</View>")).toBe(true);
  });
});

test("colorsIn", () => {
  const find = (text: string) => colorsIn(text, tokenize(text, "o").tokens).map((c) => c.hex);
  expect(find(`const ACCENT = "#3fd0e8"; // #ffffff`)).toEqual(["#3fd0e8"]); expect(find(`<View class="from-[#1d1833] to-[#08070d80]">`)).toEqual(["#1d1833", "#08070d80"]); expect(find(`"#12345" + "#abcdefg" + "#abc"`)).toEqual(["#abc"]);
});
