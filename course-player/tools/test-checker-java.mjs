#!/usr/bin/env node
// Tests for the Java side of js/checker.js. Run with: node tools/test-checker-java.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { tokenize, check, describeUnfinished, highlight } = require(path.join(root, 'js/checker.js')).java;

const texts = (src) => tokenize(src).map((t) => t.t);
const run = (expected, typed) => check(tokenize(expected), typed);
let count = 0;
function test(name, fn) {
  fn();
  count++;
}

test('tokenizes a declaration', () => {
  assert.deepEqual(texts('public static final String VERSION = "0.1.0";'),
    ['public', 'static', 'final', 'String', 'VERSION', '=', '"0.1.0"', ';']);
});

test('skips comments and whitespace', () => {
  assert.deepEqual(texts('int x = 1; // note\n/* block\n */ x++;'), ['int', 'x', '=', '1', ';', 'x', '++', ';']);
});

test('handles lambdas, method references, generics and annotations', () => {
  assert.deepEqual(texts('@NonNull Supplier<Pose2d> s = () -> swerve::getPose;'),
    ['@', 'NonNull', 'Supplier', '<', 'Pose2d', '>', 's', '=', '(', ')', '->', 'swerve', '::', 'getPose', ';']);
  assert.deepEqual(texts('Map<String, List<Pose3d>> m;'), ['Map', '<', 'String', ',', 'List', '<', 'Pose3d', '>', '>', 'm', ';']);
});

test('handles numbers, negatives, escapes and varargs', () => {
  assert.deepEqual(texts('f(-0.5, 2.0 * Math.PI, 1e-3, "a\\"b", \'x\', int... n)'),
    ['f', '(', '-', '0.5', ',', '2.0', '*', 'Math', '.', 'PI', ',', '1e-3', ',', '"a\\"b"', ',', "'x'", ',', 'int', '...', 'n', ')']);
});

test('spacing and line breaks do not matter', () => {
  assert.equal(run('return new Pose2d(1.0, 2.0);', 'return   new Pose2d( 1.0,2.0 )\n;').status, 'complete');
});

test('typing in progress is partial, including a half-typed word', () => {
  assert.equal(run('private final String name;', 'private fin').status, 'partial');
  assert.equal(run('private final String name;', 'private final ').status, 'partial');
  assert.equal(run('String s = "Swerve";', 'String s = "Swe').status, 'partial');
});

test('a half-typed word followed by a space is an error', () => {
  const r = run('private final String name;', 'private fin ');
  assert.equal(r.status, 'error');
  assert.equal(r.errorAt.s, 8);
});

test('case mistakes are named', () => {
  const r = run('private final String name;', 'private final string name;');
  assert.equal(r.kind, 'case');
  assert.deepEqual(r.errorAt, { s: 14, e: 20 });
});

test('spelling mistakes are named', () => {
  assert.equal(run('drivetrain.setControl(request);', 'drivetrian.setControl(request);').kind, 'spelling');
});

test('missing and extra tokens are named', () => {
  assert.equal(run('foo(a, b);', 'foo(a b);').kind, 'missing');
  assert.equal(run('foo(a, b);', 'foo(a,, b);').kind, 'extra');
  assert.equal(run('int x = 1;', 'int x = 1;;').kind, 'extra');
});

test('int and double literals differ', () => {
  assert.equal(run('double x = 0.0;', 'double x = 0;').kind, 'number');
});

test('strings must match exactly', () => {
  assert.equal(run('name = "Swerve";', 'name = "swerve";').kind, 'case');
  assert.equal(run('name = "Swerve";', 'name = "Swerve ";').kind, 'string');
});

test('typed comments are ignored', () => {
  assert.equal(run('int x = 1;', 'int x = 1; // my note').status, 'complete');
});

test('unfinished messages', () => {
  const expected = tokenize('foo(bar());');
  assert.match(describeUnfinished(expected, expected.length - 1), /semicolon/);
  assert.match(describeUnfinished(expected, expected.length - 2), /close it off/);
  assert.match(describeUnfinished(expected, 1), /more pieces/);
});

test('highlight escapes HTML and keeps every character', () => {
  const src = 'List<String> a = b && c; // x < y';
  const html = highlight(src);
  assert.ok(!/<String>/.test(html));
  assert.equal(html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), src);
});

console.log(`${count} checker tests passed.`);
