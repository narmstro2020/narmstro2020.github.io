import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Not inside the emulators. Use: npm test'); process.exit(2); }
const R = process.env.SITE;
const base = 'http://localhost:8791';
const fs = 'http://localhost:8085/v1/projects/walker-cs/databases/(default)/documents';
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
let fails = 0;
const ok = (cond, what) => { console.log((cond ? 'ok   ' : 'FAIL ') + what); if (!cond) fails++; };
const pub = (...a) => execFileSync('node', ['tools/publish.mjs', ...a], { cwd: R, encoding: 'utf8' });
const lessons = Number(/(\d+) activities,/.exec(pub('digilib-mastery'))[1]);
const activities = Number(/(\d+) activities,/.exec(pub('software-cloud-fall'))[1]);
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext();
await ctx.route(/\/js\/(course|lessons)\.js/, r => r.fulfill({ status: 404, body: '' }));
const page = await ctx.newPage();
page.on('pageerror', e => { console.log('pageerror', e.message); fails++; });
await page.goto(base + '/?emulator=1');
await page.waitForSelector('#sign-in');
const sign = (email) => page.evaluate(async (email) => (await firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({ sub: 'g-' + email, email, name: email.split('@')[0], email_verified: true })))).user.uid, email);
const uid = await sign('teacher@school.example');
await fetch(fs + '/teachers?documentId=' + uid, { method: 'POST', headers: owner, body: JSON.stringify({ fields: { all: { booleanValue: true } } }) });
const cards = (n) => page.waitForFunction((n) => document.querySelectorAll('a[href^="#/lesson/"]').length === n, n, { timeout: 15000 }).then(() => true, () => false);

for (const [url, total, sel] of [['/software-cloud/?term=fall&emulator=1', activities, '[data-assign]'], ['/digilib-mastery/?emulator=1', lessons, '[data-assign]']]) {
  const name = url.split('/')[1];
  await page.goto(base + url + '#/class');
  await page.waitForFunction((n) => document.querySelectorAll('[data-assign]').length === n, total, { timeout: 15000 });
  await page.locator('.assign summary').first().click();
  await page.locator('[data-assign]').first().check();
  await page.waitForSelector('text=Assigned.');
  await page.goto(base + url);
  ok(await cards(total), name + ': teacher view shows all ' + total);
  ok(await page.locator('#viewbar').isHidden() && await page.locator('#open-class').isVisible(), name + ': teacher view has the Class link and no banner');
  await page.click('#student-view');
  ok(await cards(1), name + ': student view shows only the one assigned');
  ok(await page.locator('#viewbar').isVisible(), name + ': student view shows the banner');
  ok(await page.locator('#open-class').isHidden(), name + ': student view hides the Class link');
  ok(await page.locator('#student-view').innerText() === 'Back to teacher view', name + ': the button offers the way back');
  await page.goto(base + url + '#/class');
  await page.waitForTimeout(2000);
  ok(await page.locator('[data-assign]').count() === 0, name + ': the Class page is closed in student view');
  await page.screenshot({ path: 'view-' + name + '.png' });
  await page.goto(base + url);
  await page.waitForSelector('#student-view:not([hidden])');
  await page.click('#student-view');
  ok(await cards(total), name + ': back to teacher view shows everything again');
}
// A real student never gets the switch
await page.goto(base + '/?emulator=1');
await page.waitForSelector('#account');
await fetch(fs + '/students?documentId=kid@school.example', { method: 'POST', headers: owner, body: JSON.stringify({ fields: { courses: { arrayValue: { values: [{ stringValue: 'software-cloud-fall' }] } } } }) });
await sign('kid@school.example');
await page.goto(base + '/software-cloud/?term=fall&emulator=1');
ok(await cards(1), 'a real student sees the same one activity');
ok(await page.locator('#student-view').isHidden(), 'and has no view switch');
await browser.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
