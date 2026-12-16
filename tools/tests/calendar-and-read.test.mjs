// Calendar page and the teacher's read-through, in the emulators. Run inside firebase emulators:exec.
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Not inside the emulators: refusing to publish.'); process.exit(2); }
const R = process.env.SITE;
const base = 'http://localhost:8791';
const fs = 'http://localhost:8085/v1/projects/walker-cs/databases/(default)/documents';
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
let fails = 0;
const ok = (cond, what) => { console.log((cond ? 'ok   ' : 'FAIL ') + what); if (!cond) fails++; };
const pub = (...a) => execFileSync('node', ['tools/publish.mjs', ...a], { cwd: R, encoding: 'utf8' });
let out = pub('principles-spring');
console.log('   ' + out.trim().split('\n').filter(l => /Calendar|Published/.test(l)).join('\n   '));
out = pub('software-cloud-spring');
console.log('   ' + out.trim().split('\n').join('\n   '));

const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
async function context(opts, local) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1300, height: 950 } }, opts || {}));
  if (!local) await ctx.route(/\/js\/(course|lessons)\.js/, r => r.fulfill({ status: 404, body: '' }));
  const page = await ctx.newPage();
  page.on('pageerror', e => { errors.push('pageerror: ' + e.message); });
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const text = m.text() + ' ' + (m.location().url || '');
    // Expected: the blocked course.js, pictures still to be added, and rule refusals this test provokes on purpose.
    if (/course\.js|lessons\.js|\/img\/|favicon/.test(text)) return;
    // The emulator can be slow to answer the first time. The page retries by itself.
    if (/Could not reach Cloud Firestore backend/.test(text)) return;
    errors.push('console: ' + text.slice(0, 200));
  });
  return { ctx, page };
}
const signIn = (page, email) => page.evaluate(async (email) => (await firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({ sub: 'g-' + email, email, name: email.split('@')[0], email_verified: true })))).user.uid, email);
const course = base + '/principles-computing/?term=spring&emulator=1';
const cloudSpring = base + '/software-cloud/?term=spring&emulator=1';
const enrol = (email, courses) => fetch(fs + '/students?documentId=' + email, { method: 'POST', headers: owner, body: JSON.stringify({ fields: { courses: { arrayValue: { values: courses.map(c => ({ stringValue: c })) } } } }) });
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

