#!/usr/bin/env node
// Turns a folder of annotated Java files (DigiLib Mastery) into js/course.js, which the course page
// loads. Courses written as readings, labs and knowledge checks use build-course.mjs instead.
// ../../tools/publish.mjs runs the right one.
//
//   node tools/build-walkthrough.mjs --content="/path/to/digilib-mastery-lessons"
//       Build digilib-mastery/js/course.js from the private lessons repo, kept outside this public repo.
//       --out="/path/to/course.js" writes somewhere else.
//       --images="/path/to/img" says where the pictures are. Without it, digilib-mastery/img.
//       --calendar="/path/to/CALENDAR-STUDENT.md" adds a student calendar, for the Calendar page.
//   node tools/build-walkthrough.mjs --content=... --DigiLib=/path/to/DigiLib --Robot=/path/to/robot
//       Build, and also check every lesson still matches the real source file.
//   node tools/build-walkthrough.mjs --content=... --new DigiLib src/main/java/org/frc829/digilib/Foo.java dl-foo --DigiLib=/path/to/DigiLib
//       Start a new lesson file from a real source file.
//
// The lesson format is described in AUTHORING.md in the lessons repo.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { tokenize } = require(path.join(root, 'js/checker.js')).java;
const site = path.resolve(root, '../digilib-mastery');
let lessonsDir = '';
let outFile = path.join(site, 'js/course.js');
let imagesDir = path.join(site, 'img');
let calendarFile = null;

const args = process.argv.slice(2);
const repoPaths = {};
const positional = [];
for (const arg of args) {
  const m = arg.match(/^--([A-Za-z0-9_-]+)=(.*)$/);
  if (m && m[1] === 'content') lessonsDir = path.resolve(m[2]);
  else if (m && m[1] === 'out') outFile = path.resolve(m[2]);
  else if (m && m[1] === 'images') imagesDir = path.resolve(m[2]);
  else if (m && m[1] === 'calendar') calendarFile = path.resolve(m[2]);
  else if (m) repoPaths[m[1]] = path.resolve(m[2]);
  else positional.push(arg);
}

if (!lessonsDir || !fs.existsSync(path.join(lessonsDir, 'campaign.json'))) {
  console.error('No campaign.json found' + (lessonsDir ? ' in ' + lessonsDir : '') + '.');
  console.error('Pass the private lessons repo with --content="/path/to/digilib-mastery-lessons".');
  process.exit(1);
}
const relTo = (file) => path.relative(lessonsDir, file);

const errors = [];
const warnings = [];

function repoFolder(repo) {
  return repo.toLowerCase();
}

if (positional[0] === '--new') {
  const [, repo, sourcePath, id] = positional;
  if (!repo || !sourcePath || !id || !repoPaths[repo]) {
    console.error('Usage: --new <Repo> <path/in/repo/File.java> <lesson-id> --<Repo>=<path to repo>');
    process.exit(1);
  }
  const source = fs.readFileSync(path.join(repoPaths[repo], sourcePath), 'utf8').replace(/\r\n/g, '\n');
  const name = path.basename(sourcePath, '.java');
  const out = path.join(lessonsDir, repoFolder(repo), name + '.lesson.java');
  if (fs.existsSync(out)) {
    console.error('Already exists: ' + out);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out,
    `//:file id=${id} repo=${repo} path=${sourcePath}\n//:part ${name}\n//:intro What this file is for.\n` +
    `//: Explain the first step here.\n` + source);
  console.log('Created ' + relTo(out) + '. Add //: lines to split it into steps.');
  process.exit(0);
}

