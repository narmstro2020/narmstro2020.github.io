#!/usr/bin/env node
// The grading job for every course on the shared project.
//
// Each run, for each course that has been published:
//   1. scores the knowledge check attempts students have handed in since the last run,
//   2. records the coding labs students have finished,
//   3. records the scores the teacher has given to build activities,
//   4. writes the results to courses/<id>/grades/<account ID>, which students can read but never change,
//   5. sends any grade Canvas does not have yet to its Canvas assignment.
//
// It is safe to run as often as you like: an attempt is scored once and a grade is sent once.
// The log never names a student.
//
//   node grade.mjs                 every course
//   node grade.mjs capstone-spring only the courses named
//
// Settings come from the environment:
//   FIREBASE_SERVICE_ACCOUNT   the service account key file's contents (JSON). Without it, on your
//                              own computer, the job signs in with the saved "firebase login".
//   CANVAS_BASE_URL            for example https://yourschool.instructure.com
//   CANVAS_TOKEN               a Canvas access token for a teacher in those courses
//   CANVAS_COURSES             which Canvas course each site course sends to, as JSON:
//                              {"capstone-spring": "12345", "principles-spring": "23456"}
// A course that is not in CANVAS_COURSES is graded, but nothing is sent to Canvas for it.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
import { applySubmission, applyLab, applyScore, settle, unsynced } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

function projectId() {
  return JSON.parse(fs.readFileSync(path.join(here, '../../.firebaserc'), 'utf8')).projects.default;
}

// The saved login of the Firebase command line tool, as a credential. For running on your own computer.
function savedLogin() {
  const require = createRequire(import.meta.url);
  const tools = path.join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'firebase-tools/lib');
  const account = require(path.join(tools, 'auth')).getGlobalDefaultAccount();
  if (!account || !account.tokens || !account.tokens.refresh_token) throw new Error('Not signed in. Run "firebase login" in Terminal, or set FIREBASE_SERVICE_ACCOUNT.');
  const api = require(path.join(tools, 'api'));
  return { type: 'authorized_user', client_id: api.clientId(), client_secret: api.clientSecret(), refresh_token: account.tokens.refresh_token };
}

function connect() {
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    initializeApp({ projectId: process.env.GCLOUD_PROJECT || projectId() });
  } else if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  } else {
    return new Firestore({ projectId: projectId(), credentials: savedLogin() });
  }
  return getFirestore();
}

// ---------- Canvas ----------

// The Canvas course one site course sends its grades to, or null if it has none.
function canvasSettings(courseId) {
  const { CANVAS_BASE_URL: base, CANVAS_TOKEN: token, CANVAS_COURSES: courses } = process.env;
  if (!base && !token && !courses) return null;
  if (!base || !token || !courses) throw new Error('Set all three of CANVAS_BASE_URL, CANVAS_TOKEN and CANVAS_COURSES, or none of them.');
  let map;
  try { map = JSON.parse(courses); } catch (error) { throw new Error('CANVAS_COURSES is not valid JSON.'); }
  if (!map[courseId]) return null;
  return { base: base.replace(/\/+$/, ''), course: String(map[courseId]), token };
}

async function canvasFetch(canvas, url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { Authorization: 'Bearer ' + canvas.token, ...(options.headers || {}) }
  });
  if (!response.ok) throw new Error('Canvas answered ' + response.status + ' for ' + (options.method || 'GET') + ' ' + new URL(url).pathname);
  return response;
}

// Every student in the Canvas course, by lower-case email and login. Follows Canvas's paging links.
async function canvasRoster(canvas) {
  const byEmail = new Map();
  let url = `${canvas.base}/api/v1/courses/${canvas.course}/users?enrollment_type[]=student&include[]=email&per_page=100`;
  while (url) {
    const response = await canvasFetch(canvas, url);
    for (const user of await response.json()) {
      for (const address of [user.email, user.login_id]) {
        if (address) byEmail.set(String(address).toLowerCase(), user.id);
      }
    }
    const next = (response.headers.get('link') || '').split(',').find((part) => /rel="next"/.test(part));
    url = next ? next.match(/<([^>]+)>/)[1] : null;
  }
  return byEmail;
}

async function canvasPostGrade(canvas, assignment, userId, points) {
  const url = `${canvas.base}/api/v1/courses/${canvas.course}/assignments/${assignment}/submissions/${userId}`;
  await canvasFetch(canvas, url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ 'submission[posted_grade]': String(points) }).toString()
  });
}

// ---------- One run ----------