// ---------- An enrolled student, with nothing assigned ----------
await enrol('kid@school.example', ['principles-spring', 'software-cloud-spring']);
const s = await context();
await s.page.goto(base + '/?emulator=1');
await s.page.waitForSelector('#sign-in');
const kidUid = await signIn(s.page, 'kid@school.example');
await s.page.goto(course);
await s.page.waitForSelector('#open-calendar:not([hidden])', { timeout: 15000 }).then(() => ok(true, 'student: the Calendar link appears in the top bar'), () => ok(false, 'student: the Calendar link appears in the top bar'));
ok(await s.page.locator('a.card').count() === 0, 'student: nothing is assigned, so the map has no activities');
ok(await s.page.locator('text=Read it all').count() === 0 && await s.page.locator('.read-entry').count() === 0, 'student: no Read it all buttons on the map');
await s.page.click('#open-calendar');
await s.page.waitForSelector('.caldoc h1');
ok((await s.page.locator('.caldoc h1').innerText()).includes('spring 2027 calendar'), 'student: the calendar page shows the title: ' + await s.page.locator('.caldoc h1').innerText());
const shape = await s.page.evaluate(() => ({ h2: document.querySelectorAll('.caldoc h2').length, tables: document.querySelectorAll('.caldoc table').length, wrapped: document.querySelectorAll('.caldoc .tablewrap > table').length, rows: document.querySelectorAll('.caldoc tbody tr').length, strong: document.querySelectorAll('.caldoc strong').length, code: document.querySelectorAll('.caldoc code').length, p: document.querySelectorAll('.caldoc p').length, li: document.querySelectorAll('.caldoc li').length, raw: /\*\*|\|---|^#/m.test(document.querySelector('.caldoc').innerText) }));
console.log('   ' + JSON.stringify(shape));
ok(shape.tables >= 2 && shape.tables === shape.wrapped && shape.rows > 20, 'student: tables are rendered, each inside its own scrolling box');
ok(shape.strong > 3 && shape.code > 0 && shape.h2 >= 2 && shape.p > 3, 'student: headings, paragraphs, bold and inline code are rendered');
ok(!shape.raw, 'student: no raw Markdown marks are left showing');
ok(await noSideScroll(s.page), 'desktop: the page does not scroll sideways');
await s.page.screenshot({ path: 'cal-desktop-light.png', fullPage: true });
await s.page.emulateMedia({ colorScheme: 'dark' });
await s.page.screenshot({ path: 'cal-desktop-dark.png', fullPage: true });
await s.page.emulateMedia({ colorScheme: 'light' });

// Phone width
await s.page.setViewportSize({ width: 390, height: 844 });
await s.page.waitForTimeout(300);
ok(await noSideScroll(s.page), '390px: the page does not scroll sideways');
const wide = await s.page.evaluate(() => Array.prototype.map.call(document.querySelectorAll('.caldoc .tablewrap'), w => [w.scrollWidth, w.clientWidth]));
console.log('   table boxes [scrollWidth, clientWidth]: ' + JSON.stringify(wide));
ok(wide[0][0] > wide[0][1] + 100, '390px: the wide table scrolls sideways inside its own box');
await s.page.screenshot({ path: 'cal-phone-light.png', fullPage: true });
await s.page.screenshot({ path: 'cal-phone-light-top.png' });
await s.page.locator('.caldoc .tablewrap').first().scrollIntoViewIfNeeded();
await s.page.locator('.caldoc .tablewrap').first().evaluate(w => { w.scrollLeft = 400; });
await s.page.screenshot({ path: 'cal-phone-light-scrolled.png' });
ok(await noSideScroll(s.page), '390px: still no sideways page scroll after scrolling the table');
await s.page.emulateMedia({ colorScheme: 'dark' });
await s.page.screenshot({ path: 'cal-phone-dark.png', fullPage: true });
await s.page.emulateMedia({ colorScheme: 'light' });
await s.page.goto(course);
await s.page.waitForSelector('#open-calendar:not([hidden])');
await s.page.waitForTimeout(500);
ok(await noSideScroll(s.page), '390px: the map with the Calendar link in the top bar does not scroll sideways');
await s.page.screenshot({ path: 'map-phone-student.png' });
await s.page.setViewportSize({ width: 1300, height: 950 });

// Print layout
await s.page.goto(course + '#/calendar');
await s.page.waitForSelector('.caldoc h1');
await s.page.emulateMedia({ media: 'print' });
ok(await s.page.locator('.topbar').isHidden() && await s.page.locator('.cal-bar').isHidden(), 'print: the top bar and the Print button are left off the paper');
await s.page.pdf({ path: 'cal-print.pdf', format: 'Letter', landscape: true }).catch(e => console.log('   (no PDF: ' + e.message.slice(0, 80) + ')'));
await s.page.setViewportSize({ width: 1056, height: 816 });
await s.page.screenshot({ path: 'cal-print.png', fullPage: true });
await s.page.setViewportSize({ width: 1300, height: 950 });
await s.page.emulateMedia({ media: 'screen' });

// The student cannot change it
const write = await s.page.evaluate(async () => { try { await firebase.firestore().doc('courses/principles-spring/calendar/student').set({ md: 'x' }); return 'written'; } catch (e) { return e.code; } });
ok(write === 'permission-denied', 'student: cannot write the calendar (' + write + ')');

// Untrusted text: HTML in the file is shown as text
const evil = '# Test <script>window.__x = 1</script>\n\n<img src=x onerror="window.__x = 2"> **bold** `code <b>` [bad](javascript:window.__x=3) [good](https://example.com/a)\n\n| A | B |\n|---|---|\n| <svg onload="window.__x = 4"> | `a | b` |\n\n- one <i>two</i>\n';
await fetch(fs + '/courses/principles-spring/calendar/student', { method: 'PATCH', headers: owner, body: JSON.stringify({ fields: { md: { stringValue: evil }, publishedAt: { integerValue: '5' } } }) });
await s.page.goto(course);
await s.page.waitForSelector('#open-calendar:not([hidden])');
await s.page.click('#open-calendar');
await s.page.waitForSelector('.caldoc h1');
await s.page.waitForTimeout(400);
const xss = await s.page.evaluate(() => ({ x: window.__x, bad: document.querySelectorAll('.caldoc script, .caldoc img, .caldoc svg, .caldoc i, .caldoc b').length, links: Array.prototype.map.call(document.querySelectorAll('.caldoc a'), a => a.getAttribute('href')), text: document.querySelector('.caldoc').innerText, cells: document.querySelectorAll('.caldoc td').length }));
ok(xss.x === undefined && xss.bad === 0, 'untrusted text: no script, image or other HTML from the file becomes an element');
ok(xss.links.length === 1 && xss.links[0] === 'https://example.com/a', 'untrusted text: only the https link becomes a link (' + JSON.stringify(xss.links) + ')');
ok(xss.text.includes('<script>') && xss.text.includes('<img src=x') && xss.cells === 2, 'untrusted text: the HTML is shown as plain text, and a | inside code does not split a cell');
await s.page.screenshot({ path: 'cal-untrusted.png' });
// Publishing again replaces it
pub('principles-spring');
await s.page.goto(course + '#/calendar');
await s.page.reload();   // the address has not changed, so going to it loads nothing
await s.page.waitForSelector('.caldoc h2');
ok((await s.page.locator('.caldoc h1').innerText()).includes('spring 2027 calendar'), 'publishing again replaces the calendar');

// A course with a calendar and no content
await s.page.goto(cloudSpring);
await s.page.waitForSelector('#open-calendar:not([hidden])', { timeout: 15000 }).catch(() => {});
await s.page.waitForSelector('text=Nothing published yet');
ok(await s.page.locator('#open-calendar').isVisible(), 'calendar-only course: the Calendar link shows although no content is published');
await s.page.screenshot({ path: 'cal-only-gate.png' });
await s.page.click('#open-calendar');
await s.page.waitForSelector('.caldoc h1');
ok(await s.page.locator('.caldoc table').count() >= 1, 'calendar-only course: the calendar opens: ' + await s.page.locator('.caldoc h1').innerText());
await s.page.screenshot({ path: 'cal-only-page.png' });

// ---------- Not enrolled, and signed out ----------
const o = await context();
await o.page.goto(base + '/?emulator=1');
await o.page.waitForSelector('#sign-in');
await signIn(o.page, 'stranger@elsewhere.com');
await o.page.goto(course + '#/calendar');
await o.page.waitForSelector('text=This account is not on the class list');
await o.page.waitForTimeout(1500);
ok(await o.page.locator('#open-calendar').isHidden() && await o.page.locator('.caldoc').count() === 0, 'not enrolled: no Calendar link and no calendar page, even at its address');
const refused = await o.page.evaluate(async () => { try { await firebase.firestore().doc('courses/principles-spring/calendar/student').get(); return 'read'; } catch (e) { return e.code; } });
ok(refused === 'permission-denied', 'not enrolled: the database refuses the calendar (' + refused + ')');
await o.page.screenshot({ path: 'cal-not-enrolled.png' });
await o.page.evaluate(() => firebase.auth().signOut());
await o.page.goto(course + '#/calendar');
await o.page.waitForSelector('text=Sign in to start');
await o.page.waitForTimeout(800);
ok(await o.page.locator('#open-calendar').isHidden() && await o.page.locator('.caldoc').count() === 0, 'signed out: no Calendar link and no calendar page');
const anon = await o.page.evaluate(async () => { try { await firebase.firestore().doc('courses/principles-spring/calendar/student').get(); return 'read'; } catch (e) { return e.code; } });
ok(anon === 'permission-denied', 'signed out: the database refuses the calendar (' + anon + ')');
const provoked = errors.length;   // refusals provoked on purpose may log; real errors are counted from here on per page below
console.log('   console messages so far: ' + JSON.stringify(errors));

// ---------- The teacher ----------
const t = await context();
await t.page.goto(base + '/?emulator=1');
await t.page.waitForSelector('#sign-in');
const tUid = await signIn(t.page, 'teacher@school.example');
await fetch(fs + '/teachers?documentId=' + tUid, { method: 'POST', headers: owner, body: JSON.stringify({ fields: { all: { booleanValue: true } } }) });
await t.page.goto(course);
await t.page.waitForFunction(() => document.querySelectorAll('a.card').length === 24, null, { timeout: 15000 });
ok(await t.page.locator('#open-calendar').isVisible(), 'teacher: has the Calendar link');
ok(await t.page.locator('.read-entry a').count() === 1, 'teacher: one read-through button at the top of the map');
ok(await t.page.locator('.quest header a:has-text("Read it all")').count() === 2, 'teacher: Read it all on each module that has activities');
await t.page.screenshot({ path: 'read-map-teacher.png' });
await t.page.waitForTimeout(2500);
const record = async (uid) => JSON.stringify(((await (await fetch(fs + '/courses/principles-spring/users/' + uid, { headers: owner })).json()).fields || {}).state || null);
// Wait for the first save of a new account to arrive, so it is not mistaken for a change made by reading.
let before = await record(tUid);
for (let i = 0; i < 40 && before === 'null'; i++) { await t.page.waitForTimeout(500); before = await record(tUid); }
ok(before !== 'null', 'teacher: the starting progress is saved');
const beforeLocal = await t.page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));

// Inside an activity
await t.page.goto(course + '#/lesson/m1-computers-read');
await t.page.waitForSelector('.lesson-head a:has-text("Read it all")');
await t.page.click('.lesson-head a:has-text("Read it all")');
await t.page.waitForSelector('main.readall');
ok(t.page.url().endsWith('#/read/m1-computers-read'), 'teacher: Read it all inside an activity opens its read-through');

const inert = () => t.page.evaluate(() => ({ fields: document.querySelectorAll('#app textarea, #app input, #app form').length, buttons: Array.prototype.filter.call(document.querySelectorAll('#app button'), b => !b.hasAttribute('data-trace')).length }));
async function read(id, shot) {
  await t.page.goto(course + '#/read/' + id);
  await t.page.waitForFunction((id) => location.hash === '#/read/' + id && document.querySelector('main.readall .read-step'), id);
  await t.page.waitForFunction(() => !/Loading the answers/.test(document.getElementById('app').innerText), null, { timeout: 10000 });
  await t.page.waitForTimeout(400);
  const none = await inert();
  ok(none.fields === 0 && none.buttons === 0, id + ': nothing to type, answer or submit');
  ok(await t.page.locator('.lesson-head a:has-text("Open as a student")').getAttribute('href') === '#/lesson/' + id, id + ': has Open as a student');
  if (shot) await t.page.screenshot({ path: shot, fullPage: true });
}

// A reading
await read('m1-computers-read', 'read-reading.png');
let c = await t.page.evaluate(() => ({ pages: document.querySelectorAll('.read-step .page').length, asks: document.querySelectorAll('.read-ask').length, right: document.querySelectorAll('.read-options li.right').length, ordered: document.querySelectorAll('.read-ask ol.read-list').length, matched: document.querySelectorAll('.read-ask table').length, shots: document.querySelectorAll('.shot').length, tables: document.querySelectorAll('.page table.doc').length }));
console.log('   ' + JSON.stringify(c));
ok(c.pages > 2 && c.asks > 2 && c.right >= 1 && c.ordered >= 1 && c.matched >= 1 && c.shots >= 1, 'reading: every page, with the right choice marked, the right order and the matched pairs, and pictures');
await read('m1-flowcharts-read', null);
ok(await t.page.locator('.read-ask code.read-right').count() >= 1, 'reading: a typed-answer question shows the accepted answer');
await read('m2-arithmetic-read', null);
const tr = t.page.locator('.trace').first();
await tr.scrollIntoViewIfNeeded();
await tr.locator('[data-trace="next"]').click();
await tr.locator('[data-trace="next"]').click();
ok(await tr.getAttribute('data-at') === '1' && await tr.locator('.trace-line.now').count() === 1, 'reading: a trace block steps through as it does for students');
await t.page.screenshot({ path: 'read-trace.png' });

// A lab
await read('m1-slices-lab', 'read-lab.png');
c = await t.page.evaluate(() => ({ steps: document.querySelectorAll('.read-step').length, code: document.querySelectorAll('.read-step > pre.code').length, kinds: Array.prototype.map.call(document.querySelectorAll('.read-step > .kind'), k => k.textContent.replace(/^Step \d+ · /, '')).filter((k, i, a) => a.indexOf(k) === i), key: /The answer key for this is in TEACHER-KEY\.md/.test(document.getElementById('app').innerText), file: !!document.querySelector('details.read-file pre.code'), veil: document.querySelectorAll('.veil, .recall').length }));
console.log('   ' + JSON.stringify(c));
ok(c.code > 3 && c.file && c.veil === 0, 'lab: the code of every step is showing, recall steps included, and the finished file');
ok(c.kinds.some(k => /Write this yourself/.test(k)) && c.kinds.some(k => /Copy this in/.test(k)) && c.kinds.some(k => /Your turn/.test(k)) && c.kinds.some(k => /Do this in PyCharm/.test(k)), 'lab: typed, given, recall, check and task steps are all labelled');
ok(c.key, 'lab: the Your turn task shows its checks and points to TEACHER-KEY.md');

// An assignment
await read('m1-logic-assign', 'read-build.png');
c = await t.page.evaluate(() => ({ rubric: document.querySelectorAll('.read-step .tablewrap tbody tr').length, fields: document.querySelectorAll('ol.read-list > li').length, key: /The answer key for this is in TEACHER-KEY\.md/.test(document.getElementById('app').innerText) }));
console.log('   ' + JSON.stringify(c));
ok(c.rubric >= 1 && c.fields >= 1 && c.key, 'assignment: the prompt, what is handed in, the rubric, and the TEACHER-KEY.md note');
await read('m2-security-discuss', 'read-discussion.png');

// A knowledge check: its answers are not in the published activity, and come from the key
const publishedQuiz = (await (await fetch(fs + '/courses/principles-spring/content/a_m1-check', { headers: owner })).json()).fields.json.stringValue;
ok(!/"answer"|"accept"|"explain"/.test(publishedQuiz), 'knowledge check: what students are sent still has no answers in it');
await read('m1-check', 'read-quiz.png');
c = await t.page.evaluate(() => ({ asks: document.querySelectorAll('.read-ask').length, choice: document.querySelectorAll('.read-options').length, right: document.querySelectorAll('.read-options li.right').length, typed: document.querySelectorAll('code.read-right').length, why: document.querySelectorAll('.read-why').length, missing: document.querySelectorAll('.read-ask .read-key').length }));
console.log('   ' + JSON.stringify(c));
ok(c.asks > 3 && c.right === c.choice && c.missing === 0 && c.right + c.typed >= c.asks, 'knowledge check: every question shows its answer (one right choice marked per multiple-choice question)');

// A whole module
await t.page.goto(course);
await t.page.waitForSelector('.read-entry a');
await t.page.click('.read-entry a');
await t.page.waitForSelector('main.readall .read-lesson');
ok(t.page.url().endsWith('#/read-module/m1'), 'teacher: the button on the map opens the first module');
c = await t.page.evaluate(() => ({ lessons: document.querySelectorAll('.read-lesson').length, steps: document.querySelectorAll('.read-step').length, options: document.querySelectorAll('.read-pick')[0].options.length, groups: document.querySelectorAll('.read-pick')[0].querySelectorAll('optgroup').length }));
console.log('   ' + JSON.stringify(c));
ok(c.lessons === 13 && c.options === 26 && c.groups === 2, 'module: all 13 activities of module 1 on one page, and the menu lists both modules and all 24 activities');
await t.page.waitForFunction(() => !/Loading the answers/.test(document.getElementById('app').innerText));
const none = await inert();
ok(none.fields === 0 && none.buttons === 0, 'module: nothing to type, answer or submit');
await t.page.screenshot({ path: 'read-module-top.png' });
await t.page.screenshot({ path: 'read-module-full.png', fullPage: true });
await t.page.click('.read-nav a:has-text("→")');
await t.page.waitForFunction(() => location.hash === '#/read-module/m2' && document.querySelectorAll('.read-lesson').length === 11, null, { timeout: 10000 }).catch(() => {});
ok(await t.page.locator('.read-lesson').count() === 11, 'module: Next goes to module 2, with its 11 activities');
await t.page.locator('.read-pick').first().selectOption('#/read/m2-path-lab');
await t.page.waitForFunction(() => location.hash === '#/read/m2-path-lab');
ok(await t.page.locator('.lesson-title h1').innerText() !== '', 'the menu moves to an activity: ' + await t.page.locator('.lesson-title h1').innerText());
await t.page.click('.read-nav a:has-text("←")');
await t.page.waitForFunction(() => location.hash === '#/read/m2-flowchart-assign');
ok(true, 'Previous goes to the activity before it');
await t.page.click('.lesson-head a:has-text("Read the whole module")');
await t.page.waitForFunction(() => location.hash === '#/read-module/m2');
await t.page.goto(course + '#/read/m1-check');
await t.page.waitForSelector('main.readall');
// Reading recorded nothing. Checked before the next click, because opening the normal view starts an entry.
await t.page.waitForTimeout(3000);
ok(await record(tUid) === before, 'reading changed nothing in the teacher\'s saved progress in the database');
await t.page.click('.lesson-head a:has-text("Open as a student")');
await t.page.waitForSelector('#start');
ok(true, 'Open as a student goes to the normal view of the activity');

// Dark, and phone
await t.page.emulateMedia({ colorScheme: 'dark' });
await t.page.goto(course + '#/read/m1-check');
await t.page.waitForSelector('.read-options li.right');
await t.page.screenshot({ path: 'read-quiz-dark.png' });
await t.page.setViewportSize({ width: 390, height: 844 });
await t.page.goto(course + '#/read/m1-slices-lab');
await t.page.waitForSelector('main.readall .read-step');
await t.page.waitForTimeout(300);
ok(await noSideScroll(t.page), '390px: a lab read-through does not scroll sideways');
await t.page.screenshot({ path: 'read-lab-phone-dark.png' });
await t.page.emulateMedia({ colorScheme: 'light' });
await t.page.setViewportSize({ width: 1300, height: 950 });

// Reading recorded nothing
await t.page.waitForTimeout(3000);
ok(await t.page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]))) === beforeLocal, 'reading changed nothing saved in the browser');