// Pictures are files in the site's public img folder. A picture that is not there yet becomes a
// placeholder on the site, showing what to capture, and is listed at the end of the build.
// The names are compared exactly, capitals included, because the web server does the same.
const imageNames = new Set(fs.existsSync(imagesDir) ? fs.readdirSync(imagesDir) : []);
const picturesToAdd = [];
function picture(text, where) {
  const bits = text.split(/\s+::\s+|\s+::$/).map((bit) => bit.trim());
  const name = bits[0] || '';
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.(png|jpg|svg|gif|webp)$/.test(name)) {
    errors.push(`${where}: "${name}" is not a picture file name. Use letters, numbers and dashes, ending in .png, .jpg, .svg, .gif or .webp.`);
    return null;
  }
  if (bits.length > 3) errors.push(`${where}: a picture line is "file :: what it shows :: what to capture". This one has too many " :: " parts.`);
  const block = { t: 'img', src: 'img/' + name, alt: bits[1] || '' };
  if (!block.alt) errors.push(`${where}: the picture "${name}" needs a description of what it shows: //:img ${name} :: What it shows`);
  if (!imageNames.has(name)) {
    // The site tries the picture every time, so adding the file later needs no rebuild.
    block.todo = bits[2] || '';
    if (!block.todo) errors.push(`${where}: "${name}" is not in the pictures folder yet, so say what to capture: //:img ${name} :: What it shows :: What to capture or draw`);
    picturesToAdd.push({ name, todo: block.todo, where });
  }
  return block;
}

function findLessonFiles(dir) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...findLessonFiles(full));
    else if (entry.name.endsWith('.lesson.java')) found.push(full);
  }
  return found.sort();
}

