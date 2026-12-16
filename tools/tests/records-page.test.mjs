// The private records page in ../../../pathway-planning: who gets in, and that marks are saved.
import { chromium } from 'playwright-core';
if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Not inside the emulators. Use: npm test'); process.exit(2); }
const URL = 'http://localhost:8792/records.html?emulator=1&cohort=' + encodeURIComponent('2025–2029');
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
let fails = 0;
const ok = (cond, what) => { console.log((cond ? 'ok   ' : 'FAIL ') + what); if (!cond) fails++; };
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(URL); await p.waitForFunction(() => window.firebase && firebase.apps.length);
// a signed-in account that is NOT an admin: must be refused
const uid = await p.evaluate(async () => (await firebase.auth().createUserWithEmailAndPassword('me@school.org', 'password1')).user.uid);
await p.waitForFunction(() => document.getElementById('message').textContent.includes('cannot open'));
ok(true, 'an account that is not an admin is refused');
// make the account an admin (as the console would), then reload
await fetch(`http://localhost:8085/v1/projects/walker-cs/databases/(default)/documents/teachers?documentId=${uid}`, { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { all: { booleanValue: true } } }) });
await p.reload(); await p.waitForSelector('#grid');
ok((await p.$$('#cohorts > *')).length >= 5, 'every cohort has a button');
ok((await p.$$('th.slot')).length > 5, 'the table has a column for each course');
await p.fill('#addbox', 'Test Student One\t1001\nTest Student Two, 1002\nTest Student Three');
await p.click('#add'); await p.waitForFunction(() => document.querySelectorAll('#grid tbody tr').length === 3);
ok((await p.$$eval('#grid tbody tr', r => r.map(x => x.querySelector('.name input').value + '/' + x.querySelector('.sid input').value))).join() === 'Test Student One/1001,Test Student Three/,Test Student Two/1002', 'pasted names and IDs become rows');
const row = p.locator('#grid tbody tr').first();
await row.locator('td.mark input[type=text]').nth(0).fill('A-');
await row.locator('td.mark input[type=text]').nth(1).fill('B');
await row.locator('td.mark input[type=checkbox]').nth(0).check();
await row.locator('td.mark input[type=checkbox]').nth(1).check();
await p.waitForFunction(() => document.getElementById('saved').textContent === 'Saved');
ok(await row.locator('td.total').textContent() === '6' && await p.$eval('#grand', x => x.textContent) === '6', 'dual credits are added up');
await p.screenshot({ path: 'records.png' });
await p.reload(); await p.waitForSelector('#grid tbody tr');
const r2 = p.locator('#grid tbody tr').first();
ok(await r2.locator('td.mark input[type=text]').nth(0).inputValue() === 'A-' && await r2.locator('td.mark input[type=text]').nth(1).inputValue() === 'B' && await r2.locator('td.mark input[type=checkbox]').nth(0).isChecked(), 'grades and ticks are still there after a reload');
// the new pathway cohort draws too
await p.click('#cohorts a:nth-of-type(2)'); await p.waitForSelector('#grid');
ok((await p.$$('#grid tbody tr')).length === 0, 'another cohort does not show these students');
ok(!errs.length, 'no script errors ' + errs.join('; '));
await b.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
