// Website and Database Development: a student plays every JavaScript lab by typing it, copies the
// page a lab hands over, and finishes the "Your turn" task. Needs the private 7185 content folder.
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Not inside the emulators. Use: npm test'); process.exit(2); }
const base = 'http://localhost:8791';
const db = 'http://localhost:8085/v1/projects/walker-cs/databases/(default)/documents';
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
let fails = 0;
const ok = (cond, what) => { console.log((cond ? 'ok   ' : 'FAIL ') + what); if (!cond) fails++; };
const course = '/courses/web-database-spring/content';
console.log(execFileSync('node', ['tools/publish.mjs', 'web-database-spring'], { cwd: process.env.SITE, encoding: 'utf8' }).trim().split('\n').slice(-3).join('\n'));
const docs = (await (await fetch(db + course + '?pageSize=300', { headers: owner })).json()).documents;
const data = {};
for (const doc of docs) {
  const id = doc.name.split('/').pop();
  if (doc.fields.json) data[id] = JSON.parse(doc.fields.json.stringValue);
  if (id.startsWith('a_')) await fetch(db + course + '/' + id + '?updateMask.fieldPaths=open', { method: 'PATCH', headers: owner, body: JSON.stringify({ fields: { open: { booleanValue: true } } }) });
}
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
await ctx.route(/\/js\/course\.js/, r => r.fulfill({ status: 404, body: '' }));
const page = await ctx.newPage();
page.on('pageerror', e => ok(false, 'page error: ' + e.message));
page.on('response', r => { if (r.status() === 404 && /\/img\//.test(r.url())) ok(false, 'picture missing: ' + r.url()); });
await page.goto(base + '/?emulator=1');
await page.waitForSelector('#sign-in');
await fetch(db + '/students?documentId=kid@school.example', { method: 'POST', headers: owner, body: JSON.stringify({ fields: { courses: { arrayValue: { values: [{ stringValue: 'web-database-spring' }] } } } }) });
await page.evaluate(async () => { await firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({ sub: 'g-kid', email: 'kid@school.example', name: 'Test Kid', email_verified: true }))); });
const home = base + '/web-database/?term=spring&emulator=1';
await page.goto(home);
await page.waitForSelector('a.card');
const total = docs.filter(d => d.name.includes('/a_')).length;
ok(await page.locator('a.card').count() === total, total + ' activities are on the map');

const tasks = {
  'm1-hello-lab': ['console.log("I have", 3, "goals this semester:");\nconsole.log("a");', 'I have 3 goals this semester: hello.js:3:9'],
  'm1-profile-lab': ['const playerName = "Z";\nlet level = 2;\ndocument.getElementById("player-name").textContent = playerName;', 'Name: Z profile.js:6:9'],
  'm1-price-lab': ['const taxRate = 0.07;\nlet tax = subtotal * taxRate;\nconsole.log(total.toFixed(2));', 'Total for 2: 9.00 price.js:8:9']
};
for (const [id, work] of Object.entries(tasks)) {
  const lesson = data['a_' + id];
  const file = data['f_' + lesson.fileId];
  const lines = file.lines || file.file.lines;
  await page.goto(home + '#/lesson/' + id);
  for (let i = 0; i < lesson.steps.length; i++) {
    const step = lesson.steps[i];
    await page.waitForFunction(([n, all]) => document.querySelector('.lesson-title')?.innerText.includes('Step ' + n + ' of ' + all), [i + 1, lesson.steps.length], { timeout: 8000 });
    if (i === 0) {
      await page.click('#copy-page');
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      ok(copied.trim() === step.copy.code.trim() && copied.includes('<script src="' + lesson.path + '"></script>'), id + ': the page is shown and copies whole');
      await page.screenshot({ path: 'web-' + id + '.png', fullPage: true });
    }
    if (step.kind === 'type') {
      const code = lines.slice(step.from, step.to).join('\n').trim();
      const covered = await page.locator('#targetwrap.hidden').count() === 1;
      if (covered !== !!step.faded) ok(false, id + ' step ' + (i + 1) + ': the code is ' + (covered ? 'covered' : 'showing'));
      if (id === 'm1-hello-lab' && i === 1) {
        await page.fill('#input', "console.log('Hello, world!');");
        ok(/double quotation marks/.test(await page.innerText('#feedback')), 'single quotation marks get a clear message');
        await page.fill('#input', '');
      }
      await page.click('#input');
      await page.keyboard.type(code.split('\n').join(' '));
      const said = await page.innerText('#feedback');
      if (!/That matches/.test(said)) { ok(false, id + ' step ' + (i + 1) + ' did not match: ' + said); break; }
      await page.keyboard.press('Enter');
    } else if (step.kind === 'task') {
      await page.fill('#task-file', work[0]);
      await page.fill('#task-out-0', 'nothing');
      await page.click('#check-task');
      ok(/Not there yet/.test(await page.innerText('#feedback')), id + ': the task refuses the wrong output');
      await page.fill('#task-out-0', work[1]);
      await page.click('#check-task');
    } else await page.click('#next');
  }
  await page.waitForSelector('.kind-done', { timeout: 8000 });
  ok(/10 \/ 10 points/i.test(await page.innerText('.kind-done')), id + ': finished for 10 points');
}
// The first page of every other activity opens.
for (const doc of docs.filter(d => d.name.includes('/a_'))) {
  const id = doc.name.split('/a_').pop();
  await page.goto(home + '#/lesson/' + id);
  await page.waitForFunction((t) => document.querySelector('#app').innerText.includes(t), data['a_' + id].title, { timeout: 8000 }).catch(() => ok(false, id + ' did not open'));
}
await page.goto(home + '#/lesson/m1-repair-build');
await page.waitForTimeout(400);
await page.screenshot({ path: 'web-repair.png', fullPage: true });
ok(true, 'every activity opens');
await browser.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
