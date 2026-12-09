#!/usr/bin/env node
// Builds a course from its content folder and publishes it to the class, in one command.
// No local web server and no Publish button.
//
//   node tools/publish.mjs <course id>            build, then publish the content and the calendar
//   node tools/publish.mjs <course id> --site     also put the site itself (pages, pictures) online
//   node tools/publish.mjs <course id> --dry-run  build and report, but publish nothing
//   node tools/publish.mjs --site                 only put the site online
//
// Publishing does not assign anything. A new activity stays hidden from students until it is
// ticked under Assign work on the course's Class page. One that was already assigned stays assigned.
//
// Where each course's content folder is on this computer is listed in tools/publish.local.json,
// which is not committed (see tools/publish.example.json).
//
// A course can also have a student calendar: "calendar" in tools/publish.local.json is the path
// of a Markdown file. It is published with the course, to courses/<course id>/calendar/student,
// and every student in the course can read it on the course's Calendar page. Publishing again
// replaces it. A course with a calendar and no content folder yet publishes only its calendar.
//
// It signs in as whoever ran "firebase login" on this computer, using the Firebase command line
// tool, so that account must be an owner or editor of the project.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flags = new Set(args.filter(a => a.startsWith('--') && !a.startsWith('--content=')));
const courseId = args.find(a => !a.startsWith('--'));
const dryRun = flags.has('--dry-run');

function fail(message) {
  console.error('\n' + message + '\n');
  process.exit(1);
}

const project = JSON.parse(fs.readFileSync(path.join(root, '.firebaserc'), 'utf8')).projects.default;

function deploySite() {
  console.log('Putting the site online…');
  execFileSync('firebase', ['deploy', '--only', 'hosting', '--project', project], { cwd: root, stdio: 'inherit' });
}

if (!courseId) {
  if (flags.has('--site') && !dryRun) { deploySite(); process.exit(0); }
  fail('Say which course to publish, for example: node tools/publish.mjs principles');
}

// ---------- Which course ----------

function loadInSandbox(file, sandbox) {
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
  return sandbox.window;
}

const catalog = loadInSandbox(path.join(root, 'js/courses.js'), { window: {} }).COURSES;
const course = catalog.find(c => c.id === courseId);
if (!course) fail('There is no course "' + courseId + '" in js/courses.js. The courses are: ' + catalog.map(c => c.id).join(', '));
// Two semesters of a course share one page folder, told apart by ?term= in the address.
const pageFolder = course ? course.path.split('?')[0] : '';
if (!course.shared) fail(course.name + ' is not on the shared project yet, so this command cannot publish it.');

// --content= is for tests: it builds from another folder.
const override = args.find(a => a.startsWith('--content='));
const localFile = path.join(root, 'tools/publish.local.json');
if (!override && !fs.existsSync(localFile)) fail('Missing tools/publish.local.json. Copy tools/publish.example.json and fill in the content folders.');
const local = fs.existsSync(localFile) ? JSON.parse(fs.readFileSync(localFile, 'utf8'))[courseId] : null;
const hasContent = !!(override || (local && local.content));
const calendarFile = local && local.calendar ? path.resolve(root, local.calendar) : null;
if (!hasContent && !calendarFile) fail('tools/publish.local.json has no content folder for "' + courseId + '".');
const content = hasContent ? path.resolve(root, override ? override.slice(10) : local.content) : null;
if (hasContent && !fs.existsSync(content)) fail('The content folder does not exist: ' + content);

// ---------- The student calendar ----------

let calendar = null;
if (calendarFile) {
  if (!fs.existsSync(calendarFile)) fail('The calendar file does not exist: ' + calendarFile);
  calendar = fs.readFileSync(calendarFile, 'utf8').replace(/\r\n/g, '\n');
  if (calendar.trim() === '') fail('The calendar file is empty: ' + calendarFile);
  if (Buffer.byteLength(calendar) > 900000) fail('The calendar is too big to store (' + Math.round(Buffer.byteLength(calendar) / 1024) + ' KB, the limit is about 900).');
}

// ---------- Build ----------

