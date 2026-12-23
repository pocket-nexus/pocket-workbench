import { describe, expect, test } from "bun:test";
import { Buffer, type Motion, type Pos } from "../../src/desktop/code/buffer.ts";

/** A text with its caret as "|", or its selection from "<<" to ">>" (caret at the end). */
function open(marked: string, file = "App.tsx"): Buffer {
  const find = (text: string, mark: string): Pos => { const left = text.slice(0, text.indexOf(mark)).split("\n"); return { line: left.length - 1, col: left.at(-1)!.length }; };
  if (marked.includes("<<")) { const from = find(marked, "<<"), rest = marked.replace("<<", ""), to = find(rest, ">>"), b = new Buffer(file, rest.replace(">>", "")); b.select(from, to); return b; }
  const b = new Buffer(file, marked.replace("|", "")); b.select(find(marked, "|")); return b;
}
function show(b: Buffer): string {
  const lines = [...b.lines], put = (p: Pos, mark: string) => { lines[p.line] = lines[p.line]!.slice(0, p.col) + mark + lines[p.line]!.slice(p.col); };
  if (b.selected) { put(b.to, ">>"); put(b.from, "<<"); } else put(b.head, "|"); return lines.join("\n");
}
const after = (marked: string, work: (b: Buffer) => void, file?: string) => { const b = open(marked, file); work(b); return show(b); };
const type = (text: string) => (b: Buffer) => { for (const c of text) b.type(c); };
const move = (motion: Motion, extend = false, count = 1) => (b: Buffer) => b.move(motion, extend, count);

describe("caret", () => {
  test("remembers its column over short lines", () => { const b = open("long line|\nab\nlong line"); b.move("down"); expect(show(b)).toBe("long line\nab|\nlong line"); b.move("down"); expect(show(b)).toBe("long line\nab\nlong line|"); });
  test("goes to the ends from the first and last line", () => { expect(after("a|b\ncd", move("up"))).toBe("|ab\ncd"); expect(after("ab\nc|d", move("down"))).toBe("ab\ncd|"); });
  test("words", () => {
    expect(after("  insetL: p.x|", move("wordLeft"))).toBe("  insetL: p.|x"); expect(after("  insetL: |p.x", move("wordLeft"))).toBe("  insetL|: p.x"); expect(after("  |insetL: p", move("wordLeft"))).toBe("|  insetL: p"); expect(after("a\n|b", move("wordLeft"))).toBe("a|\nb");
    expect(after("| foo(bar)", move("wordRight"))).toBe(" foo|(bar)"); expect(after("foo|\n  bar", move("wordRight"))).toBe("foo\n|  bar");
  });
  test("home goes to the first character, then to the margin", () => { expect(after("  ab|c", move("home"))).toBe("  |abc"); expect(after("  |abc", move("home"))).toBe("|  abc"); });
  test("a selection collapses to the side of the arrow", () => { expect(after("a<<bc>>d", move("left"))).toBe("a|bcd"); expect(after("a<<bc>>d", move("right"))).toBe("abc|d"); });
  test("does not split an emoji", () => { expect(after("a😀|b", move("left"))).toBe("a|😀b"); expect(after("a😀|b", (b) => b.erase(false))).toBe("a|b"); expect(after("a|😀b", move("right", true))).toBe("a<<😀>>b"); });
  test("wordAt", () => {
    const b = new Buffer("a.ts", "foo(bar)  x"), word = (col: number, caret = false) => b.slice(b.wordAt({ line: 0, col }, caret));
    expect([word(1), word(3), word(3, true), word(9), word(11)]).toEqual(["foo", "(", "foo", "  ", "x"]);
  });
});

