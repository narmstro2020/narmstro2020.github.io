#!/usr/bin/env node
// Tests for js/checker.js. Run with: node tools/test-checker.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { tokenize, check, checkFile, containsCode, outputHas, describeUnfinished, highlight } = require(path.join(root, 'js/checker.js'));

const texts = (src) => tokenize(src).map((t) => t.t);
const run = (expected, typed) => check(tokenize(expected), typed);
let count = 0;
function test(name, fn) {
  try { fn(); } catch (error) { console.error('FAILED: ' + name); throw error; }
  count++;
}

test('tokenizes a declaration', () => {
  assert.deepEqual(texts('public const string Version = "0.1.0";'),
    ['public', 'const', 'string', 'Version', '=', '"0.1.0"', ';']);
});

test('skips comments and whitespace', () => {
  assert.deepEqual(texts('int x = 1; // note\n/* block\n */ x++;'), ['int', 'x', '=', '1', ';', 'x', '++', ';']);
});

test('handles lambdas, null operators and generics', () => {
  assert.deepEqual(texts('Func<int, int> f = n => n * 2;'),
    ['Func', '<', 'int', ',', 'int', '>', 'f', '=', 'n', '=>', 'n', '*', '2', ';']);
  assert.deepEqual(texts('var n = a?.Name ?? "none"; b ??= 1;'),
    ['var', 'n', '=', 'a', '?.', 'Name', '??', '"none"', ';', 'b', '??=', '1', ';']);
  assert.deepEqual(texts('Dictionary<string, List<int>> m;'),
    ['Dictionary', '<', 'string', ',', 'List', '<', 'int', '>', '>', 'm', ';']);
});

test('handles numbers with suffixes, escapes and chars', () => {
  assert.deepEqual(texts('f(-0.5, 19.99m, 1e-3, 2.5f, "a\\"b", \'x\')'),
    ['f', '(', '-', '0.5', ',', '19.99m', ',', '1e-3', ',', '2.5f', ',', '"a\\"b"', ',', "'x'", ')']);
});

test('interpolated strings are one token', () => {
  assert.deepEqual(texts('Console.WriteLine($"Total: {total:C}");'),
    ['Console', '.', 'WriteLine', '(', '$"Total: {total:C}"', ')', ';']);
});

test('verbatim strings keep backslashes and doubled quotes', () => {
  assert.deepEqual(texts('var p = @"C:\\temp\\"; x = 1;'), ['var', 'p', '=', '@"C:\\temp\\"', ';', 'x', '=', '1', ';']);
  assert.deepEqual(texts('s = @"say ""hi""";'), ['s', '=', '@"say ""hi"""', ';']);
  assert.deepEqual(texts('s = $@"{dir}\\a";'), ['s', '=', '$@"{dir}\\a"', ';']);
});

test('an @ identifier and attributes still tokenize', () => {
  assert.deepEqual(texts('[Serializable] class A { int @class; }'),
    ['[', 'Serializable', ']', 'class', 'A', '{', 'int', '@', 'class', ';', '}']);
});

test('spacing and line breaks do not matter', () => {
  const result = run('Console.WriteLine("Hi");', 'Console . WriteLine(\n  "Hi" ) ;');
  assert.equal(result.status, 'complete');
});

test('partial input is fine while typing', () => {
  assert.equal(run('Console.WriteLine("Hi");', 'Console.Wri').status, 'partial');
  assert.equal(run('Console.WriteLine("Hi");', 'Console.WriteLine(').status, 'partial');
});

test('an unfinished string is not an error', () => {
  assert.equal(run('Console.WriteLine("Hello");', 'Console.WriteLine("Hel').status, 'partial');
});

