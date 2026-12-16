#!/usr/bin/env node
// Tests for the JavaScript side of js/checker.js. Run with: node tools/test-checker-js.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkers = require(path.join(root, 'js/checker.js'));
const { tokenize, check, highlight, containsCode } = checkers.js;
const texts = (src) => tokenize(src).map((t) => t.t);
const run = (expected, typed) => check(tokenize(expected), typed);
const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
let count = 0;
function test(name, fn) { fn(); count++; }

test('JavaScript operators stay whole', () => {
  assert.deepEqual(texts('a === b !== c ** 2 ?? d?.e'), ['a', '===', 'b', '!==', 'c', '**', '2', '??', 'd', '?.', 'e']);
  assert.deepEqual(texts('[...a].map(x => x * 2);'), ['[', '...', 'a', ']', '.', 'map', '(', 'x', '=>', 'x', '*', '2', ')', ';']);
});
test('typing === one key at a time is never an error', () => {
  for (const t of ['a =', 'a ==', 'a ===', 'a === ']) assert.equal(run('a === b;', t).status, 'partial', t);
  assert.equal(run('a === b;', 'a == b;').status, 'error');
});
test('a template string is one piece, with code and other strings inside it', () => {
  assert.deepEqual(texts('x = `Hi ${a ? `b` : "}"} there`;').length, 4);
  assert.equal(run('x = `Hi ${name}!`;', 'x = `Hi ${na').status, 'partial');
  assert.equal(run('x = `Hi ${name}!`;', 'x = `Hi ${name}!`;').status, 'complete');
});
test('the wrong kind of quotation mark is named', () => {
  assert.match(run('log("Hi");', "log('Hi');").message, /double quotation marks/);
  assert.match(run('x = `Hi`;', 'x = "Hi";').message, /backticks/);
});
test('spacing and comments do not matter, capitals do', () => {
  assert.equal(run('console.log("Hi");', 'console . log ( "Hi" ) ; // note').status, 'complete');
  assert.equal(run('console.log("Hi");', 'Console.log("Hi");').kind, 'case');
  assert.equal(run('const taxRate = 0.07;', 'const taxRate = 0.7;').message.includes('double'), false);
});
test('pieces are found in pasted work', () => {
  assert.ok(containsCode('let a=1;\ntax=subtotal*taxRate;', 'tax = subtotal * taxRate;'));
  assert.ok(!containsCode('// tax = subtotal * taxRate;', 'tax = subtotal * taxRate;'));
});
test('highlighting keeps every character, for JavaScript and for HTML', () => {
  const js = 'const a = `x < ${b}`; // a & b';
  assert.equal(plain(highlight(js)), js);
  const page = '<!DOCTYPE html>\n<!-- two\nlines -->\n<p id="a">1 & 2 isn\'t</p>\n<script src="x.js"></script>';
  assert.equal(plain(checkers.html.highlight(page)), page);
  assert.ok(!/<script/.test(checkers.html.highlight(page)));
});
console.log(`${count} checker tests passed.`);