describe("typing", () => {
  test("brackets bring their partner only where there is room", () => {
    expect(after("foo|", type("("))).toBe("foo(|)"); expect(after("|foo", type("("))).toBe("(|foo"); expect(after("foo(|)", type("["))).toBe("foo([|])"); expect(after("// a |", type("("))).toBe("// a (|");
    expect(after("const s = `$|`", type("{"))).toBe("const s = `${|}`");
  });
  test("typing the partner steps over it, but only over one the editor put there", () => {
    expect(after("foo|", type("(a)"))).toBe("foo(a)|"); expect(after("foo(a|)", type(")"))).toBe("foo(a)|)"); expect(after("|", type(`("a")`))).toBe(`("a")|`); expect(after("|", type("[{a}]"))).toBe("[{a}]|");
    expect(after("|", (b) => { type("(ab")(b); b.move("left"); b.move("right"); b.type(")"); })).toBe("(ab)|"); expect(after("|\nx", (b) => { type("(a")(b); b.move("down"); b.move("up"); b.type(")"); })).toBe("(a|)\nx".replace("|)", ")|)"));
  });
  test("quotes", () => {
    expect(after("x = |", type(`"`))).toBe(`x = "|"`); expect(after("don|", type("'"))).toBe("don'|"); expect(after(`x = "a|"`, type("'"))).toBe(`x = "a'|"`); expect(after("<Text>it |</Text>", type("'"))).toBe("<Text>it '|</Text>"); expect(after("<View class=|", type(`"p-2"`))).toBe(`<View class="p-2"|`);
    expect(after("// it |", type(`"`))).toBe(`// it "|`);
  });
  test("a bracket or quote around a selection", () => { expect(after("a <<bc>> d", type("("))).toBe("a (<<bc>>) d"); expect(after("<<a\nb>>", type("`"))).toBe("`<<a\nb>>`"); expect(after("a <<bc>>", type("x"))).toBe("a x|"); });
  test("backspace takes an empty pair", () => { expect(after("foo(|)", (b) => b.erase(false))).toBe("foo|"); expect(after("foo(a|)", (b) => b.erase(false))).toBe("foo(|)"); });
  test("a closing bracket lines up with its partner", () => expect(after("  if (a) {\n    b\n    |", type("}"))).toBe("  if (a) {\n    b\n  }|"));
  test("a tag closes itself unless it is closed", () => {
    expect(after("<View|", type(">"))).toBe("<View>|</View>"); expect(after("<View class=\"a\"|", type(">"))).toBe("<View class=\"a\">|</View>"); expect(after("<View|</View>", type(">"))).toBe("<View>|</View>"); expect(after("<View /|", type(">"))).toBe("<View />|"); expect(after("a |", type("=> b > c"))).toBe("a => b > c|");
    expect(after("<View>\n  <Text|\n</View>", type(">"))).toBe("<View>\n  <Text>|</Text>\n</View>"); expect(after("<View onPress={() =|}", type(">"))).toBe("<View onPress={() =>|}"); expect(after("createSignal<number|", type(">"))).toBe("createSignal<number>|");
  });
  test("</ finishes itself", () => { expect(after("<View>\n<|", type("/"))).toBe("<View>\n</View>|"); expect(after("a <|", type("/"))).toBe("a </|"); });
});

describe("new line", () => {
  const enter = (b: Buffer) => b.newline();
  test("keeps the indentation and goes deeper after an opening", () => {
    expect(after("  a|", enter)).toBe("  a\n  |"); expect(after("  f(() => {|", enter)).toBe("  f(() => {\n    |"); expect(after("  <View>|", enter)).toBe("  <View>\n    |"); expect(after("  <View class=\"a\"|", enter)).toBe("  <View class=\"a\"\n    |"); expect(after("  <Text>a</Text>|", enter)).toBe("  <Text>a</Text>\n  |"); expect(after("const f = () =>|", enter)).toBe("const f = () =>\n  |");
  });
  test("opens a pair", () => { expect(after("  {|}", enter)).toBe("  {\n    |\n  }"); expect(after("  <View>|</View>", enter)).toBe("  <View>\n    |\n  </View>"); expect(after("f(|)", enter)).toBe("f(\n  |\n)"); });
  test("leaves no spaces behind", () => { expect(after("  a |b", enter)).toBe("  a\n  |b"); expect(after("a\n  |", enter)).toBe("a\n\n  |"); });
  test("a template keeps what it holds", () => expect(after("const s = `a |b`", enter)).toBe("const s = `a \n|b`"));
});

