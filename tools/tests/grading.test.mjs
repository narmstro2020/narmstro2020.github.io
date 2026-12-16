import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Not inside the emulators. Use: npm test'); process.exit(2); }
const R = process.env.SITE;
const base = 'http://localhost:8791';
const fs = 'http://localhost:8085/v1/projects/walker-cs/databases/(default)/documents';
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
let fails = 0;
const ok = (cond, what) => { console.log((cond ? 'ok   ' : 'FAIL ') + what); if (!cond) fails++; };
const out = execFileSync('node', ['tools/publish.mjs', 'capstone-spring'], { cwd: R, encoding: 'utf8' });
console.log('   ' + out.trim().split('\n').filter(l => /Built|activities|waiting/.test(l)).join(' | '));
execFileSync('node', ['tools/publish.mjs', 'software-cloud-fall'], { cwd: R, encoding: 'utf8' });
const grade = (...a) => execFileSync('node', ['tools/grader/grade.mjs', ...a], { cwd: R, encoding: 'utf8' });

const key = JSON.parse((await (await fetch(fs + '/courses/capstone-spring/keys/course', { headers: owner })).json()).fields.json.stringValue).activities;
const quiz = key.find(a => a.type === 'quiz');
console.log('   check: ' + quiz.id + ', ' + quiz.key.length + ' questions, ' + quiz.points + ' points, ' + quiz.attempts + ' attempts');
const right = {}; quiz.key.forEach((k, i) => { right[i] = typeof k.answer === 'number' ? String(k.answer) : k.accept[0].text; });
const half = { ...right }; Object.keys(half).slice(0, Math.ceil(quiz.key.length / 2)).forEach(i => { half[i] = 'definitely wrong'; });

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext();
await ctx.route(/\/js\/(course|lessons)\.js/, r => r.fulfill({ status: 404, body: '' }));
const page = await ctx.newPage();
page.on('pageerror', e => { console.log('pageerror', e.message); fails++; });
await page.goto(base + '/?emulator=1');
await page.waitForSelector('#sign-in');
const uid = await page.evaluate(async () => (await firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({ sub: 'g-kid', email: 'kid@school.example', name: 'Kid One', email_verified: true })))).user.uid);
await fetch(fs + '/students?documentId=kid@school.example', { method: 'POST', headers: owner, body: JSON.stringify({ fields: { courses: { arrayValue: { values: [{ stringValue: 'capstone-spring' }] } } } }) });
// Assign the check (as the teacher would)
await fetch(fs + '/courses/capstone-spring/content/a_' + quiz.id + '?updateMask.fieldPaths=open', { method: 'PATCH', headers: owner, body: JSON.stringify({ fields: { open: { booleanValue: true } } }) });

await page.goto(base + '/capstone-csharp/?emulator=1');
await page.waitForSelector('a.card');
const sent = await page.evaluate(async ([id, answers]) => { const u = firebase.auth().currentUser; try { await Cloud.submitAttempt({ uid: u.uid, email: u.email }, id, 1, answers); return 'ok'; } catch (e) { return e.code; } }, [quiz.id, half]);
ok(sent === 'ok', 'student hands in attempt 1 (' + sent + ')');
const early = await page.evaluate(async () => { try { return await Cloud.loadGrades(firebase.auth().currentUser.uid); } catch (e) { return e.code; } });
ok(early === null, 'no grade exists before the job runs');

let log = grade();
console.log('   ' + log.trim().split('\n').filter(l => /capstone-spring: attempts/.test(l)).join(''));
ok(/capstone-spring: attempts handed in: 1 graded/.test(log), 'the job grades it in capstone-spring');
ok(/software-cloud-fall: attempts handed in: none/.test(log), 'and finds nothing in another course');
ok(!/kid@|Kid One/.test(log), 'the log names no student');
let g = await page.evaluate(async () => Cloud.loadGrades(firebase.auth().currentUser.uid));
const item = g.items[quiz.id];
const wantHalf = Math.round(quiz.points * (quiz.key.length - Math.ceil(quiz.key.length / 2)) / quiz.key.length * 100) / 100;
ok(item.earned === wantHalf, 'attempt 1 earns ' + item.earned + ' of ' + quiz.points + ' (expected ' + wantHalf + ')');
ok(item.reveal === null, 'answers are not revealed while an attempt remains');

if (quiz.attempts >= 2) {
  await page.evaluate(async ([id, answers]) => { const u = firebase.auth().currentUser; await Cloud.submitAttempt({ uid: u.uid, email: u.email }, id, 2, answers); }, [quiz.id, right]);
  grade('capstone-spring');
  g = await page.evaluate(async () => Cloud.loadGrades(firebase.auth().currentUser.uid));
  ok(g.items[quiz.id].earned === quiz.points, 'a perfect attempt 2 earns full points (' + g.items[quiz.id].earned + ')');
  ok(Array.isArray(g.items[quiz.id].reveal), 'and the answers are then revealed');
}
log = grade();
ok(/capstone-spring: attempts handed in: none/.test(log), 'running again grades nothing twice');
const tamper = await page.evaluate(async () => { try { await firebase.firestore().collection('courses').doc('capstone-spring').collection('grades').doc(firebase.auth().currentUser.uid).set({ items: {} }); return 'written'; } catch (e) { return e.code; } });
ok(tamper === 'permission-denied', 'a student cannot change their own grade');
await page.goto(base + '/capstone-csharp/?emulator=1#/grades');
await page.waitForTimeout(3000);
const text = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
console.log('   grades page: ' + text.slice(0, 260));
ok(text.includes(String(quiz.points)), 'the Grades page shows the score');
await page.screenshot({ path: 'grade-page.png', fullPage: true });
await browser.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