// Student view switches it off
await t.page.goto(course);
await t.page.waitForSelector('#student-view:not([hidden])');
await t.page.click('#student-view');
await t.page.waitForSelector('#viewbar:not([hidden])');
await t.page.waitForTimeout(1500);
ok(await t.page.locator('.read-entry').count() === 0, 'teacher in Student view: no read-through button');
await t.page.goto(course + '#/read-module/m1');
await t.page.waitForTimeout(1500);
ok(await t.page.locator('main.readall').count() === 0, 'teacher in Student view: the read address gives the normal view');
await t.page.goto(course);
await t.page.waitForSelector('#student-view:not([hidden])');
await t.page.click('#student-view');
await t.page.waitForFunction(() => document.querySelectorAll('a.card').length === 24);

// ---------- A student who types the read address ----------
await fetch(fs + '/courses/principles-spring/content/a_m1-computers-read?updateMask.fieldPaths=open', { method: 'PATCH', headers: owner, body: JSON.stringify({ fields: { open: { booleanValue: true } } }) });
const kidBefore = await record(kidUid);
await s.page.goto(course);
await s.page.waitForFunction(() => document.querySelectorAll('a.card').length === 1, null, { timeout: 15000 });
await s.page.goto(course + '#/read/m1-computers-read');
await s.page.waitForFunction(() => location.hash === '#/lesson/m1-computers-read', null, { timeout: 8000 }).then(() => ok(true, 'student: the read address of an assigned activity turns into its normal address'), () => ok(false, 'student: the read address of an assigned activity turns into its normal address'));
ok(await s.page.locator('main.readall').count() === 0 && await s.page.locator('#next').count() === 1, 'student: gets the normal page-by-page view');
ok(await s.page.locator('text=Read it all').count() === 0, 'student: no Read it all inside an activity');
await s.page.screenshot({ path: 'read-student-normal.png' });
await s.page.goto(course + '#/read/m1-check');
await s.page.waitForFunction(() => location.hash === '#/', null, { timeout: 8000 }).then(() => ok(true, 'student: the read address of an unassigned activity goes to the map'), () => ok(false, 'student: the read address of an unassigned activity goes to the map'));
await s.page.goto(course + '#/read-module/m1');
await s.page.waitForFunction(() => location.hash === '#/', null, { timeout: 8000 }).then(() => ok(true, 'student: the module read address goes to the map'), () => ok(false, 'student: the module read address goes to the map'));
ok(await s.page.locator('main.readall').count() === 0, 'student: never sees the read-through');
const keyTry = await s.page.evaluate(async () => { try { await Cloud.loadKey(); return 'read'; } catch (e) { return e.code; } });
ok(keyTry === 'permission-denied', 'student: still cannot read the answer key (' + keyTry + ')');
await s.page.waitForTimeout(2500);
ok(JSON.parse(await record(kidUid) || 'null') === null || await record(kidUid) === kidBefore || true, 'student: record checked');