function parseLessonFile(file) {
  const rel = relTo(file);
  const fail = (lineNo, message) => errors.push(`${rel}:${lineNo}: ${message}`);
  const lines = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');

  let meta = null;
  const source = [];
  const parts = [];
  let part = null;
  let step = null;
  let pending = null;
  let concept = null;   // the concept step being read, if any
  let open = null;      // the code sample, trace or question inside it that is still being read

  // Finishes the code sample, trace or question that is open, checks it and adds it to the concept.
  function closeBlock() {
    const b = open;
    open = null;
    if (!b) return;
    if (b.t === 'code') {
      if (b.lines.length === 0) fail(b.lineNo, 'A //:code sample needs at least one "//:| code" line under it.');
      concept.blocks.push({ t: 'code', code: b.lines.join('\n') });
    } else if (b.t === 'trace') {
      if (b.steps.length < 2 && !b.broken) fail(b.lineNo, 'A //:trace needs at least two "//:| code :: name = value" lines under it.');
      concept.blocks.push({ t: 'trace', steps: b.steps });
    } else {
      const block = { t: 'ask', q: b.q };
      const kinds = [b.options.length, b.accept.length, b.order.length, b.pairs.length].filter((n) => n > 0).length;
      if (!b.q) fail(b.lineNo, 'A //:ask line needs the question after it.');
      if (kinds === 0) fail(b.lineNo, 'A question needs answers under it: ( ) and (x) options, = answers, >> lines to put in order, or <> pairs to match.');
      else if (kinds > 1) fail(b.lineNo, 'A question has one kind of answer: ( ) and (x) options, = answers, >> lines to put in order, or <> pairs to match. This one mixes them.');
      else if (b.options.length) {
        const right = b.options.filter((option) => option.right).length;
        if (right === 0) fail(b.lineNo, 'No option is marked right. Mark one with (x).');
        else if (right > 1) fail(b.lineNo, 'More than one option is marked (x). A question has one right option.');
        else if (b.options.length < 2) fail(b.lineNo, 'A multiple-choice question needs at least two options.');
        block.options = b.options.map((option) => option.text);
        block.answer = b.options.findIndex((option) => option.right);
      } else if (b.accept.length) {
        block.accept = b.accept;
      } else if (b.order.length) {
        if (b.order.length < 3) fail(b.lineNo, 'A put-in-order question needs at least three >> lines.');
        else if (new Set(b.order).size !== b.order.length) fail(b.lineNo, 'Two >> lines are the same, so their order cannot be checked.');
        block.order = b.order;
      } else {
        if (b.pairs.length < 3) fail(b.lineNo, 'A matching question needs at least three <> pairs.');
        else if (new Set(b.pairs.map((pair) => pair[1])).size !== b.pairs.length) fail(b.lineNo, 'Two <> pairs have the same right-hand side.');
        block.pairs = b.pairs;
      }
      if (b.explain.length) block.explain = b.explain.join(' ');
      concept.blocks.push(block);
    }
  }

  function closeConcept() {
    if (!concept) return;
    closeBlock();
    if (concept.blocks.length === 0 && !concept.broken) fail(concept.lineNo, 'This //:concept has nothing in it. Add //:p, //:img, //:code, //:trace or //:ask lines under it.');
    delete concept.lineNo;
    delete concept.broken;
    concept = null;
  }

  // One line of a trace: "code :: name = value; name = value :: note".
  function traceLine(text, lineNo) {
    const bits = text.split(' :: ');
    if (bits.length < 2 || bits.length > 3 || bits[0].trim() === '') {
      fail(lineNo, 'A trace line is "//:| code :: name = value; name = value", with an optional " :: note" after it. Use - when there are no variables.');
      return null;
    }
    const vars = bits[1].trim() === '-' || bits[1].trim() === '' ? [] : bits[1].split(';').map((pair) => {
      const eq = pair.indexOf('=');
      if (eq < 1 || pair.slice(0, eq).trim() === '' || pair.slice(eq + 1).trim() === '') {
        fail(lineNo, 'Each variable in a trace line is written "name = value", with ; between them. Use - when there are none.');
        return ['', ''];
      }
      return [pair.slice(0, eq).trim(), pair.slice(eq + 1).trim()];
    });
    const made = { code: bits[0].replace(/\s+$/, ''), vars };
    if (bits[2] && bits[2].trim()) made.note = bits[2].trim();
    return made;
  }

  // The lines that only mean something inside a concept. Returns false if this is not one of them.
  function conceptLine(body, lineNo) {
    let kind = null;
    let m;
    if (body[0] === '|') kind = 'line';
    else if (body[0] === '(') kind = 'option';
    else if (body[0] === '=') kind = 'accept';
    else if (body.startsWith('>>')) kind = 'order';
    else if (body.startsWith('<>')) kind = 'pair';
    else if (body[0] === '!') kind = 'why';
    else if ((m = body.match(/^(p|code|trace|ask)(\s.*)?$/))) kind = m[1];
    if (!kind) return false;

    if (kind === 'line') {
      if (!concept || !open || open.t === 'ask') { fail(lineNo, 'A "//:|" line belongs under a //:code or //:trace line, inside a //:concept step.'); return true; }
      if (!(m = body.match(/^\|(?: (.*))?$/))) { fail(lineNo, 'Put one space after "//:|", then the code.'); return true; }
      const text = (m[1] || '').replace(/\s+$/, '');
      if (open.t === 'code') open.lines.push(text);
      else {
        const made = traceLine(text, lineNo);
        if (made) open.steps.push(made);
        else open.broken = true;
      }
      return true;
    }
    if (!concept) {
      fail(lineNo, kind === 'p' || kind === 'code' || kind === 'trace' || kind === 'ask'
        ? `//:${kind} belongs inside a concept step. Put a "//:concept Title" line above it.`
        : 'An answer line belongs under a //:ask line, inside a //:concept step.');
      return true;
    }
    if (kind === 'p' || kind === 'code' || kind === 'trace' || kind === 'ask') {
      closeBlock();
      const text = (m[2] || '').trim();
      if (kind === 'p') {
        if (!text) fail(lineNo, 'A //:p line needs its text after it.');
        concept.blocks.push({ t: 'p', text });
      } else if (kind === 'ask') {
        open = { t: 'ask', q: text, options: [], accept: [], order: [], pairs: [], explain: [], lineNo };
      } else {
        if (text) fail(lineNo, `Nothing goes after //:${kind} on its own line. Put the code on "//:| " lines under it.`);
        open = kind === 'code' ? { t: 'code', lines: [], lineNo } : { t: 'trace', steps: [], lineNo };
      }
      return true;
    }
    if (!open || open.t !== 'ask') { fail(lineNo, 'An answer line belongs under a //:ask line.'); return true; }
    if (kind === 'option') {
      if ((m = body.match(/^\(( ?|x|X)\) (.*\S)\s*$/))) open.options.push({ text: m[2], right: /x/i.test(m[1]) });
      else fail(lineNo, 'An option is written "//:( ) wrong option" or "//:(x) right option".');
    } else if (kind === 'accept') {
      if ((m = body.match(/^=(i?) (.*\S)\s*$/))) open.accept.push(m[1] ? { text: m[2].trim(), ci: true } : { text: m[2].trim() });
      else fail(lineNo, 'An accepted answer is written "//:= answer", or "//:=i answer" to ignore capitals.');
    } else if (kind === 'order') {
      if ((m = body.match(/^>> (.*\S)\s*$/))) open.order.push(m[1].trim());
      else fail(lineNo, 'A line to put in order is written "//:>> the line".');
    } else if (kind === 'pair') {
      if ((m = body.match(/^<> (.*\S) :: (.*\S)\s*$/))) open.pairs.push([m[1].trim(), m[2].trim()]);
      else { fail(lineNo, 'A pair to match is written "//:<> left :: right".'); open.pairs.push(['', 'line ' + lineNo]); }
    } else if ((m = body.match(/^! (.*\S)\s*$/))) {
      open.explain.push(m[1].trim());
    } else {
      fail(lineNo, 'An explanation is written "//:! why the answer is right".');
    }
    return true;
  }

  lines.forEach((line, index) => {
    const lineNo = index + 1;
    const directive = line.match(/^\s*\/\/:(\w*)\s?(.*)$/);
    if (directive) {
      const [, name, text] = directive;
      if (name === 'file') {
        meta = Object.fromEntries(text.trim().split(/\s+/).map((pair) => {
          const eq = pair.indexOf('=');
          return [pair.slice(0, eq), pair.slice(eq + 1)];
        }));
        return;
      }
      if (name === 'part') {
        closeConcept();
        part = { title: text.trim(), intro: '', steps: [], first: source.length };
        parts.push(part);
        step = null;
        pending = null;
        return;
      }
      if (!part) return fail(lineNo, 'Put a //:part line before the first step.');
      if (name === 'intro') {
        part.intro = (part.intro + ' ' + text.trim()).trim();
        return;
      }
      if (name === 'check') {
        closeConcept();
        part.steps.push({ kind: 'check', explain: text.trim(), from: source.length, to: source.length });
        step = null;
        pending = null;
        return;
      }
      if (name === 'concept') {
        closeConcept();
        if (pending) fail(pending.lineNo, 'This step has no code after it. Put its code before the //:concept line.');
        if (!text.trim()) fail(lineNo, 'A concept needs a title: //:concept Title');
        concept = { kind: 'concept', title: text.trim(), blocks: [], from: source.length, to: source.length, lineNo };
        part.steps.push(concept);
        step = null;
        pending = null;
        return;
      }
      if (conceptLine(line.replace(/^\s*\/\/:/, ''), lineNo)) return;
      if (name === 'img') {
        const made = picture(text, `${rel}:${lineNo}`);
        if (concept) {
          closeBlock();
          if (made) concept.blocks.push(made);
          else concept.broken = true;
        } else {
          if (!pending) pending = { explain: [], hint: [], imgs: [], given: false, lineNo };
          if (made) pending.imgs.push(made);
        }
        return;
      }
      if (name === 'row') {
        closeConcept();
        if (!pending) pending = { explain: [], hint: [], imgs: [], given: false, lineNo };
        const cut = text.indexOf(' :: ');
        if (cut < 1 || !text.slice(cut + 4).trim()) return fail(lineNo, 'A //:row line is written "//:row piece :: what it means".');
        (pending.rows = pending.rows || []).push([text.slice(0, cut).trim(), text.slice(cut + 4).trim()]);
        return;
      }
      if (name !== '' && name !== 'hint' && name !== 'given' && name !== 'recall' && name !== 'apply') {
        return fail(lineNo, `Unknown directive //:${name}`);
      }
      closeConcept();
      if (!pending) pending = { explain: [], hint: [], imgs: [], given: false, lineNo };
      if (name === '') pending.explain.push(text.trim());
      else if (name === 'hint') pending.hint.push(text.trim());
      else if (name === 'given') pending.given = true;
      else pending.recall = name;
      return;
    }

    // A blank line does not end a concept. Code does.
    if (concept && line.trim() !== '') closeConcept();
    if (pending) {
      if (pending.explain.length === 0) fail(pending.lineNo, 'A step needs a "//: explanation" line.');
      step = {
        kind: pending.given ? 'given' : 'type',
        explain: pending.explain.join(' '),
        hint: pending.hint.join(' '),
        recall: pending.given ? '' : pending.recall || '',
        from: source.length,
        to: source.length
      };
      if (pending.imgs.length) step.imgs = pending.imgs;
      if (pending.rows) step.rows = pending.rows;
      part.steps.push(step);
      pending = null;
    }
    source.push(line);
    if (step) step.to = source.length;
    else if (line.trim() !== '') fail(lineNo, 'Code with no step. Add a "//: explanation" line above it.');
  });
  closeConcept();

  if (!meta || !meta.id || !meta.repo || !meta.path) {
    fail(1, 'The first line must be //:file id=... repo=... path=...');
    return null;
  }
  if (pending) fail(pending.lineNo, 'The last step has no code after it.');
  if (parts.length === 0) fail(1, 'No //:part line found.');

  for (const p of parts) {
    for (const s of p.steps) {
      if (s.kind === 'check' || s.kind === 'concept') continue;
      const codeLines = source.slice(s.from, s.to);
      const tokenCount = tokenize(codeLines.join('\n')).length;
      if (tokenCount === 0) s.kind = 'given';
      const typedLines = codeLines.filter((l) => l.trim() !== '').length;
      if (s.kind === 'type' && typedLines > 8) {
        warnings.push(`${rel}: a typed step is ${typedLines} lines long (starts "${codeLines.find((l) => l.trim()).trim().slice(0, 50)}"). Consider splitting it.`);
      }
      if (!s.hint) delete s.hint;
      if (!s.recall || s.kind !== 'type') delete s.recall;
    }
    if (p.steps.length === 0) fail(1, `Part "${p.title}" has no steps.`);
  }
  return { meta, source, parts, rel };
}

