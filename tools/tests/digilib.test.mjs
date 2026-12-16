// DigiLib Mastery on the shared player: lessons published before and after it moved there, saved
// progress carrying over, what a student is sent, and playing a lesson through.
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Not inside the emulators. Use: npm test'); process.exit(2); }
const base = 'http://localhost:8791';
const db = 'http://localhost:8085/v1/projects/walker-cs/databases/(default)/documents';
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
let fails = 0;
const ok = (cond, what) => { console.log((cond ? 'ok   ' : 'FAIL ') + what); if (!cond) fails++; };
const get = async (p) => (await fetch(db + p, { headers: owner })).json();
const patch = (p, fields, mask) => fetch(db + p + '?' + mask.map(m => 'updateMask.fieldPaths=' + m).join('&'), { method: 'PATCH', headers: owner, body: JSON.stringify({ fields }) });
const content = '/courses/digilib-mastery/content/';

execFileSync('node', ['tools/publish.mjs', 'digilib-mastery'], { cwd: process.env.SITE, encoding: 'utf8' });
const read = async (id) => JSON.parse((await get(content + id)).fields.json.stringValue);
const lesson = await read('a_dl-digilib');
ok(lesson.type === 'walk', 'a published lesson says it is a walkthrough');
ok((await get(content + 'f_dl-lightsignal')).fields.open.booleanValue === false, 'the source of an unassigned lesson is held back');
ok(!(await get('/courses/digilib-mastery/keys/course')).fields, 'no answer key is published, so the grading job skips the course');

// Put one lesson back to the way it was published before the move: no type, and the file wrapped with its id.
const file = await read('f_dl-digilib');
const { type, lang, typed, ...before } = lesson;
await patch(content + 'a_dl-digilib', { json: { stringValue: JSON.stringify(before) }, open: { booleanValue: true } }, ['json', 'open']);
await patch(content + 'f_dl-digilib', { json: { stringValue: JSON.stringify({ fileId: 'dl-digilib', file }) }, open: { booleanValue: true } }, ['json', 'open']);

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
await ctx.route(/\/js\/course\.js/, r => r.fulfill({ status: 404, body: '' }));
const page = await ctx.newPage();
page.on('pageerror', e => { console.log('pageerror', e.message); fails++; });
await page.goto(base + '/?emulator=1');
await page.waitForSelector('#sign-in');
const sign = (email) => page.evaluate(async (email) => (await firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({ sub: 'g-' + email, email, name: 'Test Kid', email_verified: true })))).user.uid, email);
await fetch(db + '/students?documentId=kid@school.example', { method: 'POST', headers: owner, body: JSON.stringify({ fields: { courses: { arrayValue: { values: [{ stringValue: 'digilib-mastery' }] } } } }) });
const uid = await sign('kid@school.example');
// Progress saved by the old player: no "uid" field on the record, one lesson part way through.
const num = (n) => ({ integerValue: String(n) });
const earned = { mapValue: { fields: { guided: num(1), memory: num(0) } } };
await fetch(db + '/courses/digilib-mastery/users?documentId=' + uid, { method: 'POST', headers: owner, body: JSON.stringify({ fields: {
  name: { stringValue: 'Test Kid' }, email: { stringValue: 'kid@school.example' }, xp: num(640), lines: num(40), state: { mapValue: { fields: {
    v: num(1), name: { stringValue: 'Test Kid' }, xp: num(640), lines: num(40), combo: num(4), bestCombo: num(9), badges: { mapValue: { fields: { 'first-line': { stringValue: '2026-12-01' } } } },
    lessons: { mapValue: { fields: { 'dl-digilib': { mapValue: { fields: { step: num(1), missed: { arrayValue: { values: [] } }, mode: { stringValue: 'guided' }, stars: num(0), done: { booleanValue: false }, earned, t: num(5) } } },
      'rb-main': { mapValue: { fields: { step: num(9), missed: { arrayValue: { values: [] } }, mode: { stringValue: 'memory' }, stars: num(3), done: { booleanValue: true }, earned, t: num(5) } } } } } } } } } } }) });

