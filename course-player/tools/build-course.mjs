#!/usr/bin/env node
// Turns the course content files into js/course.js, which the site loads.
//
//   node tools/build-course.mjs
//       Build from the content/ folder inside this site folder.
//   node tools/build-course.mjs --content="/path/to/content" [--out="/path/to/js/course.js"] [--images="/path/to/img"]
//       Build from a content folder kept somewhere else. Pictures are looked for in the img folder
//       next to the js folder being written, unless --images says otherwise.
//   --calendar="/path/to/CALENDAR-STUDENT.md" adds the student calendar, for the Calendar page.
//
// The kinds of content file, described in AUTHORING.md:
//   *.read.md   a reading, split into pages, with practice questions
//   *.lab.cs    a C# file typed in Visual Studio one step at a time, then pasted in to be checked
//   *.lab.py    a Python file typed on the site one step at a time, then run in PyCharm
//   *.lab.gd    a GDScript file typed on the site one step at a time, then run in Godot
//   *.lab.js    a JavaScript file typed on the site one step at a time, then run in a browser
//   *.quiz.md   a graded knowledge check
//   *.build.md  a program or design the student makes on their own and hands in for scoring
// course.json lists the modules and the order of the activities in each.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tokenizers = {
  cs: require(path.join(root, 'js/checker.js')).tokenize,
  js: require(path.join(root, 'js/checker.js')).js.tokenize,
  indent: require(path.join(root, 'js/checker-indent.js')).tokenize
};

let contentDir = path.join(root, 'content');
let outFile = path.join(root, 'js/course.js');   // --out= writes another course's file instead
let imagesDir = null;
let calendarFile = null;   // --calendar= adds the student calendar (a Markdown file) to the built course
for (const arg of process.argv.slice(2)) {
  const m = arg.match(/^--content=(.*)$/);
  const o = arg.match(/^--out=(.*)$/);
  const g = arg.match(/^--images=(.*)$/);
  const c = arg.match(/^--calendar=(.*)$/);
  if (g) imagesDir = path.resolve(g[1]);
  else if (c) calendarFile = path.resolve(c[1]);
  else if (m) contentDir = path.resolve(m[1]);
  else if (o) outFile = path.resolve(o[1]);
  else {
    console.error('Unknown argument: ' + arg);
    process.exit(1);
  }
}
if (!fs.existsSync(path.join(contentDir, 'course.json'))) {
  console.error('No course.json found in ' + contentDir);
  process.exit(1);
}
if (calendarFile && !fs.existsSync(calendarFile)) {
  console.error('The calendar file does not exist: ' + calendarFile);
  process.exit(1);
}

const errors = [];
const warnings = [];
const relTo = (file) => path.relative(contentDir, file);
if (!imagesDir) imagesDir = path.join(path.dirname(outFile), '..', 'img');

// Pictures are files in the site's public img folder. A picture that is not there yet becomes a
// placeholder on the site, showing what to capture, and is listed at the end of the build.
const picturesToAdd = [];
function picture(file, alt, todo, where) {
  const name = file.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.(png|jpg|jpeg|gif|svg|webp)$/.test(name)) {
    errors.push(`${where}: "${name}" is not a picture file name. Use letters, numbers and dashes, ending in .png, .jpg, .svg, .gif or .webp.`);
  }
  const block = { t: 'img', src: 'img/' + name, alt: alt.trim() };
  if (!block.alt) errors.push(`${where}: the picture "${name}" needs a description of what it shows.`);
  if (!fs.existsSync(path.join(imagesDir, name))) {
    // The site tries the picture every time, so adding the file later needs no rebuild.
    block.todo = (todo || '').trim();
    if (!block.todo) errors.push(`${where}: "${name}" is not in the pictures folder yet, so say what to capture.`);
    picturesToAdd.push({ name, todo: block.todo, where });
  }
  return block;
}

function findFiles(dir) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...findFiles(full));
    else if (/\.(lab\.(cs|py|gd|js)|read\.md|quiz\.md|build\.md)$/.test(entry.name)) found.push(full);
  }
  return found.sort();
}

function readLines(file) {
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
}

// ---------- Labs: annotated C#, Python, GDScript or JavaScript ----------