// Grades one course. Its data is under courses/<courseId>.
export async function run(root, courseId, log = console.log) {
  const db = root.collection('courses').doc(courseId);
  const keysDoc = await db.collection('keys').doc('course').get();
  if (!keysDoc.exists) return null;   // nothing graded has been published in this course
  const activities = {};
  for (const activity of JSON.parse(keysDoc.data().json).activities) activities[activity.id] = activity;

  const grades = new Map();   // account ID -> grades document
  const before = new Map();   // account ID -> the document as stored, to see what changed
  for (const doc of (await db.collection('grades').get()).docs) {
    grades.set(doc.id, doc.data());
    before.set(doc.id, JSON.stringify(doc.data()));
  }
  const gradesFor = (uid) => {
    if (!grades.has(uid)) grades.set(uid, { uid, email: '', name: '', items: {} });
    return grades.get(uid);
  };

  // 1. Knowledge check attempts, oldest first so that attempt 1 is always scored before attempt 2.
  const pending = (await db.collection('submissions').where('graded', '==', false).get()).docs
    .sort((a, b) => (a.data().attempt - b.data().attempt) || ((a.data().t || 0) - (b.data().t || 0)));
  const outcomes = {};
  const marked = [];
  for (const doc of pending) {
    const submission = doc.data();
    // The security rules guarantee the document's name starts with the account that wrote it.
    const uid = doc.id.split('__')[0];
    const student = gradesFor(uid);
    if (submission.email) student.email = String(submission.email).toLowerCase();
    const status = applySubmission(student, activities[submission.quiz], submission);
    outcomes[status] = (outcomes[status] || 0) + 1;
    marked.push({ ref: doc.ref, status });
  }

  // 2. Finished labs, and each student's name and email, from their progress document.
  const labs = Object.values(activities).filter((activity) => activity.type === 'lab');
  let labsRecorded = 0;
  for (const doc of (await db.collection('users').get()).docs) {
    const record = doc.data();
    const lessons = (record.state && record.state.lessons) || {};
    const finished = labs.filter((lab) => lessons[lab.id] && lessons[lab.id].done);
    if (!finished.length && !grades.has(doc.id)) continue;
    const student = gradesFor(doc.id);
    if (record.email) student.email = String(record.email).toLowerCase();
    if (record.name) student.name = record.name;
    for (const lab of finished) if (applyLab(student, lab, lessons[lab.id])) labsRecorded++;
  }

  // 2b. Build activities, scored by the teacher on the site's Hand-ins page.
  // Only teachers can write to the scores collection (see the site's firestore.rules).
  let scoresRecorded = 0;
  for (const doc of (await db.collection('scores').get()).docs) {
    const score = doc.data();
    const activity = activities[score.activity];
    if (!activity || !score.uid) continue;
    if (applyScore(gradesFor(score.uid), activity, score)) scoresRecorded++;
  }
  // A student scored before finishing any lab still needs a name and email for Canvas.
  for (const student of grades.values()) {
    if (student.email) continue;
    const record = await db.collection('users').doc(student.uid).get();
    if (record.exists && record.data().email) {
      student.email = String(record.data().email).toLowerCase();
      if (record.data().name) student.name = record.data().name;
    }
  }

  for (const student of grades.values()) settle(student, activities);

  // 3. Save the scores before talking to Canvas, so a Canvas problem never loses a score.
  const saveChanged = async () => {
    let saved = 0;
    for (const [uid, student] of grades) {
      const now = JSON.stringify(student);
      if (before.get(uid) === now) continue;
      student.updatedAt = Date.now();
      await db.collection('grades').doc(uid).set(student);
      before.set(uid, JSON.stringify(student));
      saved++;
    }
    return saved;
  };
  let saved = await saveChanged();
  for (const { ref, status } of marked) await ref.update({ graded: true, status, gradedAt: Date.now() });

  // 4. Canvas.
  const canvas = canvasSettings(courseId);
  let sent = 0;
  let unmatched = 0;
  let failed = 0;
  if (canvas) {
    const waiting = [...grades.values()].map((student) => ({ student, todo: unsynced(student, activities) })).filter((x) => x.todo.length);
    if (waiting.length) {
      const roster = await canvasRoster(canvas);
      for (const { student, todo } of waiting) {
        const userId = roster.get(student.email);
        if (!userId) { unmatched++; continue; }
        for (const grade of todo) {
          try {
            await canvasPostGrade(canvas, grade.assignment, userId, grade.earned);
            Object.assign(student.items[grade.id], { synced: grade.earned, syncedTo: grade.assignment, syncedAt: Date.now() });
            sent++;
          } catch (error) {
            failed++;
            log('Could not send a grade for assignment ' + grade.assignment + ': ' + error.message);
          }
        }
      }
      saved += await saveChanged();
    }
  }

  const summary = Object.entries(outcomes).map(([status, n]) => `${n} ${status}`).join(', ') || 'none';
  log(`${courseId}: attempts handed in: ${summary}. Labs recorded: ${labsRecorded}. Teacher scores recorded: ${scoresRecorded}. Grade records saved: ${saved}.`);
  log(canvas
    ? `${courseId}: Canvas: ${sent} grade(s) sent, ${failed} failed, ${unmatched} student(s) not found in the Canvas course by email.`
    : `${courseId}: Canvas is not set up for this course, so nothing was sent.`);
  return { outcomes, labsRecorded, scoresRecorded, saved, sent, unmatched, failed };
}

// Every course with data on the project, or just the ones named.
export async function runAll(root, only = [], log = console.log) {
  const ids = only.length ? only : (await root.collection('courses').listDocuments()).map((doc) => doc.id).sort();
  let failed = 0;
  let graded = 0;
  for (const id of ids) {
    const result = await run(root, id, log);
    if (!result) { if (only.length) log(id + ': nothing graded has been published.'); continue; }
    graded++;
    failed += result.failed;
  }
  if (!graded) log('No course has graded work published yet. Nothing to do.');
  return { failed };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runAll(connect(), process.argv.slice(2)).then((result) => {
    if (result.failed) process.exitCode = 1;
  }, (error) => {
    // Print the message only: a full error object could carry request details.
    console.error('The grading job stopped: ' + error.message);
    process.exitCode = 1;
  });
}
