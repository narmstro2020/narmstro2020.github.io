#!/usr/bin/env node
// Tests for js/checker.js. Run with: node tools/test-checker.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { tokenize, check, describeUnfinished, highlight } = require(path.join(root, 'js/checker.js'));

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

console.log(count + ' checker tests passed.');
