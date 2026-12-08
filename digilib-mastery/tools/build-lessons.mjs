#!/usr/bin/env node
// Turns the annotated Java files in the lessons repo into js/lessons.js, which the site loads.
//
//   node tools/build-lessons.mjs --content="/path/to/digilib-mastery-lessons"
//       Build js/lessons.js from the private lessons repo, which is kept outside this public repo.
//       Without --content the lessons are read from a lessons/ folder inside this site folder.
//       --out="/path/to/lessons.js" writes somewhere else.
//   node tools/build-lessons.mjs --content=... --DigiLib=/path/to/DigiLib --Robot=/path/to/robot
//       Build, and also check every lesson still matches the real source file.
//   node tools/build-lessons.mjs --content=... --new DigiLib src/main/java/org/frc829/digilib/Foo.java dl-foo --DigiLib=/path/to/DigiLib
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
const { tokenize } = require(path.join(root, 'js/checker.js'));
let lessonsDir = path.join(root, 'lessons');
let outFile = path.join(root, 'js/lessons.js');

const args = process.argv.slice(2);
const repoPaths = {};
const positional = [];
for (const arg of args) {
  const m = arg.match(/^--([A-Za-z0-9_-]+)=(.*)$/);
  if (m && m[1] === 'content') lessonsDir = path.resolve(m[2]);
  else if (m && m[1] === 'out') outFile = path.resolve(m[2]);
  else if (m) repoPaths[m[1]] = path.resolve(m[2]);
  else positional.push(arg);
}

if (!fs.existsSync(path.join(lessonsDir, 'campaign.json'))) {
  console.error('No campaign.json found in ' + lessonsDir);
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
        part.steps.push({ kind: 'check', explain: text.trim(), from: source.length, to: source.length });
        step = null;
        pending = null;
        return;
      }
      if (!pending) pending = { explain: [], hint: [], given: false, lineNo };
      if (name === '') pending.explain.push(text.trim());
      else if (name === 'hint') pending.hint.push(text.trim());
      else if (name === 'given') pending.given = true;
      else if (name === 'recall' || name === 'apply') pending.recall = name;
      else fail(lineNo, `Unknown directive //:${name}`);
      return;
    }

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
      part.steps.push(step);
      pending = null;
    }
    source.push(line);
    if (step) step.to = source.length;
    else if (line.trim() !== '') fail(lineNo, 'Code with no step. Add a "//: explanation" line above it.');
  });

  if (!meta || !meta.id || !meta.repo || !meta.path) {
    fail(1, 'The first line must be //:file id=... repo=... path=...');
    return null;
  }
  if (pending) fail(pending.lineNo, 'The last step has no code after it.');
  if (parts.length === 0) fail(1, 'No //:part line found.');

  for (const p of parts) {
    for (const s of p.steps) {
      if (s.kind === 'check') continue;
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
      id, fileId: meta.id, title: p.title, intro: p.intro, repo: meta.repo, path: meta.path,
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
if (errors.length) {
  for (const e of errors) console.error('error: ' + e);
  console.error(`\n${errors.length} error(s). js/lessons.js was not written.`);
  process.exit(1);
}

const sources = {};
for (const [repo, repoPath] of Object.entries(repoPaths)) sources[repo] = commitOf(repoPath);

// Keep the last known commits when building without the repos to hand.
if (Object.keys(sources).length === 0 && fs.existsSync(outFile)) {
  const previous = fs.readFileSync(outFile, 'utf8').match(/"sources":(\{[^}]*\})/);
  if (previous) Object.assign(sources, JSON.parse(previous[1]));
}

const course = { title: campaign.title, sources, quests, lessons, files };
fs.writeFileSync(outFile,
  '// Generated by tools/build-lessons.mjs from the lesson files. Do not edit by hand.\n' +
  'window.COURSE = ' + JSON.stringify(course) + ';\n');

const stepCount = Object.values(lessons).reduce((sum, l) => sum + l.steps.length, 0);
const verified = Object.keys(repoPaths).length ? `, checked against ${Object.keys(repoPaths).join(' and ')}` : '';
console.log(`Built ${Object.keys(lessons).length} lessons, ${stepCount} steps${verified}.`);