function parseLab(file) {
  const rel = relTo(file);
  const fail = (lineNo, message) => errors.push(`${rel}:${lineNo}: ${message}`);
  const lines = readLines(file);
  // C# and JavaScript labs mark their directive lines with //: and Python and GDScript labs with #:.
  // C# is typed in Visual Studio. The others are typed on the site.
  const lang = file.endsWith('.py') ? 'py' : file.endsWith('.gd') ? 'gd' : file.endsWith('.js') ? 'js' : 'cs';
  const typed = lang !== 'cs';
  const indented = lang === 'py' || lang === 'gd';
  const D = indented ? '#:' : '//:';
  const tokenize = indented ? tokenizers.indent : tokenizers[lang];
  const directiveLine = indented ? /^\s*#:(\w*)\s?(.*)$/ : /^\s*\/\/:(\w*)\s?(.*)$/;

  let meta = null;
  const source = [];
  const parts = [];
  let part = null;
  let step = null;
  let pending = null;

  lines.forEach((line, index) => {
    const lineNo = index + 1;
    const directive = line.match(directiveLine);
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
        part = { title: text.trim(), intro: '', steps: [] };
        parts.push(part);
        step = null;
        pending = null;
        return;
      }
      if (!part) return fail(lineNo, `Put a ${D}part line before the first step.`);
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
      if (name === 'task') {
        // A "Your turn" task: the student designs and writes the code. It comes after the typed steps.
        part.steps.push({ kind: 'task', explain: text.trim(), needs: [], expects: [], from: source.length, to: source.length });
        step = null;
        pending = null;
        return;
      }
      if (name === 'need' || name === 'expect') {
        const task = part.steps[part.steps.length - 1];
        if (!task || task.kind !== 'task') return fail(lineNo, `Put ${D}${name} straight after a ${D}task line.`);
        const cut = text.indexOf(' :: ');
        if (cut === -1) return fail(lineNo, `Write ${D}${name} as "what the student sees :: what the site looks for".`);
        const label = text.slice(0, cut).trim();
        const value = text.slice(cut + 4).trim();
        if (!label || !value) return fail(lineNo, `${D}${name} needs text on both sides of the "::".`);
        if (name === 'need') task.needs.push({ label, code: value });
        else task.expects.push({ label, text: value });
        return;
      }
      if (name === 'img') {
        // A picture for a step: "file.png :: what it shows :: what to capture, until the file exists".
        const bits = text.split(' :: ');
        const made = picture(bits[0] || '', bits[1] || '', bits[2] || '', `${rel}:${lineNo}`);
        const last = part.steps[part.steps.length - 1];
        if (pending) pending.img = made;
        else if (last && (last.kind === 'check' || last.kind === 'task')) last.img = made;
        else fail(lineNo, `Put ${D}img under the step's explanation, or straight after a ${D}check line.`);
        return;
      }
      if (name === 'page') {
        // A whole file to copy, such as the HTML page for a JavaScript lab: its name here, then one
        // "line" directive for each line of it.
        const last = part.steps[part.steps.length - 1];
        const file = text.trim();
        const kind = (file.match(/\.(html|css|js)$/) || [])[1];
        if (pending || !last || last.kind !== 'check') return fail(lineNo, `Put ${D}page straight after a ${D}check line.`);
        if (!kind) return fail(lineNo, `${D}page needs a file name ending in .html, .css or .js.`);
        last.copy = { name: file, lang: kind === 'css' ? '' : kind, code: null };
        return;
      }
      if (name === 'line') {
        const last = part.steps[part.steps.length - 1];
        if (!last || !last.copy) return fail(lineNo, `Put ${D}line under a ${D}page line.`);
        last.copy.code = last.copy.code === null ? text : last.copy.code + '\n' + text;
        return;
      }
      if (!pending) pending = { explain: [], hint: [], given: false, faded: false, lineNo };
      if (name === '') pending.explain.push(text.trim());
      else if (name === 'hint') pending.hint.push(text.trim());
      else if (name === 'given') pending.given = true;
      else if (name === 'recall') pending.faded = true;
      else fail(lineNo, `Unknown directive ${D}${name}`);
      return;
    }

    if (pending) {
      if (pending.explain.length === 0) fail(pending.lineNo, `A step needs a "${D} explanation" line.`);
      step = {
        kind: pending.given ? 'given' : 'type',
        explain: pending.explain.join(' '),
        hint: pending.hint.join(' '),
        from: source.length,
        to: source.length
      };
      if (pending.faded && pending.given) fail(pending.lineNo, `A step cannot be both ${D}given and ${D}recall.`);
      // A recall step hides its code: the student writes it from the explanation.
      if (pending.faded && !pending.given) step.faded = true;
      if (pending.img) step.img = pending.img;
      if (part.steps.some((earlier) => earlier.kind === 'task')) fail(pending.lineNo, `Code cannot come after a ${D}task. Put tasks at the end of the lab.`);
      part.steps.push(step);
      pending = null;
    }
    source.push(line);
    if (step) step.to = source.length;
    else if (line.trim() !== '') fail(lineNo, `Code with no step. Add a "${D} explanation" line above it.`);
  });

  if (!meta || !meta.id || !meta.project || !meta.path) {
    fail(1, `The first line must be ${D}file id=... project=... path=...`);
    return [];
  }
  if (pending) fail(pending.lineNo, 'The last step has no code after it.');
  if (parts.length === 0) fail(1, `No ${D}part line found.`);

  for (const p of parts) {
    for (const s of p.steps) {
      if (s.kind === 'check' || s.kind === 'task') {
        if (s.copy && !s.copy.code) fail(1, `The file ${s.copy.name} has no ${D}line lines under it.`);
        if (s.kind === 'task' && !s.needs.length && !s.expects.length) fail(1, `The task "${s.explain.slice(0, 40)}" needs at least one ${D}need or ${D}expect line.`);
        continue;
      }
      const codeLines = source.slice(s.from, s.to);
      if (tokenize(codeLines.join('\n')).length === 0) { s.kind = 'given'; delete s.faded; }
      const typedLines = codeLines.filter((l) => l.trim() !== '').length;
      if (s.kind === 'type' && typedLines > 8) {
        warnings.push(`${rel}: a typed step is ${typedLines} lines long (starts "${codeLines.find((l) => l.trim()).trim().slice(0, 50)}"). Consider splitting it.`);
      }
      if (!s.hint) delete s.hint;
      // A typed step is checked from its first line, so no later line can sit further left than that.
      if (indented && s.kind === 'type') {
        const widths = codeLines.filter((l) => l.trim() !== '' && !l.trim().startsWith('#')).map((l) => l.match(/^\s*/)[0].replace(/\t/g, '    ').length);
        if (widths.some((w) => w < widths[0])) {
          fail(1, `The step starting "${codeLines.find((l) => l.trim()).trim().slice(0, 50)}" ends further left than it starts. Split it where the indentation moves back out.`);
        }
      }
    }
    if (p.steps.length === 0) fail(1, `Part "${p.title}" has no steps.`);
  }

  // A lab that starts a new project opens with the standard "set up your starter project" step,
  // which the site writes from the project name. starter=no on the //:file line leaves it out,
  // for a lab that carries on in a project the student already has.
  if (parts.length && meta.starter !== 'no' && meta.path === 'Program.cs') {
    parts[0].steps.unshift({ kind: 'check', setup: true, explain: '', from: 0, to: 0 });
  }

  files[meta.id] = { project: meta.project, path: meta.path, lines: source };
  const extra = typed ? { lang, typed: true } : { lang };
  const points = meta.points ? Number(meta.points) : 0;
  return parts.map((p, i) => Object.assign({
    id: parts.length === 1 ? meta.id : `${meta.id}-p${i + 1}`,
    type: 'lab', fileId: meta.id, title: p.title, intro: p.intro,
    project: meta.project, path: meta.path, part: i + 1, parts: parts.length,
    // A lab split into parts is graded once, on its last part.
    points: i === parts.length - 1 ? points : 0,
    category: meta.category ? meta.category.replace(/_/g, ' ') : (points ? 'Applied Learning Activities' : ''),
    // The Canvas assignment this grade is sent to (the number in the assignment's web address).
    canvas: i === parts.length - 1 ? (meta.canvas || '') : '',
    steps: p.steps
  }, extra));
}

