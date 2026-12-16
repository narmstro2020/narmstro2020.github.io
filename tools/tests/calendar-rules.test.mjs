// Rules for courses/<course>/calendar/student. Run inside the emulators: node calendar-rules.test.mjs <firestore.rules>
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import fs from 'node:fs';
const env = await initializeTestEnvironment({ projectId: 'walker-cs', firestore: { rules: fs.readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await db.doc('teachers/admin1').set({ all: true });
  await db.doc('teachers/teach2').set({ courses: ['capstone'] });
  await db.doc('students/amy@school.org').set({ courses: ['principles'] });
  await db.doc('students/ben@school.org').set({ courses: ['principles', 'capstone'] });
  await db.doc('students/gone@school.org').set({ courses: [] });
  // principles: a calendar, and content with nothing assigned. empty: a calendar and no content at all.
  await db.doc('courses/principles/content/meta').set({ title: 'P', open: true });
  await db.doc('courses/principles/content/a_one').set({ json: '{}', open: false });
  await db.doc('courses/principles/calendar/student').set({ md: '# P', publishedAt: 1 });
  await db.doc('courses/capstone/calendar/student').set({ md: '# C', publishedAt: 1 });
});
const as = (uid, email) => env.authenticatedContext(uid, { email }).firestore();
const amy = as('amy', 'amy@school.org'), amyCaps = as('amy', 'Amy@School.org'), ben = as('ben', 'ben@school.org');
const out = as('zed', 'zed@elsewhere.com'), gone = as('gone', 'gone@school.org');
const admin = as('admin1', 'teacher@school.org'), t2 = as('teach2', 'other@school.org'), anon = env.unauthenticatedContext().firestore();
let n = 0, bad = 0;
async function t(name, p) { n++; try { await p; console.log('ok   ' + name); } catch (e) { bad++; console.error('FAIL ' + name + ': ' + String(e.message).slice(0, 140)); } }
const cal = (db, course = 'principles') => db.doc('courses/' + course + '/calendar/student');

await t('enrolled student reads the calendar', assertSucceeds(cal(amy).get()));
await t('enrolled student reads it with capitals in the email', assertSucceeds(cal(amyCaps).get()));
await t('...even though nothing is assigned (the activity itself is refused)', assertFails(amy.doc('courses/principles/content/a_one').get()));
await t('enrolled student can list the calendar collection', assertSucceeds(amy.collection('courses/principles/calendar').get()));
await t('student in two courses reads both calendars', assertSucceeds(cal(ben, 'capstone').get()));
await t('student cannot read the calendar of a course they are not in', assertFails(cal(amy, 'capstone').get()));
await t('signed-in user who is not enrolled cannot read it', assertFails(cal(out).get()));
await t('student with an empty course list cannot read it', assertFails(cal(gone).get()));
await t('signed-out user cannot read it', assertFails(cal(anon).get()));
await t('signed-out user cannot list it', assertFails(anon.collection('courses/principles/calendar').get()));
await t('enrolled student reads a calendar that does not exist yet (gets nothing)', assertSucceeds(amy.doc('courses/principles/calendar/other').get()));

await t('student cannot write the calendar', assertFails(cal(amy).set({ md: 'hacked' })));
await t('student cannot update the calendar', assertFails(cal(amy).update({ md: 'hacked' })));
await t('student cannot delete the calendar', assertFails(cal(amy).delete()));
await t('student cannot add another calendar document', assertFails(amy.doc('courses/principles/calendar/extra').set({ md: 'x' })));
await t('outsider cannot write the calendar', assertFails(cal(out).set({ md: 'x' })));
await t('signed-out user cannot write the calendar', assertFails(cal(anon).set({ md: 'x' })));

await t('admin teacher reads the calendar', assertSucceeds(cal(admin).get()));
await t('admin teacher writes the calendar', assertSucceeds(cal(admin).set({ md: '# new', publishedAt: 2 })));
await t('course teacher reads own course calendar', assertSucceeds(cal(t2, 'capstone').get()));
await t('course teacher writes own course calendar', assertSucceeds(cal(t2, 'capstone').set({ md: '# new', publishedAt: 2 })));
await t('course teacher cannot read another course calendar', assertFails(cal(t2).get()));
await t('course teacher cannot write another course calendar', assertFails(cal(t2).set({ md: 'x' })));
await t('admin teacher deletes the calendar', assertSucceeds(cal(admin).delete()));

console.log(bad ? `${bad} of ${n} calendar rules tests FAILED` : `${n} calendar rules tests passed.`);
await env.cleanup();
process.exit(bad ? 1 : 0);