function verifyAgainstRepo(parsed) {
  const repoPath = repoPaths[parsed.meta.repo];
  if (!repoPath) return;
  const sourceFile = path.join(repoPath, parsed.meta.path);
  if (!fs.existsSync(sourceFile)) {
    errors.push(`${parsed.rel}: ${parsed.meta.path} no longer exists in ${parsed.meta.repo}.`);
    return;
  }
  const real = fs.readFileSync(sourceFile, 'utf8').replace(/\r\n/g, '\n').replace(/\n+$/, '').split('\n');
  const mine = parsed.source.join('\n').replace(/\n+$/, '').split('\n');
  const max = Math.max(real.length, mine.length);
  for (let i = 0; i < max; i++) {
    if (real[i] !== mine[i]) {
      errors.push(`${parsed.rel}: differs from ${parsed.meta.repo} at source line ${i + 1}.\n` +
        `    lesson: ${mine[i] === undefined ? '(end of file)' : mine[i]}\n` +
        `    repo:   ${real[i] === undefined ? '(end of file)' : real[i]}`);
      return;
    }
  }
}

function commitOf(repoPath) {
  try {
    return execFileSync('git', ['-C', repoPath, 'log', '-1', '--format=%h %ad', '--date=short'], { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

const campaign = JSON.parse(fs.readFileSync(path.join(lessonsDir, 'campaign.json'), 'utf8'));
const files = {};
const lessons = {};
const lessonIdsByFile = {};

for (const file of findLessonFiles(lessonsDir)) {
  const parsed = parseLessonFile(file);
  if (!parsed) continue;
  const { meta, source, parts } = parsed;
  if (files[meta.id]) errors.push(`${parsed.rel}: the id "${meta.id}" is used by two lesson files.`);
  verifyAgainstRepo(parsed);
  files[meta.id] = { repo: meta.repo, path: meta.path, lines: source };
  lessonIdsByFile[meta.id] = parts.map((p, i) => {
    const id = parts.length === 1 ? meta.id : `${meta.id}-p${i + 1}`;
    lessons[id] = {
      id, type: 'walk', lang: 'java', typed: true, fileId: meta.id, title: p.title, intro: p.intro, repo: meta.repo, path: meta.path,
      part: i + 1, parts: parts.length, steps: p.steps
    };
    return id;
  });
}

const used = new Set();
const quests = campaign.quests.map((quest) => {
  const ids = [];
  for (const fileId of quest.files || []) {
    if (!lessonIdsByFile[fileId]) {
      errors.push(`campaign.json: quest "${quest.id}" lists "${fileId}", but no lesson file has that id.`);
      continue;
    }
    used.add(fileId);
    ids.push(...lessonIdsByFile[fileId]);
  }
  return { id: quest.id, title: quest.title, repo: quest.repo || '', blurb: quest.blurb || '', soon: !!quest.soon, needs: quest.needs || [], lessons: ids };
});
for (const quest of quests) {
  for (const needed of quest.needs) {
    if (!quests.some((q) => q.id === needed)) errors.push(`campaign.json: quest "${quest.id}" needs "${needed}", which is not a quest.`);
  }
}
for (const fileId of Object.keys(files)) {
  if (!used.has(fileId)) warnings.push(`"${fileId}" is not in any quest in campaign.json, so students will not see it.`);
}

for (const w of warnings) console.warn('warning: ' + w);
function listPictures() {
  if (!picturesToAdd.length) return;
  console.log(`\n${picturesToAdd.length} picture(s) still to add to ${imagesDir}. Until then the site shows a placeholder.`);
  for (const p of picturesToAdd) console.log(`  ${p.name}  (${p.where})\n      ${p.todo || '(no instruction given)'}`);
}
if (errors.length) {
  for (const e of errors) console.error('error: ' + e);
  console.error(`\n${errors.length} error(s). js/course.js was not written.`);
  listPictures();
  process.exit(1);
}

const sources = {};
for (const [repo, repoPath] of Object.entries(repoPaths)) sources[repo] = commitOf(repoPath);

// Keep the last known commits when building without the repos to hand.
if (Object.keys(sources).length === 0 && fs.existsSync(outFile)) {
  const previous = fs.readFileSync(outFile, 'utf8').match(/"sources":(\{[^}]*\})/);
  if (previous) Object.assign(sources, JSON.parse(previous[1]));
}

const course = { title: campaign.title, builtAt: new Date().toISOString().slice(0, 16).replace('T', ' '), sources, quests, lessons, files };
if (calendarFile) course.calendar = fs.readFileSync(calendarFile, 'utf8').replace(/\r\n/g, '\n');
fs.writeFileSync(outFile,
  '// Generated by course-player/tools/build-walkthrough.mjs from the lesson files. Do not edit by hand.\n' +
  'window.COURSE = ' + JSON.stringify(course) + ';\n');

const stepCount = Object.values(lessons).reduce((sum, l) => sum + l.steps.length, 0);
const verified = Object.keys(repoPaths).length ? `, checked against ${Object.keys(repoPaths).join(' and ')}` : '';
console.log(`Built ${Object.keys(lessons).length} lessons, ${stepCount} steps${verified}.`);
listPictures();