// ---------- Readings and knowledge checks: a small Markdown subset ----------

function parseFrontMatter(lines, rel) {
  const meta = {};
  if (lines[0] !== '---') {
    errors.push(`${rel}:1: The file must start with a --- block giving id and title.`);
    return { meta, body: lines, offset: 0 };
  }
  let i = 1;
  for (; i < lines.length && lines[i] !== '---'; i++) {
    const m = lines[i].match(/^([A-Za-z]+):\s*(.*)$/);
    if (m) meta[m[1]] = m[2].trim();
    else if (lines[i].trim() !== '') errors.push(`${rel}:${i + 1}: Expected "key: value".`);
  }
  return { meta, body: lines.slice(i + 1), offset: i + 1 };
}

// Parses body lines into pages. Each page is { title, blocks, questions }.
// A question is { q: blocks, options, answer, accept, explain }.
function parseBody(body, offset, rel) {
  const fail = (index, message) => errors.push(`${rel}:${index + offset + 1}: ${message}`);
  const pages = [];
  let page = { title: '', blocks: [], questions: [] };
  let question = null;
  let paragraph = null;
  let list = null;
  let table = null;

  const target = () => (question ? question.q : page.blocks);
  const flush = () => { paragraph = null; list = null; table = null; };
  const endQuestion = (index) => {
    if (!question) return;
    const right = question.options.filter((o) => o.right).length;
    const kinds = [question.options, question.accept, question.order, question.pairs].filter((list) => list.length).length;
    if (kinds > 1) fail(index, 'A question has one kind of answer: ( ) options, = answers, >> lines to put in order, or <> pairs to match.');
    else if (question.options.length && right !== 1) fail(index, 'Mark exactly one option with (x).');
    else if (kinds === 0) fail(index, 'A question needs ( ) options, an = answer, >> lines to put in order, or <> pairs to match.');
    else if (question.order.length && question.order.length < 3) fail(index, 'A put-in-order question needs at least three >> lines.');
    else if (question.order.length && new Set(question.order).size !== question.order.length) fail(index, 'Two >> lines are the same, so their order cannot be checked.');
    else if (question.pairs.length && question.pairs.length < 3) fail(index, 'A matching question needs at least three <> pairs.');
    else if (question.pairs.length && new Set(question.pairs.map((pair) => pair[1])).size !== question.pairs.length) fail(index, 'Two <> pairs have the same right-hand side.');
    const out = { q: question.q, explain: question.explain.join(' ') };
    if (question.order.length) {
      out.order = question.order;
    } else if (question.pairs.length) {
      out.pairs = question.pairs;
    } else if (question.options.length) {
      out.options = question.options.map((o) => o.text);
      out.answer = question.options.findIndex((o) => o.right);
    } else {
      out.accept = question.accept;
    }
    page.questions.push(out);
    question = null;
  };
  const endPage = (index) => {
    endQuestion(index);
    if (page.title || page.blocks.length || page.questions.length) pages.push(page);
  };

  for (let i = 0; i < body.length; i++) {
    const line = body[i];
    const fence = line.match(/^```(\w*)(?: (\w+))?\s*$/);
    if (fence) {
      flush();
      const code = [];
      const first = i;
      i++;
      while (i < body.length && !/^```\s*$/.test(body[i])) code.push(body[i++]);
      if (i >= body.length) fail(i - 1, 'A ``` code block is never closed.');
      if (fence[1] === 'trace') {
        // Step through code: each line is `code :: name = value; name = value :: note`.
        const steps = code.filter((l) => l.trim() !== '').map((l, n) => {
          const parts = l.split(' :: ');
          if (parts.length < 2 || parts.length > 3) fail(first + 1 + n, 'A trace line is `code :: name = value; name = value`, with an optional ` :: note` after it.');
          const vars = parts[1].trim() === '' || parts[1].trim() === '-' ? [] : parts[1].split(';').map((v) => {
            const eq = v.indexOf('=');
            if (eq < 1) fail(first + 1 + n, 'Each variable in a trace line is written `name = value`, with `;` between them. Use `-` when there are none.');
            return [v.slice(0, eq).trim(), v.slice(eq + 1).trim()];
          });
          const step = { code: parts[0].replace(/\s+$/, ''), vars };
          if (parts[2]) step.note = parts[2].trim();
          return step;
        });
        if (steps.length < 2) fail(first, 'A trace block needs at least two lines.');
        const trace = { t: 'trace', steps };
        if (/^(cs|java|py|gd|js)$/.test(fence[2] || '')) trace.lang = fence[2];
        target().push(trace);
        continue;
      }
      const sample = { t: 'code', code: code.join('\n'), plain: fence[1] === 'text' || fence[1] === 'output' };
      // The language picks the highlighter. Without one the course's own language is used.
      if (/^(cs|java|py|gd|js|html)$/.test(fence[1])) sample.lang = fence[1];
      target().push(sample);
      continue;
    }
    if (line.trim() === '') { flush(); continue; }

    let m;
    if ((m = line.match(/^## (.*)$/))) {
      flush();
      endPage(i);
      page = { title: m[1].trim(), blocks: [], questions: [] };
    } else if ((m = line.match(/^\?\? (.*)$/))) {
      flush();
      endQuestion(i);
      question = { q: [{ t: 'p', text: m[1].trim() }], options: [], accept: [], order: [], pairs: [], explain: [] };
      paragraph = question.q[0];
    } else if (question && (m = line.match(/^\((x| )\) (.*)$/))) {
      flush();
      question.options.push({ right: m[1] === 'x', text: m[2].trim() });
    } else if (question && (m = line.match(/^>> (.*)$/))) {
      // Put in order: the lines are written in the right order and shown shuffled.
      flush();
      question.order.push(m[1].trim());
    } else if (question && (m = line.match(/^<> (.*?) :: (.*)$/))) {
      // Matching: "<> left :: right". The right-hand sides are shown shuffled.
      flush();
      question.pairs.push([m[1].trim(), m[2].trim()]);
    } else if (question && (m = line.match(/^=(i?) ?(.*)$/))) {
      // "= text" must match exactly; "=i text" ignores capital letters.
      flush();
      question.accept.push({ text: m[2], ci: m[1] === 'i' });
    } else if (question && (m = line.match(/^! (.*)$/))) {
      flush();
      question.explain.push(m[1].trim());
    } else if ((m = line.match(/^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)\s*$/))) {
      // ![What the picture shows](file.png "What to capture, until the file exists")
      flush();
      target().push(picture(m[2], m[1], m[3] || '', `${rel}:${i + offset + 1}`));
    } else if ((m = line.match(/^### (.*)$/))) {
      flush();
      target().push({ t: 'h', text: m[1].trim() });
    } else if ((m = line.match(/^> (.*)$/))) {
      const blocks = target();
      const last = blocks[blocks.length - 1];
      if (last && last.t === 'note' && !paragraph && !list && !table) last.text += ' ' + m[1].trim();
      else { flush(); blocks.push({ t: 'note', text: m[1].trim() }); }
    } else if ((m = line.match(/^(-|\d+\.) (.*)$/))) {
      const kind = m[1] === '-' ? 'ul' : 'ol';
      if (!list || list.t !== kind) { flush(); list = { t: kind, items: [] }; target().push(list); }
      list.items.push(m[2].trim());
    } else if (/^\|.*\|\s*$/.test(line)) {
      const cells = line.trim().slice(1, -1).split('|').map((c) => c.trim());
      if (cells.every((c) => /^:?-+:?$/.test(c))) continue;   // the header separator row
      if (!table) { flush(); table = { t: 'table', rows: [] }; target().push(table); }
      table.rows.push(cells);
    } else {
      if (!paragraph) { flush(); paragraph = { t: 'p', text: line.trim() }; target().push(paragraph); }
      else paragraph.text += ' ' + line.trim();
    }
  }
  endPage(body.length);
  return pages;
}

function parseReading(file) {
  const rel = relTo(file);
  const { meta, body, offset } = parseFrontMatter(readLines(file), rel);
  if (!meta.id || !meta.title) { errors.push(`${rel}:1: A reading needs id and title.`); return []; }
  const pages = parseBody(body, offset, rel);
  const steps = [];
  for (const page of pages) {
    if (page.title || page.blocks.length) steps.push({ kind: 'read', title: page.title, blocks: page.blocks });
    for (const q of page.questions) steps.push(Object.assign({ kind: 'ask' }, q));
  }
  if (steps.length === 0) errors.push(`${rel}: The reading has no pages. Start each page with "## Title".`);
  return [{ id: meta.id, type: 'read', title: meta.title, intro: meta.intro || '', chapter: meta.chapter || '', points: 0, category: '', steps }];
}

function parseQuiz(file) {
  const rel = relTo(file);
  const { meta, body, offset } = parseFrontMatter(readLines(file), rel);
  if (!meta.id || !meta.title) { errors.push(`${rel}:1: A knowledge check needs id and title.`); return []; }
  const pages = parseBody(body, offset, rel);
  const intro = [];
  const steps = [];
  for (const page of pages) {
    intro.push(...page.blocks);
    for (const q of page.questions) {
      // A knowledge check is scored by the grading job, which knows only these two kinds.
      if (q.order || q.pairs) errors.push(`${rel}: Put-in-order and matching questions are for readings. A knowledge check takes ( ) options or = answers.`);
      steps.push(Object.assign({ kind: 'ask' }, q));
    }
  }
  if (steps.length === 0) errors.push(`${rel}: The knowledge check has no questions.`);
  const points = Number(meta.points || 0);
  if (!points) warnings.push(`${rel}: no "points:" line, so this knowledge check is worth nothing.`);
  return [{
    id: meta.id, type: 'quiz', title: meta.title, intro: meta.intro || '', introBlocks: intro, chapter: meta.chapter || '',
    points, category: meta.category || 'Quizzes', attempts: Number(meta.attempts || 2), canvas: meta.canvas || '', steps
  }];
}

// ---------- Build it: work the student designs, hands in, and the teacher scores ----------

function parseBuild(file) {
  const rel = relTo(file);
  const { meta, body, offset } = parseFrontMatter(readLines(file), rel);
  if (!meta.id || !meta.title) { errors.push(`${rel}:1: A build activity needs id and title.`); return []; }
  const fail = (index, message) => errors.push(`${rel}:${index + offset + 1}: ${message}`);

  const fields = [];
  const rubric = [];
  const text = [];
  body.forEach((line, index) => {
    const m = line.match(/^@(\w+)\s+(.*)$/);
    if (!m) { text.push(line); return; }
    text.push('');   // keep the line numbers of the rest of the file
    const [, name, rest] = m;
    if (name === 'field') {
      const f = rest.match(/^(\w+)\s+(text|code|output)\s+(.+)$/);
      if (!f) return fail(index, 'Write @field as: @field name text|code|output The label the student sees');
      if (fields.some((field) => field.id === f[1])) return fail(index, `Two fields are named "${f[1]}".`);
      fields.push({ id: f[1], kind: f[2], label: f[3].trim(), needs: [], expects: [] });
    } else if (name === 'need' || name === 'expect') {
      const f = rest.match(/^(\w+)\s+(.+)$/);
      const field = f && fields.find((x) => x.id === f[1]);
      if (!field) return fail(index, `@${name} must name a field declared above it.`);
      if (name === 'expect') { field.expects.push(f[2].trim()); return; }
      const cut = f[2].indexOf(' :: ');
      if (cut === -1) return fail(index, 'Write @need as: @need field what the student sees :: the code the site looks for');
      field.needs.push({ label: f[2].slice(0, cut).trim(), code: f[2].slice(cut + 4).trim() });
    } else if (name === 'rubric') {
      const f = rest.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
      if (!f) return fail(index, 'Write @rubric as: @rubric 5 What earns the points');
      rubric.push({ points: Number(f[1]), text: f[2].trim() });
    } else {
      fail(index, `Unknown line @${name}. Use @field, @need, @expect or @rubric.`);
    }
  });

  // The instructions are one page. A "## " heading becomes a heading inside it.
  const blocks = [];
  for (const page of parseBody(text, offset, rel)) {
    if (page.title) blocks.push({ t: 'h', text: page.title });
    blocks.push(...page.blocks);
    if (page.questions.length) errors.push(`${rel}: A build activity cannot hold ?? questions.`);
  }

  const points = Number(meta.points || 0);
  const total = rubric.reduce((sum, row) => sum + row.points, 0);
  if (!points) errors.push(`${rel}:1: A build activity needs "points:".`);
  if (!fields.length) errors.push(`${rel}: Add at least one @field line for the student to hand in.`);
  if (!rubric.length) errors.push(`${rel}: Add @rubric lines so the work can be scored.`);
  else if (Math.abs(total - points) > 0.001) errors.push(`${rel}: The @rubric lines add up to ${total}, but points is ${points}.`);
  if (!meta.category) errors.push(`${rel}:1: A build activity needs "category:".`);
  return [{
    id: meta.id, type: 'build', title: meta.title, intro: meta.intro || '', chapter: meta.chapter || '',
    points, category: meta.category || '', canvas: meta.canvas || '', blocks, fields, rubric, steps: []
  }];
}

// ---------- Assemble ----------

const files = {};
const lessons = {};
const groups = {};   // the id used in course.json -> the activity ids it expands to

for (const file of findFiles(contentDir)) {
  const made = /\.lab\.(cs|py|gd|js)$/.test(file) ? parseLab(file) : file.endsWith('.read.md') ? parseReading(file)
    : file.endsWith('.build.md') ? parseBuild(file) : parseQuiz(file);
  if (made.length === 0) continue;
  const groupId = made[0].fileId || made[0].id;
  if (groups[groupId]) errors.push(`${relTo(file)}: the id "${groupId}" is used by two content files.`);
  groups[groupId] = made.map((lesson) => lesson.id);
  for (const lesson of made) lessons[lesson.id] = lesson;
}

const campaign = JSON.parse(fs.readFileSync(path.join(contentDir, 'course.json'), 'utf8'));
const used = new Set();
const quests = campaign.modules.map((mod) => {
  const ids = [];
  for (const groupId of mod.activities || []) {
    if (!groups[groupId]) {
      errors.push(`course.json: module "${mod.id}" lists "${groupId}", but no content file has that id.`);
      continue;
    }
    if (used.has(groupId)) errors.push(`course.json: "${groupId}" is listed twice.`);
    used.add(groupId);
    ids.push(...groups[groupId]);
  }
  return { id: mod.id, title: mod.title, blurb: mod.blurb || '', soon: ids.length === 0, needs: [], lessons: ids };
});
for (const groupId of Object.keys(groups)) {
  if (!used.has(groupId)) warnings.push(`"${groupId}" is not in any module in course.json, so students will not see it.`);
}

for (const w of warnings) console.warn('warning: ' + w);
if (errors.length) {
  for (const e of errors) console.error('error: ' + e);
  console.error(`\n${errors.length} error(s). js/course.js was not written.`);
  process.exit(1);
}

const course = {
  title: campaign.title, categories: campaign.categories || [], builtAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  quests, lessons, files
};
// The calendar is shown as written. The site treats it as plain text and never as HTML.
if (calendarFile) course.calendar = fs.readFileSync(calendarFile, 'utf8').replace(/\r\n/g, '\n');
fs.writeFileSync(outFile,
  '// Generated by tools/build-course.mjs from the course content files. Do not edit by hand.\n' +
  'window.COURSE = ' + JSON.stringify(course) + ';\n');

const all = Object.values(lessons);
const count = (type) => all.filter((l) => l.type === type).length;
const points = all.reduce((sum, l) => sum + (l.points || 0), 0);
console.log(`Built ${count('read')} readings, ${count('lab')} labs, ${count('quiz')} knowledge checks and ${count('build')} build activities ` +
  `(${all.reduce((sum, l) => sum + l.steps.length, 0)} steps, ${points} points graded on the site).`);
if (picturesToAdd.length) {
  console.log(`\n${picturesToAdd.length} picture(s) still to add to ${imagesDir}. Until then the site shows a placeholder.`);
  for (const p of picturesToAdd) console.log(`  ${p.name}  (${p.where})\n      ${p.todo}`);
}
