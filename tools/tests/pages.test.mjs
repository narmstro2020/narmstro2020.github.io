// Every page of the site opens, loads all of its scripts and styles, and draws something.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import vm from 'node:vm';
const base = 'http://localhost:8791';
let fails = 0;
const ok = (cond, what) => { console.log((cond ? 'ok   ' : 'FAIL ') + what); if (!cond) fails++; };
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(process.env.SITE + '/js/courses.js', 'utf8'), sandbox);
const browser = await chromium.launch({ channel: 'chrome' });
for (const address of ['', ...sandbox.window.COURSES.map(c => c.path)]) {
  const page = await browser.newPage();
  const problems = [];
  page.on('pageerror', e => problems.push(e.message));
  // The built course files are private, so a page must also work when they are missing, as online.
  await page.route(/\/js\/(course|lessons)\.js/, r => r.fulfill({ status: 404, body: '' }));
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base) && !/\/js\/(course|lessons)\.js|favicon/.test(r.url())) problems.push(r.status() + ' ' + r.url()); });
  await page.goto(base + '/' + address + (address.includes('?') ? '&' : '?') + 'emulator=1');
  await page.waitForFunction(() => window.firebase && firebase.apps.length && document.body.innerText.trim().length > 60, null, { timeout: 15000 }).catch(() => problems.push('nothing was drawn'));
  await page.waitForTimeout(500);
  const styled = await page.evaluate(() => document.styleSheets.length > 0 && [...document.styleSheets].some(s => s.cssRules.length > 50));
  if (!styled) problems.push('the styles did not load');
  ok(!problems.length, (address || 'home page') + (problems.length ? ': ' + problems.join('; ') : ''));
  await page.close();
}
await browser.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