await page.goto(base + '/digilib-mastery/?emulator=1');
await page.waitForSelector('a.card');
await page.waitForFunction(() => /640 XP/.test(document.querySelector('#player').innerText));
ok(await page.locator('a.card').count() === 1, 'a student sees only the assigned lesson');
ok(/Code Cadet/.test(await page.locator('#player').innerText()), 'old progress and DigiLib\'s own ranks show');
ok(/Best combo\s*9/i.test(await page.locator('.stats').first().innerText()), 'the best combo carried over');
ok(await page.locator('.read-entry').count() === 0, 'a student is not offered the read-through');

const steps = lesson.steps;
await page.goto(base + '/digilib-mastery/?emulator=1#/lesson/dl-digilib');
await page.waitForFunction((n) => document.querySelector('.lesson-title')?.innerText.includes('Step 2 of ' + n), steps.length);
ok(true, 'the lesson opens at the step the student had reached');
for (let i = 1; i < steps.length; i++) {
  const step = steps[i];
  if (step.kind === 'concept') {
    const asks = step.blocks.filter(b => b.t === 'ask');
    for (let a = 0; a < asks.length; a++) {
      const box = page.locator('.ask').nth(a);
      if (asks[a].options) await box.locator('.ask-option').nth(asks[a].answer).click();
      else if (asks[a].accept) { await box.locator('.ask-input').fill(asks[a].accept[0].text); await box.locator('[data-ask-check]').click(); }
      else if (asks[a].pairs) { for (let p = 0; p < asks[a].pairs.length; p++) await box.locator('[data-match]').nth(p).selectOption(asks[a].pairs[p][1]); await box.locator('[data-ask-check]').click(); }
      else {   // two wrong tries show the order
        for (let t = 0; t < 2 && !(await box.getAttribute('class')).match(/right|revealed/); t++) await box.locator('[data-ask-check]').click();
      }
    }
    await page.click('#next');
  } else if (step.kind === 'type') {
    ok(await page.locator('#targetwrap.hidden').count() === 1, 'step ' + (i + 1) + ': the code is covered until Peek');
    await page.fill('#input', file.lines.slice(step.from, step.to).join('\n'));
    await page.press('#input', 'Enter');
  } else await page.click('#next');
}
await page.waitForSelector('.kind-done');
ok(await page.locator('.finish > .stars .on').count() === 2, 'a clean guided run earns two stars');
await page.waitForTimeout(2500);
const saved = (await get('/courses/digilib-mastery/users/' + uid)).fields;
const state = saved.state.mapValue.fields;
ok(state.lessons.mapValue.fields['dl-digilib'].mapValue.fields.done.booleanValue === true, 'the finished lesson is saved to the account');
ok(state.lessons.mapValue.fields['rb-main'].mapValue.fields.stars.integerValue === '3', 'progress on a lesson that is not assigned is kept');

// Assigning sends the source file along with the lesson, and taking it back holds it again.
const teacher = await (async () => { await page.goto(base + '/?emulator=1'); await page.waitForSelector('#account'); return sign('teacher@school.example'); })();
await fetch(db + '/teachers?documentId=' + teacher, { method: 'POST', headers: owner, body: JSON.stringify({ fields: { all: { booleanValue: true } } }) });
await page.goto(base + '/digilib-mastery/?emulator=1#/class');
await page.waitForSelector('[data-assign="dl-lightsignal"]', { state: 'attached' });
ok(await page.locator('a[href="#/handins"]').count() === 0, 'the Class page has no hand-ins, as nothing is graded');
const openFile = async () => (await get(content + 'f_dl-lightsignal')).fields.open.booleanValue;
for (const on of [true, false]) {
  await page.evaluate((on) => { const b = document.querySelector('[data-assign="dl-lightsignal"]'); b.checked = on; b.dispatchEvent(new Event('change')); }, on);
  await page.waitForTimeout(1500);
  ok(await openFile() === on, on ? 'assigning a lesson sends its source file' : 'taking it back holds the file again');
}
await page.goto(base + '/digilib-mastery/?emulator=1#/read-module/unit-1');
await page.waitForSelector('.read-lesson');
ok(await page.locator('.read-lesson').count() > 3 && await page.locator('.pieces').count() > 10, 'a teacher can read a whole quest on one page');
await browser.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