test('reports case mistakes', () => {
  const result = run('Console.WriteLine("Hi");', 'console.WriteLine');
  assert.equal(result.status, 'error');
  assert.equal(result.kind, 'case');
  assert.match(result.message, /C# is case-sensitive/);
});

test('reports spelling mistakes', () => {
  assert.equal(run('Console.WriteLine("Hi");', 'Console.WriteLien(').kind, 'spelling');
});

test('reports a missing symbol', () => {
  const result = run('Console.WriteLine("Hi");', 'Console.WriteLine"Hi"');
  assert.equal(result.kind, 'missing');
});

test('reports wrong string contents', () => {
  assert.equal(run('Console.WriteLine("Hi");', 'Console.WriteLine("hi")').kind, 'case');
  assert.equal(run('Console.WriteLine("Hi");', 'Console.WriteLine("Hello")').kind, 'string');
});

test('reports extra code after the end', () => {
  const result = run('int x = 1;', 'int x = 1; x');
  assert.equal(result.status, 'error');
  assert.equal(result.kind, 'extra');
});

test('describes an unfinished step', () => {
  const expected = tokenize('Console.WriteLine("Hi");');
  assert.match(describeUnfinished(expected, expected.length - 1), /semicolon/);
});

test('highlights keywords, strings and comments', () => {
  const html = highlight('static void Main() { var s = $"a"; } // done');
  assert.match(html, /<span class="tk-kw">static<\/span>/);
  assert.match(html, /<span class="tk-str">\$&quot;a&quot;<\/span>|<span class="tk-str">\$"a"<\/span>/);
  assert.match(html, /<span class="tk-com">\/\/ done<\/span>/);
});

const FILE = 'using System;\n\nclass Program\n{\n    static void Main()\n    {\n        Console.WriteLine("Hi");\n    }\n}\n';

test('checkFile matches whatever the spacing, comments and line endings', () => {
  assert.equal(checkFile(FILE, FILE).status, 'match');
  assert.equal(checkFile(FILE, '// mine\r\nusing System;\r\nclass Program {\r\n static void Main() { Console.WriteLine("Hi"); } }').status, 'match');
});

test('checkFile reports an empty paste', () => {
  assert.equal(checkFile(FILE, '  \n// nothing yet\n').status, 'empty');
});

test('checkFile points at the line of the first difference', () => {
  const r = checkFile(FILE, FILE.replace('WriteLine', 'Writeline'));
  assert.equal(r.status, 'wrong');
  assert.equal(r.line, 7);
  assert.equal(r.lineText, 'Console.Writeline("Hi");');
  assert.match(r.message, /case-sensitive/);
});

test('checkFile says what comes next when the file stops early', () => {
  const r = checkFile(FILE, 'using System;\n\nclass Program\n{\n    static void Main()\n    {\n');
  assert.equal(r.status, 'short');
  assert.equal(r.line, 6);
  assert.equal(r.expectedLine, 'Console.WriteLine("Hi");');
});

test('checkFile catches code after the end', () => {
  const r = checkFile(FILE, FILE + '\nint extra = 1;\n');
  assert.equal(r.status, 'extra');
  assert.equal(r.line, 11);
});

test('checkFile catches an unclosed string', () => {
  assert.equal(checkFile(FILE, FILE.replace('"Hi"', '"Hi')).status, 'wrong');
});

test('containsCode finds a fragment whatever the spacing', () => {
  const src = 'if (age<3)\n{\n    price = 0;   // free\n}\nstatic double Average ( int a , int b ) { return (a + b) / 2.0; }';
  assert.equal(containsCode(src, 'age < 3'), true);
  assert.equal(containsCode(src, 'static double Average('), true);
  assert.equal(containsCode(src, 'age < 13'), false);
  assert.equal(containsCode('// switch (x)', 'switch'), false);
  assert.equal(containsCode('string s = "switch";', 'switch'), false);
});

test('outputHas ignores extra spaces and line breaks', () => {
  assert.equal(outputHas('Age: 2\r\nGuest ticket,  Weekday\r\nPrice: $0.00\r\n', 'Price: $0.00'), true);
  assert.equal(outputHas('Price: $8.00', 'Price: $0.00'), false);
  assert.equal(outputHas('', 'Price'), false);
});

console.log(count + ' checker tests passed.');