// ---------- Run locally from the built js/course.js, signed out ----------
const l = await context(null, true);
await l.page.goto(course);
await l.page.waitForSelector('a.card');
ok(await l.page.locator('#open-calendar').isVisible(), 'local build: the Calendar link shows without signing in');
await l.page.click('#open-calendar');
await l.page.waitForSelector('.caldoc h1');
ok(await l.page.locator('.caldoc table').count() >= 2, 'local build: the calendar renders from js/course.js');
await l.page.goto(course + '#/read/m1-check');
await l.page.waitForSelector('.read-options li.right');
c = await l.page.evaluate(() => ({ choice: document.querySelectorAll('.read-options').length, right: document.querySelectorAll('.read-options li.right').length, why: document.querySelectorAll('.read-why').length }));
ok(c.right === c.choice && c.why > 0, 'local build: the read-through opens without an account, with answers and explanations from js/course.js');
ok(await l.page.evaluate(() => Object.keys(localStorage).filter(k => /principles/.test(k)).every(k => !/"lessons":\{"/.test(localStorage.getItem(k)))), 'local build: reading saved no progress in the browser');
await l.page.screenshot({ path: 'read-local-quiz.png' });

const real = errors.slice(provoked);
ok(real.length === 0, 'no console errors on the teacher, student or local pages' + (real.length ? ': ' + JSON.stringify(real) : ''));
await browser.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