// A course folder with a builder of its own (DigiLib Mastery) uses it, with its own player's rules
// for what gets stored. Every other course uses the shared player's builder.
const ownBuilder = path.join(root, pageFolder, 'tools/build-lessons.mjs');
const own = fs.existsSync(ownBuilder);
// The Calendar page belongs to the shared player. A course with a player of its own has none.
if (own && calendarFile) fail(course.name + ' has its own player, which has no Calendar page. Take "calendar" out of tools/publish.local.json for "' + courseId + '".');

let docs = {};
let key = null;
let follow = null;
let ids = [];
if (hasContent) {
  const outFile = path.join(root, pageFolder, own ? 'js/lessons.js' : 'js/course.js');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  console.log('Building ' + course.name + ' from ' + content);
  try {
    // "args" in publish.local.json are extra build options, such as where the source code is.
    const extra = (local && local.args) || [];
    // The calendar goes into the built file too, so the site run from this computer shows it.
    if (calendarFile) extra.push('--calendar=' + calendarFile);
    if (own) execFileSync('node', [ownBuilder, '--content=' + content, ...extra], { cwd: path.join(root, pageFolder), stdio: 'inherit' });
    else execFileSync('node', [path.join(root, 'capstone-csharp/tools/build-course.mjs'), '--content=' + content, '--out=' + outFile, ...extra],
      { cwd: path.join(root, 'capstone-csharp'), stdio: 'inherit' });
  } catch (error) {
    fail('The build failed, so nothing was published. Fix what it reported and run this again.');
  }

  const built = loadInSandbox(outFile, { window: {} }).COURSE;
  const cloud = loadInSandbox(path.join(root, own ? pageFolder : 'capstone-csharp', 'js/cloud.js'), { window: {} }).Cloud;
  ({ docs, key, follow } = cloud.courseDocs(built));
  ids = Object.keys(docs);
  console.log(own ? Object.keys(built.lessons).length + ' lessons in ' + (ids.length - 1) + ' files.'
    : ids.filter(id => id.startsWith('a_')).length + ' activities, ' + ids.filter(id => id.startsWith('f_')).length + ' lab files.');

  for (const id of ids) {
    const size = Buffer.byteLength(JSON.stringify(docs[id]));
    if (size > 900000) fail('"' + id.slice(2) + '" is too big to store (' + Math.round(size / 1024) + ' KB, the limit is about 900). Split it up.');
  }
} else {
  console.log(course.name + ' (' + courseId + ') has no content folder in tools/publish.local.json yet, so only its calendar is published.');
}

const calendarPath = 'courses/' + courseId + '/calendar/student';
if (calendar) {
  console.log('Calendar: ' + calendarFile + ' (' + calendar.split('\n').length + ' lines, ' +
    (Buffer.byteLength(calendar) / 1024).toFixed(1) + ' KB) ' + (dryRun ? 'would go' : 'goes') + ' to ' + calendarPath + ', for every student in the course.');
} else if (!own) {
  console.log('Calendar: none listed for "' + courseId + '" in tools/publish.local.json, so none is published.');
}

if (dryRun) {
  console.log('Dry run: nothing was published.');
  process.exit(0);
}

// ---------- Sign in with the Firebase command line tool's saved login ----------

async function accessToken() {
  let tools;
  try {
    tools = path.join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'firebase-tools');
    if (!fs.existsSync(tools)) throw new Error('not installed');
  } catch (error) {
    fail('The Firebase command line tool is not installed. Run: npm install -g firebase-tools');
  }
  const require = createRequire(import.meta.url);
  try {
    const account = require(path.join(tools, 'lib/auth')).getGlobalDefaultAccount();
    if (!account) throw new Error('not signed in');
    await require(path.join(tools, 'lib/requireAuth')).requireAuth({ user: account.user, tokens: account.tokens });
    return await require(path.join(tools, 'lib/apiv2')).getAccessToken();
  } catch (error) {
    fail('Could not sign in. Run "firebase login" in Terminal, then run this again.\n(' + error.message + ')');
  }
}

// ---------- Write to the database ----------

