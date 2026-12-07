// Tests for the grading rules. Run with: node test-lib.mjs
import assert from 'node:assert/strict';
import { isRight, scoreAttempt, applySubmission, applyLab, applyScore, settle, unsynced } from './lib.mjs';

let count = 0;
const test = (name, fn) => { try { fn(); } catch (e) { console.error('FAILED: ' + name); throw e; } count++; };

const quiz = {
  id: 'q1', type: 'quiz', points: 8, attempts: 2, canvas: '501',
  key: [
    { answer: 2, answerText: 'C', explain: 'because' },
    { accept: [{ text: 'C#', ci: false }], answerText: 'C#', explain: '' },
    { accept: [{ text: 'object', ci: true }, { text: 'instance', ci: true }], answerText: 'object', explain: '' },
    { answer: 0, answerText: 'A', explain: '' }
  ]
};
const lab = { id: 'lab1', type: 'lab', points: 5, attempts: 0, canvas: '502', key: [] };
const activities = { q1: quiz, lab1: lab };
const fresh = () => ({ uid: 'u1', email: 's@x.org', items: {} });

test('multiple choice compares option numbers', () => {
  assert.equal(isRight({ answer: 2 }, '2'), true);
  assert.equal(isRight({ answer: 2 }, 2), true);
  assert.equal(isRight({ answer: 2 }, '1'), false);
  assert.equal(isRight({ answer: 0 }, ''), false);
  assert.equal(isRight({ answer: 0 }, undefined), false);
  assert.equal(isRight({ answer: 2 }, '2 '), false);
});

test('typed answers ignore spacing, and capitals only when told to', () => {
  assert.equal(isRight(quiz.key[1], '  C# '), true);
  assert.equal(isRight(quiz.key[1], 'c#'), false);
  assert.equal(isRight(quiz.key[2], 'Instance'), true);
  assert.equal(isRight(quiz.key[2], 'thing'), false);
});

test('scores an attempt, counting blanks as wrong', () => {
  assert.deepEqual(scoreAttempt(quiz, { 0: '2', 1: 'C#', 3: '1' }), { right: 2, total: 4, marks: [true, true, false, false] });
  assert.equal(scoreAttempt(quiz, undefined).right, 0);
});

test('records attempts in order and takes the best', () => {
  const g = fresh();
  assert.equal(applySubmission(g, quiz, { attempt: 1, answers: { 0: '2' }, t: 5 }), 'graded');
  settle(g, activities);
  assert.equal(g.items.q1.earned, 2);
  assert.equal(g.items.q1.reveal, null);
  assert.equal(applySubmission(g, quiz, { attempt: 2, answers: { 0: '2', 1: 'C#', 2: 'object' }, t: 6 }), 'graded');
  settle(g, activities);
  assert.equal(g.items.q1.earned, 6);
  assert.equal(g.items.q1.reveal.length, 4);
  assert.equal(g.items.q1.reveal[0].answerText, 'C');
});

test('a worse second attempt does not lower the grade', () => {
  const g = fresh();
  applySubmission(g, quiz, { attempt: 1, answers: { 0: '2', 1: 'C#', 2: 'object' } });
  applySubmission(g, quiz, { attempt: 2, answers: {} });
  settle(g, activities);
  assert.equal(g.items.q1.earned, 6);
});

test('rejects repeats, gaps and extra attempts', () => {
  const g = fresh();
  assert.equal(applySubmission(g, quiz, { attempt: 2, answers: {} }), 'out-of-order');
  applySubmission(g, quiz, { attempt: 1, answers: {} });
  assert.equal(applySubmission(g, quiz, { attempt: 1, answers: { 0: '2' } }), 'duplicate');
  applySubmission(g, quiz, { attempt: 2, answers: {} });
  assert.equal(applySubmission(g, quiz, { attempt: 3, answers: { 0: '2' } }), 'no-attempts-left');
  assert.equal(g.items.q1.attempts.length, 2);
  assert.equal(applySubmission(g, undefined, { attempt: 1 }), 'unknown-check');
  assert.equal(applySubmission(g, lab, { attempt: 1 }), 'unknown-check');
});

test('a perfect first attempt shows the answers straight away', () => {
  const g = fresh();
  applySubmission(g, quiz, { attempt: 1, answers: { 0: '2', 1: 'C#', 2: 'object', 3: '0' } });
  settle(g, activities);
  assert.equal(g.items.q1.earned, 8);
  assert.ok(g.items.q1.reveal);
});

test('labs earn full points once finished', () => {
  const g = fresh();
  assert.equal(applyLab(g, lab, { done: false, step: 3 }), false);
  assert.equal(applyLab(g, lab, undefined), false);
  assert.equal(applyLab(g, lab, { done: true }), true);
  assert.equal(applyLab(g, lab, { done: true }), false);
  settle(g, activities);
  assert.equal(g.items.lab1.earned, 5);
});

test('lists only the grades Canvas does not have', () => {
  const g = fresh();
  applySubmission(g, quiz, { attempt: 1, answers: { 0: '2' } });
  applyLab(g, lab, { done: true });
  settle(g, activities);
  assert.deepEqual(unsynced(g, activities), [{ id: 'q1', assignment: '501', earned: 2 }, { id: 'lab1', assignment: '502', earned: 5 }]);
  g.items.q1.synced = 2; g.items.q1.syncedTo = '501';
  assert.deepEqual(unsynced(g, activities).map((x) => x.id), ['lab1']);
  applySubmission(g, quiz, { attempt: 2, answers: { 0: '2', 1: 'C#' } });
  settle(g, activities);
  assert.deepEqual(unsynced(g, activities)[0], { id: 'q1', assignment: '501', earned: 4 });
  assert.deepEqual(unsynced(g, { q1: { ...quiz, canvas: '' }, lab1: { ...lab, canvas: '' } }), []);
});

test('a teacher score on a build activity becomes its grade, and a new score replaces it', () => {
  const build = { id: 'b1', type: 'build', points: 15, canvas: '700' };
  const g = { items: {} };
  assert.equal(applyScore(g, build, { total: 12, comment: 'Good plan', t: 100 }), true);
  assert.equal(applyScore(g, build, { total: 12, comment: 'Good plan', t: 100 }), false);
  settle(g, { b1: build });
  assert.equal(g.items.b1.earned, 12);
  assert.equal(g.items.b1.points, 15);
  assert.deepEqual(unsynced(g, { b1: build }), [{ id: 'b1', assignment: '700', earned: 12 }]);
  assert.equal(applyScore(g, build, { total: 14.5, t: 200 }), true);
  settle(g, { b1: build });
  assert.equal(g.items.b1.earned, 14.5);
});

test('a teacher score can never exceed the points or go below zero', () => {
  const build = { id: 'b1', type: 'build', points: 15 };
  const g = { items: {} };
  applyScore(g, build, { total: 99, t: 1 });
  settle(g, { b1: build });
  assert.equal(g.items.b1.earned, 15);
  applyScore(g, build, { total: -3, t: 2 });
  settle(g, { b1: build });
  assert.equal(g.items.b1.earned, 0);
  assert.equal(applyScore(g, { id: 'q', type: 'quiz' }, { total: 5 }), false);
  assert.equal(applyScore(g, build, { total: 'ten' }), false);
});

console.log(count + ' grading tests passed.');