describe("lines", () => {
  test("indent and outdent", () => {
    expect(after("<<a\n\n  b>>", (b) => b.indent())).toBe("  <<a\n\n    b>>".replace("  <<a", "<<  a")); expect(after("<<    a\n b>>", (b) => b.outdent())).toBe("<<  a\nb>>"); expect(after("a|", (b) => b.indent())).toBe("a |"); expect(after("    a|", (b) => b.outdent())).toBe("  a|");
    expect(after("<<a\n>>b", (b) => b.indent())).toBe("<<  a\n>>b");
  });
  test("move", () => { expect(after("a\n<<b\nc>>\nd", (b) => b.moveLines(true))).toBe("a\nd\n<<b\nc>>"); expect(after("a\nb|\nc", (b) => b.moveLines(false))).toBe("b|\na\nc"); expect(after("a|\nb", (b) => b.moveLines(false))).toBe("a|\nb"); });
  test("duplicate", () => { expect(after("a|\nb", (b) => b.duplicateLines(true))).toBe("a\na|\nb"); expect(after("a|\nb", (b) => b.duplicateLines(false))).toBe("a|\na\nb"); });
  test("delete", () => { expect(after("a\nb|\nc", (b) => b.deleteLines())).toBe("a\nc|"); expect(after("a\nb|", (b) => b.deleteLines())).toBe("a|"); expect(after("a|", (b) => b.deleteLines())).toBe("|"); });
  test("comments", () => {
    const toggle = (b: Buffer) => b.toggleComment();
    expect(after("  a|", toggle)).toBe("  // a|"); expect(after("  // a|", toggle)).toBe("  a|"); expect(after("<<  a\n\n    b>>", toggle)).toBe("<<  // a\n\n  //   b>>");
    expect(after("<View>\n  <Text>a</Text>|\n</View>", toggle)).toBe("<View>\n  {/* <Text>a</Text>| */}\n</View>"); expect(after("<View>\n  {/* <Text>a</Text>| */}\n</View>", toggle)).toBe("<View>\n  <Text>a</Text>|\n</View>");
  });
});

describe("undo", () => {
  test("a word at a time", () => { const b = open("|"); type("let ab = 1")(b); const seen = []; while (b.undo()) seen.push(b.text()); expect(seen).toEqual(["let ab = ", "let ab ", "let ", ""]); while (b.redo()); expect(show(b)).toBe("let ab = 1|"); });
  test("a move of the caret starts a new step", () => { const b = open("|"); type("ab")(b); b.move("left"); type("c")(b); b.undo(); expect(show(b)).toBe("a|b"); });
  test("brings the selection back", () => { const b = open("a<<bc\nd>>e"); b.type("x"); expect(show(b)).toBe("ax|e"); b.undo(); expect(show(b)).toBe("a<<bc\nd>>e"); });
  test("a dragged number is one step", () => { const b = open("x = 1|"); for (const n of ["2", "3", "14"]) { const from = { line: 0, col: 4 }; b.replace({ from, to: { line: 0, col: b.lines[0]!.length } }, n, "number"); } expect(b.text()).toBe("x = 14"); b.undo(); expect(show(b)).toBe("x = 1|"); });
  test("random edits undo and redo exactly", () => {
    let seed = 11; const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n; const source = "function a() {\n  return (\n    <View>\n      <Text>b</Text>\n    </View>\n  );\n}\n", b = new Buffer("a.tsx", source), texts = [source];
    const work = [() => b.type("({[\"'`>/x })]".at(random(13))!), () => b.newline(), () => b.erase(random(2) === 0, (["char", "word", "line"] as const)[random(3)]), () => b.indent(), () => b.outdent(), () => b.moveLines(random(2) === 0), () => b.duplicateLines(random(2) === 0), () => b.deleteLines(), () => b.toggleComment(), () => b.insert("a\r\n\tb")];
    for (let i = 0; i < 800; i++) { const at = () => ({ line: random(b.lines.length), col: random(30) }), from = at(); b.select(from, random(2) ? from : at()); const { version } = b; work[random(work.length)]!(); if (b.version !== version) texts.push(b.text()); expect(b.lines.every((l) => !l.includes("\n"))).toBe(true); b.syntax.line(b.lines.length - 1); }
    const last = texts.at(-1)!; let n = texts.length - 1; while (b.undo()) expect(b.text()).toBe(texts[--n]!); while (b.redo()) n++; expect(n).toBe(texts.length - 1); expect(b.text()).toBe(last);
  });
  test("a file for reading only stays as it is", () => { const b = new Buffer("a.ts", "a"); b.readOnly = true; type("b\n(")(b); b.erase(true); b.indent(); b.toggleComment(); expect(b.text()).toBe("a"); });
});

describe("find", () => {
  test("goes round in both directions", () => { const b = open("|ab Ab\nab"); const at = () => [b.from.line, b.from.col]; b.find("ab"); expect(at()).toEqual([0, 0]); expect(b.find("ab")).toEqual({ index: 1, count: 3 }); b.find("ab"); b.find("ab"); expect(at()).toEqual([0, 0]); b.find("ab", true); expect(at()).toEqual([1, 0]); expect(b.find("zz").count).toBe(0); });
  test("the partner of a bracket", () => { const b = open("f(\")\", [1], {|a: `${b}`})"); expect(b.brackets()?.map((p) => p.col)).toEqual([12, 22]); b.select({ line: 0, col: 23 }); expect(b.brackets()?.map((p) => p.col)).toEqual([23, 1]); b.select({ line: 0, col: 3 }); expect(b.brackets()).toBeUndefined(); });
});
