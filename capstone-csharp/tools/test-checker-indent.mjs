#!/usr/bin/env node
// Tests for js/checker-indent.js, the Python and GDScript checker. Run: node tools/test-checker-indent.mjs
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = require(path.join(root, 'js/checker-indent.js'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { failed++; console.error('FAIL ' + name + '\n  ' + e.message); }
}
function eq(got, want) {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error('got ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want));
}
const status = (expected, typed) => C.check(C.tokenize(expected), typed).status;
const kind = (expected, typed) => C.check(C.tokenize(expected), typed).kind;

const block = 'if lives > 0:\n    print("alive")\nprint("done")';

test('spacing inside a line does not matter', () => eq(status('x = speed * 2', 'x=speed*2'), 'complete'));
test('comments are ignored', () => eq(status('x = 1  # start', 'x = 1'), 'complete'));
test('a prefix is partial', () => eq(status('print("hi")', 'pri'), 'partial'));
test('an open string is partial', () => eq(status('print("hello")', 'print("hel'), 'partial'));
test('a block typed correctly', () => eq(status(block, block), 'complete'));
test('tabs or spaces both count as one level', () => eq(status(block, 'if lives > 0:\n\tprint("alive")\nprint("done")'), 'complete'));
test('two spaces is still one level', () => eq(status(block, 'if lives > 0:\n  print("alive")\nprint("done")'), 'complete'));
test('missing indent is an error', () => eq(kind(block, 'if lives > 0:\nprint("alive")'), 'indent'));
test('missing dedent is an error', () => eq(kind(block, 'if lives > 0:\n    print("alive")\n    print("done")'), 'indent'));
test('an unwanted indent is an error', () => eq(kind('x = 1\ny = 2', 'x = 1\n    y = 2'), 'indent'));
test('two statements need two lines', () => eq(kind('x = 1\ny = 2', 'x = 1 y'), 'newline'));
test('a line break in the middle of a line is an error', () => eq(kind('x = 1 + 2', 'x = 1\n+ 2'), 'newline'));
test('line breaks inside brackets are free', () => eq(status('towers = [1, 2,\n          3]', 'towers = [1, 2, 3]'), 'complete'));
test('blank lines are free', () => eq(status('x = 1\ny = 2', 'x = 1\n\n\ny = 2'), 'complete'));
test('a step can start at any indentation', () => eq(status('    x = 1\n    y = 2', 'x = 1\ny = 2'), 'complete'));
test('waiting at the start of a new line is partial', () => eq(status(block, 'if lives > 0:\n    '), 'partial'));
test('case matters', () => eq(kind('print(Name)', 'print(name)'), 'case'));
test('quote style is reported', () => eq(kind('print("hi")', "print('hi')"), 'string'));
test('GDScript: func with typed arguments', () => eq(status('func _physics_process(delta: float) -> void:\n\tvelocity.y += GRAVITY * delta', 'func _physics_process(delta:float)->void:\n\tvelocity.y+=GRAVITY*delta'), 'complete'));
test('GDScript: node paths and annotations', () => eq(status('@onready var sprite = $Knight/Sprite2D', '@onready var sprite=$Knight/Sprite2D'), 'complete'));
test('Python: f-strings and triple quotes', () => eq(status('print(f"Gold: {gold}")\ntext = """two\nlines"""', 'print(f"Gold: {gold}")\ntext = """two\nlines"""'), 'complete'));
test('extra code after the end', () => eq(kind('x = 1', 'x = 1\ny = 2'), 'extra'));
test('unfinished: colon', () => eq(C.describeUnfinished(C.tokenize('if x:'), 2), 'Almost. The line needs a colon `:` at the end.'));
test('unfinished: lines to go', () => eq(/1 more line/.test(C.describeUnfinished(C.tokenize(block), 5)), false));
test('containsCode ignores layout', () => eq(C.containsCode('while True:\n    if x:\n        break', 'if x: break'), true));
test('checkFile matches a whole file', () => eq(C.checkFile(block, block + '\n').status, 'match'));
test('checkFile finds a bad indent', () => eq(C.checkFile(block, 'if lives > 0:\nprint("alive")').status, 'wrong'));
test('checkFile reports a short file', () => eq(C.checkFile(block, 'if lives > 0:').status, 'short'));
test('highlight keeps the text and line count', () => {
  const html = C.highlight(block);
  eq(html.split('\n').length, 3);
  eq(html.replace(/<[^>]+>/g, '').replace(/&gt;/g, '>'), block);
});
test('highlight marks bad indentation', () => {
  const typed = 'x = 1\n    y = 2';
  const r = C.check(C.tokenize('x = 1\ny = 2'), typed);
  eq(/tk-err/.test(C.highlight(typed, r.errorAt)), true);
});

console.log(failed ? `${failed} failed, ${passed} passed.` : `${passed} indent checker tests passed.`);
process.exit(failed ? 1 : 0);