// Tests point this at the local emulator, which takes any sign-in.
const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const base = emulator ? 'http://' + emulator + '/v1/' : 'https://firestore.googleapis.com/v1/';
const database = 'projects/' + project + '/databases/(default)';
const folder = database + '/documents/courses/' + courseId;

function toValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } };
  return { mapValue: { fields: toFields(value) } };
}

function toFields(object) {
  const fields = {};
  for (const [name, value] of Object.entries(object)) if (value !== undefined) fields[name] = toValue(value);
  return fields;
}

async function call(token, method, url, body) {
  const response = await fetch(base + url, {
    method,
    headers: emulator ? { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }
      : { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'x-goog-user-project': project },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  if (!response.ok) {
    let reason = text;
    try { reason = JSON.parse(text).error.message; } catch (error) { /* keep the raw text */ }
    throw new Error(response.status + ' ' + reason);
  }
  return text ? JSON.parse(text) : {};
}

// The documents already published, as { full name: whether it is assigned }.
async function existingContent(token) {
  const names = {};
  let pageToken = '';
  do {
    const page = await call(token, 'GET', folder + '/content?pageSize=300&mask.fieldPaths=open' + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : ''));
    for (const doc of page.documents || []) names[doc.name] = !!(doc.fields && doc.fields.open && doc.fields.open.booleanValue);
    pageToken = page.nextPageToken || '';
  } while (pageToken);
  return names;
}

const token = emulator ? '' : await accessToken();
try {
  const before = hasContent ? await existingContent(token) : {};
  const writes = [];
  // The calendar is one document of its own. Publishing again replaces it.
  if (calendar) writes.push({ update: { name: database + '/documents/' + calendarPath, fields: toFields({ md: calendar, publishedAt: Date.now() }) } });
  // What was assigned stays assigned. Anything new waits for the teacher.
  for (const id of ids) if (id.startsWith('a_')) docs[id].open = before[folder + '/content/' + id] === true;
  // A file that belongs to particular lessons is sent to students once one of them is assigned.
  for (const id of ids) if (!id.startsWith('a_')) docs[id].open = follow && follow[id] ? follow[id].some(other => docs[other].open) : true;
  const fresh = ids.filter(id => id.startsWith('a_') && !(folder + '/content/' + id in before)).length;
  // The summary goes last, so the class never sees a new summary with old activities behind it.
  for (const id of ids.filter(id => id !== 'meta')) writes.push({ update: { name: folder + '/content/' + id, fields: toFields(docs[id]) } });
  if (key) writes.push({ update: { name: folder + '/keys/course', fields: toFields(key) } });
  const keep = new Set(ids.map(id => folder + '/content/' + id));
  const stale = Object.keys(before).filter(name => !keep.has(name));
  for (const name of stale) writes.push({ delete: name });
  if (hasContent) writes.push({ update: { name: folder + '/content/meta', fields: toFields(docs.meta) } });

  // A request can carry about 10 MB and 500 changes, so send them in groups.
  let group = [];
  let groupSize = 0;
  const groups = [];
  for (const write of writes) {
    const size = Buffer.byteLength(JSON.stringify(write));
    if (group.length && (group.length >= 200 || groupSize + size > 4000000)) { groups.push(group); group = []; groupSize = 0; }
    group.push(write);
    groupSize += size;
  }
  if (group.length) groups.push(group);
  for (const part of groups) await call(token, 'POST', database + '/documents:commit', { writes: part });

  if (fresh) console.log(fresh + ' new ' + (fresh === 1 ? 'activity is' : 'activities are') + ' waiting to be assigned on the Class page.');
  if (hasContent) console.log('Published ' + course.name + ' to the class' + (stale.length ? ' (' + stale.length + ' removed activities cleared out)' : '') + '.');
  if (calendar) console.log('Published the calendar. Students in the course see it on the Calendar page.');
} catch (error) {
  fail('Publishing failed: ' + error.message);
}

if (flags.has('--site')) deploySite();
else console.log('New or changed pictures and pages go online with: node tools/publish.mjs --site');
