// The course player: the map, the activity players (readings, labs, knowledge checks, build
// activities and code walkthroughs), grades and progress tracking. Every course page loads this file. Course content comes from js/course.js (generated), checking from js/checker.js.
// Also the Calendar page, and the teacher's read-through of an activity or a whole module.
(function () {
  'use strict';

  // C is the checker for the code on screen. A page may load more than one (C#, and the one for
  // Python and GDScript); each lab and each code sample picks by its language.
  var C = window.Checker;
  var DEFAULT_CHECKER = C;
  function checkerFor(lang) {
    var all = window.Checkers || {};
    if (lang === 'py' || lang === 'gd') return all.indent || DEFAULT_CHECKER;
    if (lang === 'cs' || lang === 'java' || lang === 'js' || lang === 'html') return all[lang] || DEFAULT_CHECKER;
    return DEFAULT_CHECKER;
  }
  // On the teacher's own computer the course comes from js/course.js. On the public site that file
  // is not published, and the lessons are loaded from the account service after sign-in.
  var COURSE = window.COURSE || null;
  var localCourse = !!COURSE;
  var courseState = 'idle';   // idle, loading, ready, missing or error
  var Cloud = window.Cloud || { configured: false, init: function () { return Promise.resolve(); } };
  // What makes a course different is in its page's js/site.js, which sets window.SITE_CONFIG before
  // this file loads. The settings are listed in course-player/README.md.
  var CONFIG = window.SITE_CONFIG || {};
  if (CONFIG.lang) C = DEFAULT_CHECKER = checkerFor(CONFIG.lang);
  // What this course calls its activities and the groups they come in.
  var WORDS = Object.assign({ item: 'activity', items: 'activities', group: 'module', groups: 'modules' }, CONFIG.words);
  var GRADED = CONFIG.graded !== false;
  var STORAGE_KEY = CONFIG.storageKey || 'capstone-csharp-v1';
  var SITE = CONFIG.name || 'Capstone C#';
  var AUDIENCE = CONFIG.audience || 'Software Development Capstone';
  var storageKey = STORAGE_KEY;   // signed-in students get their own key, so shared computers do not mix progress
  var app = document.getElementById('app');

  // ---------- Game rules ----------

  var LEVELS = CONFIG.levels || [
    [0, 'New Hire'], [200, 'Intern'], [500, 'Code Cadet'], [1000, 'Line Writer'],
    [1800, 'Junior Developer'], [3000, 'Builder'], [4500, 'Debugger'], [6500, 'Developer'],
    [9000, 'Designer'], [12000, 'Senior Developer'], [16000, 'Architect'], [21000, 'Tech Lead']
  ];
  var BADGES = CONFIG.badges || [
    { id: 'first-line', name: 'First Program', how: 'Get your first lab file to match.' },
    { id: 'lines-100', name: '100 Lines', how: 'Type 100 lines of code.' },
    { id: 'lines-500', name: '500 Lines', how: 'Type 500 lines of code.' },
    { id: 'lines-1000', name: '1,000 Lines', how: 'Type 1,000 lines of code.' },
    { id: 'memory', name: 'First Try', how: 'Earn three stars on a lab: match the file on the first check.' },
    { id: 'perfect-check', name: 'Perfect Check', how: 'Score 100% on a knowledge check.' }
  ];
  var BASE_BADGES = BADGES.slice();
  var ORDER = [];

  function setCourse(course) {
    COURSE = course;
    BADGES = BASE_BADGES.slice();
    ORDER = [];
    if (!course) return;
    Object.keys(course.lessons).forEach(function (id) {
      var lesson = course.lessons[id];
      // DigiLib lessons published before December 2026 do not say what type they are.
      if (!lesson.type) lesson.type = CONFIG.lessonType || 'lab';
      if (lesson.type === 'walk') { lesson.typed = true; lesson.lang = lesson.lang || 'java'; }
    });
    course.quests.forEach(function (quest) {
      if (quest.soon) return;
      // A student is sent only the activities that are assigned. The rest are counted, not shown.
      var all = quest.lessons;
      quest.lessons = all.filter(function (id) { return !!course.lessons[id]; });
      quest.waiting = all.length - quest.lessons.length;
      BADGES.push({ id: 'quest:' + quest.id, name: quest.title, how: 'Finish every ' + WORDS.item + ' in this ' + WORDS.group + '.' });
      ORDER = ORDER.concat(quest.lessons);
    });
  }
  setCourse(COURSE);

  // ---------- Saved progress ----------

  function blankState() {
    return { v: 1, name: '', xp: 0, lines: 0, combo: 0, bestCombo: 0, badges: {}, lessons: {}, settings: { unlockAll: false } };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(storageKey);
      if (raw) return Object.assign(blankState(), JSON.parse(raw));
    } catch (e) { /* storage blocked or corrupt: start fresh */ }
    return blankState();
  }

  var state = loadState();

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch (e) { /* keep playing without saving */ }
    cloudSave(false);
  }

  function blankProgress() {
    return { step: 0, missed: [], mode: 'guided', stars: 0, done: false, earned: { guided: 0, memory: 0 } };
  }

  function peekProgress(id) {
    return state.lessons[id] || blankProgress();
  }

  function progress(id) {
    if (!state.lessons[id]) state.lessons[id] = blankProgress();
    return state.lessons[id];
  }

  // Every lesson is open. These two helpers say what the build order is, so the site can
  // recommend a next lesson and warn when a student jumps ahead of code their project needs.

  // The unfinished lessons whose code this lesson builds on: earlier lessons in the same quest,
  // plus every lesson in the quests this quest needs.
  function missingBefore(id) {
    var byId = {};
    COURSE.quests.forEach(function (quest) { byId[quest.id] = quest; });
    var home = COURSE.quests.find(function (quest) { return quest.lessons.indexOf(id) !== -1; });
    if (!home) return [];
    var needed = [];
    var seen = {};
    function addQuest(questId) {
      var quest = byId[questId];
      if (!quest || seen[questId]) return;
      seen[questId] = true;
      (quest.needs || []).forEach(addQuest);
      needed = needed.concat(quest.lessons);
    }
    (home.needs || []).forEach(addQuest);
    needed = needed.concat(home.lessons.slice(0, home.lessons.indexOf(id)));
    return needed.filter(function (other) { return !peekProgress(other).done; });
  }

  // The first unfinished lesson in map order.
  function nextUp() {
    return ORDER.find(function (id) { return !peekProgress(id).done; }) || null;
  }

  function levelInfo(xp) {
    var level = 0;
    while (level + 1 < LEVELS.length && xp >= LEVELS[level + 1][0]) level++;
    var next = LEVELS[level + 1];
    return {
      number: level + 1, name: LEVELS[level][1], floor: LEVELS[level][0],
      ceiling: next ? next[0] : null
    };
  }

  // ---------- Small helpers ----------

  var esc = C.escapeHtml;

  // Today's date in local time, as YYYY-MM-DD.
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function capital(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function escAttr(s) {
    return esc(s).replace(/"/g, '&quot;');
  }

  // Text allows `code`, **bold** and [links](https://...) only.
  function rich(text) {
    return esc(text)
      // Two backticks at each end let the code hold a backtick: `` `Hi ${name}` ``
      .replace(/`` ?(.+?) ?``(?!`)|`([^`]+)`/g, function (all, long, short) { return '<code>' + (long || short) + '</code>'; })
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }

  // A picture from the site's img folder. If the file is not there yet, the page shows a placeholder
  // that says what to capture (see the 'error' listener near the end of this file).
  function pictureHtml(block) {
    if (!block) return '';
    return '<figure class="shot"><img src="' + escAttr(block.src) + '" alt="' + escAttr(block.alt) + '" loading="lazy"' +
      ' data-todo="' + escAttr(block.todo || '') + '">' +
      '<figcaption>' + rich(block.alt) + '</figcaption></figure>';
  }

  function picturesHtml(list) {
    return (list || []).map(pictureHtml).join('');
  }

  // The table that says what each piece of a line of code means.
  function piecesHtml(rows) {
    if (!rows || !rows.length) return '';
    return '<table class="pieces"><thead><tr><th scope="col">Piece</th><th scope="col">What it means</th></tr></thead><tbody>' +
      rows.map(function (row) { return '<tr><th scope="row">' + rich(row[0]) + '</th><td>' + rich(row[1]) + '</td></tr>'; }).join('') +
      '</tbody></table>';
  }

  // Which program a lab's code is run in.
  var TOOLS = { cs: 'Visual Studio', py: 'PyCharm', gd: 'Godot', java: 'IntelliJ', js: 'WebStorm' };
  function toolOf(lesson) {
    return TOOLS[lesson.lang] || TOOLS.cs;
  }

  // Step through code one line at a time and watch the variables change. Every state is drawn
  // up front and one click handler for the whole page shows the right one.
  function traceHtml(block) {
    var steps = block.steps;
    var lang = block.lang || CONFIG.lang;
    var lines = steps.map(function (step, i) {
      return '<span class="trace-line" data-line="' + i + '">' +
        (lang ? checkerFor(lang).highlight(step.code) : esc(step.code)) + '</span>';
    }).join('');
    var states = steps.map(function (step, i) {
      var before = {};
      (i ? steps[i - 1].vars : []).forEach(function (pair) { before[pair[0]] = pair[1]; });
      var rows = step.vars.map(function (pair) {
        var changed = before[pair[0]] !== pair[1];
        return '<tr' + (changed ? ' class="changed"' : '') + '><th scope="row"><code>' + esc(pair[0]) + '</code></th><td><code>' +
          esc(pair[1]) + '</code>' + (changed ? ' <span class="trace-flag">' + (pair[0] in before ? 'changed' : 'new') + '</span>' : '') + '</td></tr>';
      }).join('');
      return '<div class="trace-state" data-state="' + i + '" hidden>' +
        (rows ? '<table class="doc trace-vars"><thead><tr><th scope="col">Name</th><th scope="col">Value</th></tr></thead><tbody>' + rows + '</tbody></table>'
          : '<p class="muted">No variables yet.</p>') +
        (step.note ? '<p class="trace-note">' + rich(step.note) + '</p>' : '') + '</div>';
    }).join('');
    return '<div class="trace" data-at="-1" data-steps="' + steps.length + '">' +
      '<div class="trace-main"><pre class="code sample trace-code">' + lines + '</pre>' +
      '<div class="trace-side" aria-live="polite"><div class="trace-state" data-state="-1"><p class="muted">Nothing has run yet, so memory is empty. Press <strong>Run the next line</strong>, or <strong>Play</strong> to watch.</p></div>' + states + '</div></div>' +
      '<div class="trace-bar"><button type="button" class="btn small ghost" data-trace="back" disabled>Back</button>' +
      '<button type="button" class="btn small ghost" data-trace="play">Play</button>' +
      '<span class="trace-count">Line 0 of ' + steps.length + '</span>' +
      '<button type="button" class="btn small" data-trace="next">Run the next line</button></div></div>';
  }

  var TRACE_PLAY_MS = 1500;

  function traceShow(trace, at) {
    var total = Number(trace.getAttribute('data-steps'));
    trace.setAttribute('data-at', at);
    Array.prototype.forEach.call(trace.querySelectorAll('.trace-line'), function (line) {
      var i = Number(line.getAttribute('data-line'));
      line.classList.toggle('now', i === at);
      line.classList.toggle('ran', i < at);
    });
    Array.prototype.forEach.call(trace.querySelectorAll('.trace-state'), function (shown) {
      shown.hidden = Number(shown.getAttribute('data-state')) !== at;
    });
    trace.querySelector('.trace-count').textContent = 'Line ' + (at + 1) + ' of ' + total;
    trace.querySelector('[data-trace="back"]').disabled = at < 0;
    trace.querySelector('[data-trace="next"]').textContent = at >= total - 1 ? 'Start again' : 'Run the next line';
  }

  function traceStop(trace) {
    if (trace.playTimer) clearInterval(trace.playTimer);
    trace.playTimer = null;
    trace.classList.remove('playing');
    trace.querySelector('[data-trace="play"]').textContent = 'Play';
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('[data-trace]');
    if (!button) return;
    var trace = button.closest('.trace');
    var total = Number(trace.getAttribute('data-steps'));
    var at = Number(trace.getAttribute('data-at'));
    var kind = button.getAttribute('data-trace');
    var playing = !!trace.playTimer;
    traceStop(trace);
    if (kind === 'back') { traceShow(trace, Math.max(-1, at - 1)); return; }
    if (kind === 'next') { traceShow(trace, at >= total - 1 ? -1 : at + 1); return; }
    if (playing) return;   // the button said Pause
    // Play: run a line now, then one more every second and a half, and stop on the last line.
    // From the last line it starts again from the top.
    traceShow(trace, at >= total - 1 ? 0 : at + 1);
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || Number(trace.getAttribute('data-at')) >= total - 1) return;
    button.textContent = 'Pause';
    trace.classList.add('playing');
    trace.playTimer = setInterval(function () {
      if (!document.contains(trace)) { clearInterval(trace.playTimer); trace.playTimer = null; return; }
      var now = Number(trace.getAttribute('data-at')) + 1;
      traceShow(trace, now);
      if (now >= total - 1) traceStop(trace);
    }, TRACE_PLAY_MS);
  });

  // Readings and questions are stored as a list of blocks, never as HTML.
  function blocksHtml(blocks) {
    var asks = 0;
    return (blocks || []).map(function (block) {
      if (block.t === 'img') return pictureHtml(block);
      if (block.t === 'p') return '<p>' + rich(block.text) + '</p>';
      if (block.t === 'h') return '<h3>' + rich(block.text) + '</h3>';
      if (block.t === 'note') return '<div class="note">' + rich(block.text) + '</div>';
      if (block.t === 'code') return '<pre class="code sample">' + (block.plain ? esc(block.code) : checkerFor(block.lang).highlight(block.code)) + '</pre>';
      if (block.t === 'trace') return traceHtml(block);
      if (block.t === 'ask') return askHtml(block, asks++);
      if (block.t === 'ul' || block.t === 'ol') {
        return '<' + block.t + '>' + block.items.map(function (item) { return '<li>' + rich(item) + '</li>'; }).join('') + '</' + block.t + '>';
      }
      if (block.t === 'table') {
        return '<div class="tablewrap"><table class="doc"><thead><tr>' +
          block.rows[0].map(function (cell) { return '<th scope="col">' + rich(cell) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          block.rows.slice(1).map(function (row) {
            return '<tr>' + row.map(function (cell) { return '<td>' + rich(cell) + '</td>'; }).join('') + '</tr>';
          }).join('') + '</tbody></table></div>';
      }
      return '';
    }).join('');
  }

  var TYPE_NAMES = { read: 'Reading', lab: 'Coding lab', quiz: 'Knowledge check', build: 'Build it', walk: 'Lesson' };

  function typeChip(type) {
    return '<span class="chip chip-' + type + '">' + TYPE_NAMES[type] + '</span>';
  }

  // A walkthrough says which project its code belongs to. Everything else says what kind of activity it is.
  function repoChip(repo) {
    return repo ? '<span class="chip chip-' + escAttr(repo.toLowerCase()) + '">' + esc(repo) + '</span>' : '';
  }
  function lessonChip(lesson) {
    return lesson.type === 'walk' ? repoChip(lesson.repo) : typeChip(lesson.type);
  }

  // Labs and walkthroughs earn stars.
  function hasStars(lesson) {
    return lesson.type === 'lab' || lesson.type === 'walk';
  }

  // Points earned on a graded activity, or null if there is nothing to grade yet.
  function earnedPoints(lesson, p) {
    if (!lesson.points) return null;
    if (lesson.type === 'quiz') {
      if (!p.attempts || !p.attempts.length) return null;
      var best = Math.max.apply(null, p.attempts.map(function (a) { return a.right / a.total; }));
      return Math.round(lesson.points * best * 100) / 100;
    }
    // Build activities are scored by the teacher.
    if (lesson.type === 'build') return p.score ? p.score.total : null;
    return p.done ? lesson.points : null;
  }

  function fmtPoints(n) {
    return String(Math.round(n * 100) / 100);
  }

  function starsHtml(count) {
    var out = '<span class="stars" role="img" aria-label="' + count + ' of 3 stars">';
    for (var i = 1; i <= 3; i++) out += '<span class="' + (i <= count ? 'on' : 'off') + '">★</span>';
    return out + '</span>';
  }

  function toast(text, kind) {
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' toast-' + kind : '');
    el.textContent = text;
    document.getElementById('toasts').appendChild(el);
    setTimeout(function () { el.classList.add('leaving'); }, 2600);
    setTimeout(function () { el.remove(); }, 3100);
  }

  function copyText(text, doneMessage) {
    function fallback() {
      var area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      area.remove();
      toast(ok ? doneMessage : 'Copy failed. Select the text and copy it by hand.', ok ? '' : 'bad');
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(doneMessage); }, fallback);
    } else {
      fallback();
    }
  }

  // The code of a step with blank edges and shared indentation removed.
  function stepCode(lesson, step) {
    var lines = COURSE.files[lesson.fileId].lines.slice(step.from, step.to);
    while (lines.length && lines[0].trim() === '') lines.shift();
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
    var indent = Infinity;
    lines.forEach(function (line) {
      if (line.trim() !== '') indent = Math.min(indent, line.match(/^\s*/)[0].length);
    });
    if (indent === Infinity) indent = 0;
    return lines.map(function (line) { return line.slice(indent); }).join('\n');
  }

  function typedLineCount(code) {
    return C.tokenize(code).length === 0 ? 0 : code.split('\n').filter(function (line) {
      return C.tokenize(line).length > 0;
    }).length;
  }

  function awardBadge(id) {
    if (state.badges[id]) return;
    var badge = BADGES.find(function (b) { return b.id === id; });
    if (!badge) return;
    state.badges[id] = today();
    toast('Badge earned: ' + badge.name, 'gold');
  }

  function addXp(amount) {
    if (amount <= 0) return;
    var before = levelInfo(state.xp).number;
    state.xp += amount;
    var after = levelInfo(state.xp);
    if (after.number > before) toast('Level ' + after.number + ': ' + after.name, 'gold');
  }

  // ---------- Header and footer ----------

  function renderPlayer() {
    var info = levelInfo(state.xp);
    var span = info.ceiling ? info.ceiling - info.floor : 1;
    var pct = info.ceiling ? Math.round(100 * (state.xp - info.floor) / span) : 100;
    document.getElementById('player').innerHTML =
      '<span class="level">Lv ' + info.number + '</span>' +
      '<span class="rank">' + esc(info.name) + '</span>' +
      '<span class="xpbar" title="' + state.xp + ' XP"><span style="width:' + pct + '%"></span></span>' +
      '<span class="xp">' + state.xp.toLocaleString() + ' XP' +
      (info.ceiling ? ' <span class="muted">/ ' + info.ceiling.toLocaleString() + '</span>' : '') + '</span>';
  }

  // The commits the walkthroughs were built from, or '' when that is not known.
  function sourcesText(sources) {
    return Object.keys(sources || {}).filter(function (repo) { return sources[repo]; })
      .map(function (repo) { return esc(repo) + ' <code>' + esc(sources[repo]) + '</code>'; }).join(' and ');
  }

  function renderFooter() {
    var from = COURSE ? sourcesText(COURSE.sources) : '';
    document.getElementById('footer').innerHTML =
      (from ? 'Lessons match ' + from + '. ' : '') +
      (COURSE && COURSE.builtAt ? 'Course content built ' + esc(COURSE.builtAt) + '. ' : '') +
      (account ? 'Progress is saved to your account (' + esc(account.email) + ').'
        : 'Progress is saved in this browser on this computer.' + (Cloud.configured ? ' Sign in to save it to your account.' : ''));
  }

  // ---------- Map ----------

  function renderMap() {
    document.title = SITE;
    var labs = ORDER.filter(function (id) { return COURSE.lessons[id].type === 'lab'; });
    var walks = ORDER.some(function (id) { return COURSE.lessons[id].type === 'walk'; });
    var totalStars = 0;
    var starred = 0;
    var doneCount = 0;
    var earned = 0;
    var possible = 0;
    ORDER.forEach(function (id) {
      var p = peekProgress(id);
      var lesson = COURSE.lessons[id];
      if (hasStars(lesson)) { totalStars += p.stars; starred++; }
      if (p.done) doneCount++;
      possible += lesson.points || 0;
      earned += earnedPoints(lesson, p) || 0;
    });

    var firstModule = COURSE.quests.filter(function (quest) { return !quest.soon && quest.lessons.length; })[0];
    var html = (canRead() && firstModule
      ? '<p class="read-entry"><a class="btn" href="#/read-module/' + encodeURIComponent(firstModule.id) + '">Teacher: read the course straight through</a>' +
        '<span class="muted">' + (GRADED ? 'Every reading, lab, assignment and knowledge check' : 'Every ' + WORDS.item + ' in a ' + WORDS.group) + ' on one page, with the answers. Nothing to type or unlock.</span></p>'
      : '') + '<section class="hero">';
    if (!state.name) {
      html += '<form class="namebox" id="name-form"><label for="name-input">What is your name?</label>' +
        '<div class="row"><input id="name-input" autocomplete="name" maxlength="40" required>' +
        '<button class="btn primary">Start</button></div>' +
        '<p class="muted">It goes on your progress report.</p></form>';
    } else {
      html += '<h1>' + esc(state.name) + '</h1>';
    }
    html += '<dl class="stats">' +
      '<div><dt>' + capital(WORDS.items) + '</dt><dd>' + doneCount + '<span class="muted"> / ' + ORDER.length + '</span></dd></div>' +
      (GRADED ? '<div><dt>Site points</dt><dd>' + fmtPoints(earned) + '<span class="muted"> / ' + possible + '</span></dd></div>' : '') +
      '<div><dt>' + (GRADED ? 'Lab stars' : 'Stars') + '</dt><dd>' + totalStars + '<span class="muted"> / ' + starred * 3 + '</span></dd></div>' +
      '<div><dt>Lines typed</dt><dd>' + state.lines.toLocaleString() + '</dd></div>' +
      (walks ? '<div><dt>Best combo</dt><dd>' + state.bestCombo + '</dd></div>' : '') +
      '</dl></section>';

    html += '<section class="howto"><h2>How it works</h2><ol>' + (CONFIG.howto ? CONFIG.howto.map(function (line) { return '<li>' + rich(line) + '</li>'; }).join('') :
      '<li><strong>Readings</strong> teach each chapter. Read a page, answer the practice questions, move on. They are not graded.</li>' +
      (!labs.length ? '' : labs.some(function (lab) { return lab.typed; })
        ? '<li><strong>Coding labs</strong> build a real program one step at a time. You type each step here and the site checks it as you type. Then you copy the file into ' + toolOf(labs.filter(function (lab) { return lab.typed; })[0]) + ' and run it. Finishing a lab earns its points. Stars are for practice: three when nine steps in ten are right the first time.</li>'
        : '<li><strong>Coding labs</strong> build a real C# program one step at a time. Set up the starter project in Visual Studio, type each step there, then paste your finished file here to be checked. Finishing a lab earns its points. Stars are for practice: three when your file matches on the first check.</li>') +
      '<li><strong>Build it</strong> activities give you a goal and no code. You plan it, write it, and hand it in for your teacher to score.</li>' +
      '<li><strong>Knowledge checks</strong> are graded. You get two attempts and the better score counts.</li>' +
      '<li>Work through each module in order. <strong>Next up</strong> marks where you are.</li>') +
      '</ol></section>';

    html += '<section class="badges"><h2>Badges</h2><ul>';
    BADGES.forEach(function (badge) {
      var got = state.badges[badge.id];
      html += '<li class="' + (got ? 'earned' : '') + '" title="' + escAttr(badge.how) + '">' +
        '<span class="medal" aria-hidden="true">' + (got ? '★' : '☆') + '</span>' + esc(badge.name) +
        '<span class="visually-hidden">' + (got ? ' (earned)' : ' (not yet earned)') + '</span></li>';
    });
    html += '</ul></section>';

    var upNext = nextUp();
    var groupNumber = 0;
    COURSE.quests.forEach(function (quest) {
      if (quest.soon) return;
      groupNumber++;
      var finished = quest.lessons.filter(function (id) { return peekProgress(id).done; }).length;
      html += '<section class="quest"><header><h2>' + (CONFIG.numbered ? '<span class="qnum">' + groupNumber + '</span>' : '') + esc(quest.title) + '</h2>' + repoChip(quest.repo) +
        '<span class="qcount">' + finished + ' / ' + quest.lessons.length + '</span>' +
        (canRead() && quest.lessons.length ? '<a class="btn small" href="#/read-module/' + encodeURIComponent(quest.id) + '">Read it all</a>' : '') + '</header>' +
        '<p class="blurb">' + esc(quest.blurb) + '</p>' +
        (quest.waiting ? '<p class="muted">' + (quest.lessons.length ? quest.waiting + ' more ' + (quest.waiting === 1 ? WORDS.item + ' has' : WORDS.items + ' have') + ' not been assigned yet.' : 'Nothing in this ' + WORDS.group + ' has been assigned yet.') + '</p>' : '') +
        '<div class="cards">';
      quest.lessons.forEach(function (id) {
        var lesson = COURSE.lessons[id];
        var p = peekProgress(id);
        var pct = p.done ? 100 : lesson.steps.length ? Math.round(100 * p.step / lesson.steps.length) : 0;
        var started = p.step > 0 || (p.answers && Object.keys(p.answers).length > 0) ||
          (p.fields && Object.keys(p.fields).some(function (key) { return p.fields[key]; }));
        var status = p.done ? 'done' : (started ? 'started' : (id === upNext ? 'next' : 'ready'));
        var got = earnedPoints(lesson, p);
        var left;
        if (hasStars(lesson)) left = starsHtml(p.stars);
        else if (lesson.type === 'quiz') left = '<span class="score">' + (waiting(lesson, p) ? 'Waiting for score' : got === null ? 'Not taken' : fmtPoints(got) + ' / ' + lesson.points) + '</span>';
        else if (lesson.type === 'build') left = '<span class="score">' + (p.handedAt || p.score ? buildStatus(lesson, p).replace(/^./, function (c) { return c.toUpperCase(); }) : started ? 'Started' : '') + '</span>';
        else left = '<span class="score">' + (p.done ? 'Read' : started ? 'Started' : '') + '</span>';
        var right = (id === upNext && !p.done ? '<strong class="nexttag">Next up</strong> · ' : '') +
          (lesson.type === 'walk' ? lesson.steps.length + ' steps' : lesson.points ? lesson.points + ' pts' : 'Not graded');
        html += '<a class="card ' + status + '" href="#/lesson/' + id + '">' +
          '<span class="card-top">' + lessonChip(lesson) +
            (lesson.type === 'walk' ? '<span class="cardfile">' + esc(lesson.path.split('/').pop()) +
              (lesson.parts > 1 ? ' · part ' + lesson.part + ' of ' + lesson.parts : '') + '</span>' : '') +
            (lesson.type === 'lab' && lesson.parts > 1 ? '<span>part ' + lesson.part + ' of ' + lesson.parts + '</span>' : '') + '</span>' +
          '<span class="card-title">' + esc(lesson.title) + '</span>' +
          '<span class="card-bottom">' + left + '<span class="muted">' + right + '</span></span>' +
          '<span class="bar"><span style="width:' + pct + '%"></span></span></a>';
      });
      html += '</div></section>';
    });

    var soon = COURSE.quests.filter(function (quest) { return quest.soon; });
    if (soon.length) {
      html += '<section class="quest soon"><header><h2>Coming up</h2></header><ul class="soonlist">';
      soon.forEach(function (quest) {
        html += '<li><strong>' + esc(quest.title) + '</strong> ' + esc(quest.blurb) + '</li>';
      });
      html += '</ul></section>';
    }

    app.className = 'map';
    app.innerHTML = html;

    var form = document.getElementById('name-form');
    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        state.name = document.getElementById('name-input').value.trim();
        save();
        renderMap();
      });
    }
  }

  // ---------- Activity player ----------

  // What is on screen right now: { lesson, missedThisStep, peeked, lastRange, runXp, view }.
  var run = null;

  function lessonHead(lesson, sub, extra) {
    return '<div class="lesson-head">' +
      '<a class="back" href="#/">← Map</a>' +
      '<div class="lesson-title"><h1>' + esc(lesson.title) + '</h1>' +
        '<span class="muted">' + lessonChip(lesson) + ' ' + sub + '</span></div>' +
        (canRead() ? '<a class="btn small" href="#/read/' + lesson.id + '">Read it all</a>' : '') + (extra || '') +
      '</div>';
  }

  // Earlier activities in the same module that are not finished yet.
  function orderNote(lesson) {
    var missing = missingBefore(lesson.id);
    if (!missing.length) return '';
    var first = COURSE.lessons[missing[0]];
    return '<div class="jumpnote"><strong>You are jumping ahead.</strong> This comes after ' +
      '<a href="#/lesson/' + first.id + '">' + esc(first.title) + '</a>' +
      (missing.length > 1 ? ' and ' + (missing.length - 1) + ' more' : '') + ', which you have not finished.</div>';
  }

  function renderLesson(id) {
    var lesson = COURSE.lessons[id];
    if (!lesson) { location.hash = '#/'; return; }
    if (!run || run.lesson !== lesson) run = { lesson: lesson, missedThisStep: false, peeked: false, lastRange: null, runXp: 0, view: null };
    document.title = lesson.title + ' · ' + SITE;
    C = checkerFor(lesson.lang);
    if (lesson.type === 'read') renderReading(lesson);
    else if (lesson.type === 'quiz') renderQuiz(lesson);
    else if (lesson.type === 'build') renderBuild(lesson);
    else renderLab(lesson);
  }

  // Labs: the student types each step in Visual Studio, then pastes the file here to be checked.
  // Walkthroughs (DigiLib Mastery) use the same page. The student types every step here, the code
  // stays covered until they peek, and ideas are taught in concept steps between the code.

  // The last step that adds code. The file is checked once the student is past it.
  function lastCodeStep(lesson) {
    for (var i = lesson.steps.length - 1; i >= 0; i--) {
      if (lesson.steps[i].kind !== 'check' && lesson.steps[i].kind !== 'task') return i;
    }
    return -1;
  }

  function needsFileCheck(lesson, p) {
    // A lab typed on the site has every step checked as it is typed, so there is no file to paste.
    if (lesson.typed) return false;
    var last = lastCodeStep(lesson);
    return last >= 0 && !p.checked && p.step > last;
  }

  function renderLab(lesson) {
    var p = progress(lesson.id);
    var total = lesson.steps.length;
    var gate = needsFileCheck(lesson, p);
    var atEnd = p.step >= total && !gate;
    var pct = Math.round(100 * Math.min(p.step, total) / total);

    app.className = 'lesson';
    app.innerHTML =
      lessonHead(lesson, atEnd ? 'Finished' : gate ? 'Check your file' : 'Step ' + (p.step + 1) + ' of ' + total, lesson.type === 'walk' ? walkControls(p) : '') +
      '<div class="progressbar"><span style="width:' + pct + '%"></span></div>' +
      '<div class="lesson-body"><section class="stepcard" id="stepcard"></section>' +
      '<aside class="filepanel" id="filepanel"></aside></div>';

    app.querySelectorAll('.mode button').forEach(function (button) {
      button.addEventListener('click', function () { changeMode(lesson, button.dataset.mode); });
    });

    renderFilePanel(lesson, p);
    if (gate) renderFileCheck(lesson, p);
    else if (atEnd && lesson.type === 'walk') renderWalkFinished(lesson, p);
    else if (atEnd) renderFinished(lesson, p);
    else renderStep(lesson, p);
  }

  // A walkthrough is played Guided, or in Memory mode, where a peek counts as a miss.
  function walkControls(p) {
    return '<div class="mode" role="group" aria-label="Mode">' +
        '<button type="button" data-mode="guided" class="' + (p.mode === 'guided' ? 'on' : '') + '" aria-pressed="' + (p.mode === 'guided') + '" title="Peeking at the code is free.">Guided</button>' +
        '<button type="button" data-mode="memory" class="' + (p.mode === 'memory' ? 'on' : '') + '" aria-pressed="' + (p.mode === 'memory') + '" title="Peeking counts as a miss. Needed for three stars.">Memory</button>' +
      '</div>' +
      '<div class="combo' + (state.combo >= 3 ? ' hot' : '') + '" title="Clean steps in a row">Combo <strong>' + state.combo + '</strong></div>';
  }

  function changeMode(lesson, mode) {
    var p = progress(lesson.id);
    if (p.mode === mode) return;
    if (p.step > 0 && p.step < lesson.steps.length &&
        !confirm('Changing mode starts this lesson again from step 1. Change it?')) return;
    restart(lesson, mode);
  }

  function restart(lesson, mode) {
    var p = progress(lesson.id);
    if (mode) p.mode = mode;
    p.step = 0;
    p.missed = [];
    p.fails = 0;
    p.shown = {};
    p.checked = false;
    p.t = Date.now();
    run = null;
    save();
    renderLesson(lesson.id);
  }

  function renderFilePanel(lesson, p) {
    var file = COURSE.files[lesson.fileId];
    var total = lesson.steps.length;
    var upTo = p.step >= total ? lesson.steps[total - 1].to : lesson.steps[p.step].from;
    var lines = file.lines.slice(0, upTo);
    var range = run.lastRange;
    // A recall step's code stays out of the panel until the file has been checked, unless the
    // student asked to see it. Otherwise pressing Next would give the answer away.
    var hide = {};
    if (!p.checked && !lesson.typed) {
      lesson.steps.forEach(function (step, index) {
        if (!step.faded || index >= p.step || (p.shown && p.shown[index])) return;
        var first = -1;
        for (var k = step.from; k < step.to && k < upTo; k++) {
          if (first === -1 && lines[k].trim() !== '') first = k;
          hide[k] = 'skip';
        }
        if (first !== -1) hide[first] = lines[first].match(/^\s*/)[0] + '// (the code you wrote for this step)';
      });
    }
    var panel = document.getElementById('filepanel');

    var body;
    if (lines.join('').trim() === '') {
      body = '<p class="empty">Nothing here yet. Each step you finish is added to this file.</p>';
    } else {
      // Highlight the newest step, not the blank lines around it.
      var freshFrom = range ? range[0] : 0;
      var freshTo = range ? range[1] : 0;
      while (freshFrom < freshTo && lines[freshFrom].trim() === '') freshFrom++;
      while (freshTo > freshFrom && lines[freshTo - 1].trim() === '') freshTo--;
      var shown = [];
      lines.forEach(function (text, index) {
        if (hide[index] === 'skip') return;
        shown.push({ text: hide[index] || text, fresh: index >= freshFrom && index < freshTo });
      });
      var highlighted = C.highlight(shown.map(function (line) { return line.text; }).join('\n')).split('\n');
      body = '<pre class="code file' + (lesson.type === 'walk' ? ' copyable' : '') + '" id="filecode">' + highlighted.map(function (lineHtml, index) {
        return '<span class="line' + (shown[index].fresh ? ' fresh' : '') + '">' + (lineHtml || ' ') + '</span>';
      }).join('') + '</pre>';
    }

    var tool = toolOf(lesson);
    var walk = lesson.type === 'walk';
    panel.innerHTML =
      '<header><div class="filepath">' + (walk ? repoChip(lesson.repo) : '<span class="chip chip-lab">' + esc(lesson.project) + '</span>') +
        '<span class="path" title="' + escAttr(lesson.path) + '">' + esc(lesson.path) + '</span></div>' +
        (walk ? '<div class="row"><button type="button" class="btn small" id="copy-new"' + (range ? '' : ' disabled') + '>Copy new lines</button>' +
            '<button type="button" class="btn small ghost" id="copy-all"' + (lines.length ? '' : ' disabled') + '>Copy file so far</button></div>'
          : lesson.typed && lines.join('').trim() !== '' ? '<button type="button" class="btn small" id="copy-file">Copy the file so far</button>' : '') +
      '</header>' + body +
      '<p class="panel-note">' + (walk ? 'This is what your file in ' + tool + ' should look like so far. New lines are highlighted.'
        : lesson.typed
        ? 'Every step you finish is added here. Copy it into <code>' + esc(lesson.path.split('/').pop()) + '</code> in ' + tool + ' when a step tells you to run it.'
        : 'This is what your file in Visual Studio should look like so far. New lines are highlighted.') +
      (Object.keys(hide).length ? ' Steps you wrote yourself are shown as a comment until your file has been checked.' : '') + '</p>';
    var copyFile = document.getElementById('copy-file');
    if (copyFile) {
      copyFile.addEventListener('click', function () {
        copyText(lines.join('\n').replace(/\n+$/, '') + '\n', 'Copied. In ' + tool + ', select everything in the file and paste over it.');
      });
    }

    if (walk) {
      document.getElementById('copy-new').addEventListener('click', function () {
        copyText(file.lines.slice(range[0], range[1]).join('\n') + '\n', 'New lines copied. Paste them into ' + tool + '.');
      });
      document.getElementById('copy-all').addEventListener('click', function () {
        copyText(lines.join('\n') + '\n', 'File so far copied.');
      });
    }

    var code = document.getElementById('filecode');
    if (code) {
      var fresh = code.querySelector('.fresh');
      if (fresh) code.scrollTop = Math.max(0, fresh.offsetTop - code.clientHeight / 2);
      else code.scrollTop = code.scrollHeight;
    }
  }

  // A whole file the student copies, such as the page a JavaScript lab belongs to.
  function copyFileHtml(copy) {
    if (!copy) return '';
    return '<p><strong>' + esc(copy.name) + '</strong></p><pre class="code sample">' + checkerFor(copy.lang).highlight(copy.code) + '</pre>';
  }

  function walkIntroHtml(lesson) {
    var where = lesson.part === 1
      ? 'In ' + toolOf(lesson) + ', open the <strong>' + esc(lesson.repo) + '</strong> project and create or open <code>' + esc(lesson.path) + '</code>.'
      : 'Keep going in <code>' + esc(lesson.path.split('/').pop()) + '</code>, right where part ' + (lesson.part - 1) + ' stopped.';
    var missing = missingBefore(lesson.id);
    var warning = '';
    if (missing.length) {
      var first = COURSE.lessons[missing[0]];
      warning = '<div class="jumpnote"><strong>You are jumping ahead.</strong> This code builds on ' +
        (missing.length === 1 ? 'a lesson' : missing.length + ' lessons') + ' you have not finished, starting with ' +
        '<a href="#/lesson/' + first.id + '">' + esc(first.title) + '</a>. You can do this one now, but your project will not ' +
        'build until ' + (missing.length === 1 ? 'that is' : 'those are') + ' done.</div>';
    }
    return warning + '<div class="intro">' + (lesson.intro ? '<p>' + rich(lesson.intro) + '</p>' : '') + '<p>' + where + '</p></div>';
  }

  function introHtml(lesson) {
    if (lesson.type === 'walk') return walkIntroHtml(lesson);
    var where = lesson.part > 1
      ? '<p>Keep going in <code>' + esc(lesson.path.split('/').pop()) + '</code>, right where part ' + (lesson.part - 1) + ' stopped.</p>'
      : lesson.steps[0].setup ? ''
      : lesson.typed
      ? '<p>You type each step here and the site checks it. When a step says to run it, you copy the file into <code>' +
        esc(lesson.path) + '</code> in your <strong>' + esc(lesson.project) + '</strong> project in ' + toolOf(lesson) + '.</p>'
      : '<p>In Visual Studio, open the <strong>' + esc(lesson.project) + '</strong> project and open <code>' + esc(lesson.path) + '</code>.</p>';
    return orderNote(lesson) + '<div class="intro">' + (lesson.intro ? '<p>' + rich(lesson.intro) + '</p>' : '') + where + '</div>';
  }

  // The standard first step of a lab that starts a new project.
  function setupHtml(lesson) {
    return '<p class="explain">Every lab starts from an empty starter project in Visual Studio. Set yours up before you type anything.</p>' +
      '<ol class="setup">' +
      '<li>Open Visual Studio and choose <strong>Create a new project</strong>.</li>' +
      '<li>Pick <strong>Console App</strong>. Use the one tagged <strong>C#</strong>, not Visual Basic and not .NET Framework. Press <strong>Next</strong>.</li>' +
      '<li>Name the project <code>' + esc(lesson.project) + '</code>, spelled and capitalized exactly like that. Press <strong>Next</strong>.</li>' +
      '<li>Leave the newest .NET version selected and tick <strong>Do not use top-level statements</strong>. Press <strong>Create</strong>.</li>' +
      '<li>Visual Studio opens <code>Program.cs</code> with some code already in it. Click in the file, press <kbd>Ctrl</kbd>+<kbd>A</kbd> to select it all, and press <kbd>Delete</kbd>. You start from an empty file.</li>' +
      '</ol>' +
      '<p class="tip muted">Keep this page and Visual Studio side by side. You read each step here and type it there.</p>';
  }

  function renderStep(lesson, p) {
    var step = lesson.steps[p.step];
    var card = document.getElementById('stepcard');
    var html = p.step === 0 ? introHtml(lesson) : '';

    if (step.setup) {
      card.innerHTML = '<div class="kind kind-check">Set up your starter project</div>' + html + setupHtml(lesson) +
        '<div class="actions"><button type="button" class="btn primary" id="next">My project is ready</button></div>';
      bindNext(lesson, step);
      return;
    }

    if (step.kind === 'concept') { renderConcept(lesson, step, html); return; }

    html += '<p class="explain">' + rich(step.explain) + '</p>' + piecesHtml(step.rows) + pictureHtml(step.img) + picturesHtml(step.imgs);
    var tool = toolOf(lesson);

    if (step.kind === 'check') {
      html += copyFileHtml(step.copy) + '<div class="actions"><button type="button" class="btn primary" id="next">Done, keep going</button>' +
        (step.copy ? '<button type="button" class="btn" id="copy-page">Copy ' + esc(step.copy.name) + '</button>' : '') + '</div>';
      card.innerHTML = '<div class="kind kind-check">' + (lesson.typed && lesson.type !== 'walk' ? 'Do this in ' + tool : 'Checkpoint') + '</div>' + html;
      if (step.copy) {
        document.getElementById('copy-page').addEventListener('click', function () {
          copyText(step.copy.code + '\n', 'Copied. Paste it into ' + step.copy.name + '.');
        });
      }
      bindNext(lesson, step);
      return;
    }

    if (step.kind === 'task') {
      renderTask(lesson, p, step, html);
      return;
    }

    var code = stepCode(lesson, step);
    if (step.kind === 'given') {
      html += '<pre class="code target">' + C.highlight(code) + '</pre>' +
        '<div class="actions"><button type="button" class="btn primary" id="next">I have added it, next</button>' +
        '<button type="button" class="btn" id="copy-given">Copy</button></div>';
      card.innerHTML = '<div class="kind kind-given">Copy this in</div>' + html;
      document.getElementById('copy-given').addEventListener('click', function () {
        var file = COURSE.files[lesson.fileId];
        copyText(file.lines.slice(step.from, step.to).join('\n') + '\n', 'Copied. Paste it into ' + tool + '.');
      });
      bindNext(lesson, step);
      return;
    }

    if (lesson.typed) {
      renderTypedStep(lesson, p, step, code, html);
      return;
    }

    // A recall step hides its code: the student has met everything it needs and writes it from the description.
    var hidden = step.faded && !(p.shown && p.shown[p.step]);
    html += (hidden
        ? '<div class="recall"><p><strong>Write this one yourself.</strong> You have already used everything it needs. ' +
          'Work it out from the description and type it in Visual Studio.</p>' +
          '<button type="button" class="btn small" id="show-code">Show me the code</button>' +
          '<span class="muted"> Looking costs a star.</span></div>'
        : '<pre class="code target">' + C.highlight(code) + '</pre>') +
      (step.hint ? '<p class="hint" id="hint" hidden>' + rich(step.hint) + '</p>' : '') +
      '<div class="actions">' +
        '<button type="button" class="btn primary" id="next">' + (hidden ? 'I wrote it, next' : 'I typed it, next') + '</button>' +
        (step.hint ? '<button type="button" class="btn" id="show-hint">Hint</button>' : '') +
      '</div>' +
      '<p class="tip muted">Type it in Visual Studio, in the place the panel on the right shows. Spacing does not matter: Visual Studio can tidy it (Edit, Advanced, Format Document).</p>';
    card.innerHTML = '<div class="kind kind-type">' + (step.faded ? 'Write this in Visual Studio' : 'Type this in Visual Studio') + '</div>' + html;
    var showCode = document.getElementById('show-code');
    if (showCode) {
      showCode.addEventListener('click', function () {
        if (!p.shown) p.shown = {};
        p.shown[p.step] = true;
        save();
        renderLesson(lesson.id);
      });
    }
    var hintButton = document.getElementById('show-hint');
    if (hintButton) {
      hintButton.addEventListener('click', function () {
        document.getElementById('hint').hidden = false;
        hintButton.disabled = true;
      });
    }
    bindNext(lesson, step);
  }

  function bindNext(lesson, step) {
    var button = document.getElementById('next');
    button.addEventListener('click', function () { finishStep(lesson, step); });
    button.focus();
  }

  // A step typed on the site: labs in Python, GDScript and JavaScript, and every walkthrough. The student types the code in the box,
  // it is checked as they type, and Enter moves on once it matches.
  function renderTypedStep(lesson, p, step, code, html) {
    var card = document.getElementById('stepcard');
    var walk = lesson.type === 'walk';
    var memory = walk && p.mode === 'memory';
    // A walkthrough's code is covered until the student asks for it. A "recall" step is something
    // they have typed before, and an "apply" step is an idea they have met, used in a new place.
    var own = walk ? step.recall || '' : '';
    var hidden = walk ? !run.peeked : step.faded && !(p.shown && p.shown[p.step]);
    var cover = !walk ? 'Write this one yourself, from the description.'
      : own === 'recall' ? 'You have written this before. Write it from the description.'
      : own === 'apply' ? 'You know the idea. Work out the code from the description.'
      : memory ? 'Hidden. Type it from memory.' : 'Work it out from the description, then type it.';
    // Python and GDScript count indentation, so the box helps with it.
    var indents = lesson.lang === 'py' || lesson.lang === 'gd';
    html +=
      '<div class="targetwrap' + (hidden ? ' hidden' : '') + '" id="targetwrap"><pre class="code target" id="target">' + C.highlight(code) + '</pre>' +
        '<div class="veil"><span>' + cover + '</span>' +
        '<button type="button" class="btn small" id="peek">' + (!walk ? 'Show me the code' : own ? 'Show the code' : 'Peek') + '</button></div></div>' +
      '<label class="visually-hidden" for="input">Type the code for this step</label>' +
      '<div class="editor" id="editor"><pre class="code mirror" id="mirror" aria-hidden="true"></pre>' +
        '<textarea id="input" rows="1" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" ' +
        'placeholder="Type the code here"></textarea></div>' +
      '<p class="feedback" id="feedback" role="status"></p>' +
      (step.hint ? '<p class="hint" id="hint" hidden>' + rich(step.hint) + '</p>' : '') +
      '<div class="actions">' +
        '<button type="button" class="btn primary" id="check">Check <kbd>Enter</kbd></button>' +
        (step.hint ? '<button type="button" class="btn" id="show-hint">Hint</button>' : '') +
        '<button type="button" class="btn ghost" id="fill">Stuck? Fill it in</button>' +
      '</div>' +
      (indents ? '<p class="tip muted">Spaces inside a line do not matter. New lines and indentation do: press <kbd>Tab</kbd> to indent a line.</p>'
        : lesson.lang === 'js' ? '<p class="tip muted">Spacing and line breaks do not matter here. Capital letters and punctuation do.</p>'
        : memory ? '' : '<p class="tip muted">Spacing and line breaks do not matter here. ' + toolOf(lesson) + ' can tidy them (Reformat Code).</p>');
    card.innerHTML = '<div class="kind kind-type">' + (own === 'recall' ? 'Write this yourself' : own === 'apply' ? 'Use what you know' : step.faded ? 'Write this' : 'Type this') +
      (memory && !own ? ' · Memory mode' : '') + '</div>' + html;

    var expected = C.tokenize(code);
    var expectedLines = code.split('\n').length;
    var unit = lesson.lang === 'gd' ? '\t' : lesson.lang === 'js' ? '  ' : '    ';
    var input = document.getElementById('input');
    var mirror = document.getElementById('mirror');
    var feedback = document.getElementById('feedback');
    var wrap = document.getElementById('targetwrap');
    var editor = document.getElementById('editor');

    function setFeedback(kind, text) {
      feedback.className = 'feedback ' + kind;
      feedback.innerHTML = text ? rich(text) : '';
    }

    function refresh() {
      var result = C.check(expected, input.value);
      // The zero-width space keeps a trailing empty line tall enough to hold the cursor.
      mirror.innerHTML = C.highlight(input.value, result.errorAt) + '\u200b';
      editor.classList.toggle('bad', result.status === 'error');
      editor.classList.toggle('good', result.status === 'complete');
      if (input.value === '') setFeedback('', '');
      else if (result.status === 'error') setFeedback('bad', result.message);
      else if (result.status === 'complete') setFeedback('good', 'That matches. Press Enter.');
      else setFeedback('ok', 'Right so far.');
      return result;
    }

    function miss() {
      run.missedThisStep = true;
      editor.classList.remove('shake');
      void editor.offsetWidth;   // restart the animation
      editor.classList.add('shake');
    }

    function submit() {
      var result = refresh();
      if (result.status === 'complete') {
        finishStep(lesson, step, { typed: true, clean: !run.missedThisStep, code: code });
      } else if (result.status === 'error') {
        miss();
      } else if (input.value.trim() === '') {
        setFeedback('ok', 'Type the code for this step first.');
      } else {
        miss();
        setFeedback('bad', C.describeUnfinished(expected, result.matched));
      }
    }

    function replaceRange(start, end, text) {
      input.value = input.value.slice(0, start) + text + input.value.slice(end);
      input.selectionStart = input.selectionEnd = start + text.length;
      refresh();
    }

    input.addEventListener('input', refresh);
    input.addEventListener('paste', function (event) {
      event.preventDefault();
      setFeedback('ok', 'Pasting is switched off in this box. Typing the line is the practice.');
    });
    input.addEventListener('drop', function (event) { event.preventDefault(); });
    input.addEventListener('keydown', function (event) {
      var start = input.selectionStart;
      var end = input.selectionEnd;
      var lineStart = input.value.lastIndexOf('\n', start - 1) + 1;
      var before = input.value.slice(lineStart, start);
      if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (event.shiftKey && !indents) return;   // leaves the box, as Shift+Tab does anywhere else
        event.preventDefault();
        if (!event.shiftKey) replaceRange(start, end, unit);
        else if (before.slice(-unit.length) === unit && before.trim() === '') replaceRange(start - unit.length, end, '');
        return;
      }
      // Backspace in the indentation removes one whole level, the way a code editor does.
      if (event.key === 'Backspace' && indents && start === end && unit.length > 1 && before !== '' && before.trim() === '' && before.slice(-unit.length) === unit) {
        event.preventDefault();
        replaceRange(start - unit.length, end, '');
        return;
      }
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      var result = C.check(expected, input.value);
      var typedLines = input.value.split('\n').length;
      var canContinue = result.status === 'partial' && result.matched > 0 && typedLines < expectedLines;
      if (event.shiftKey || canContinue) {
        // A step of several lines: Enter starts the next line. It keeps the indentation, and goes
        // one level deeper after a line that ends with a colon.
        var line = input.value.slice(lineStart, start);
        var indent = line.match(/^[ \t]*/)[0];
        if (indents && /:\s*(#.*)?$/.test(line)) indent += unit;
        replaceRange(start, end, '\n' + indent);
        return;
      }
      submit();
    });

    document.getElementById('check').addEventListener('click', function () { submit(); input.focus(); });
    document.getElementById('fill').addEventListener('click', function () {
      finishStep(lesson, step, { typed: true, clean: false, filled: true, code: code });
    });
    document.getElementById('peek').addEventListener('click', function () {
      if (walk) {
        run.peeked = true;
        // Peeking is free on an ordinary step. It counts against a recall, apply or memory step.
        if (own || memory) run.missedThisStep = true;
      } else {
        if (!p.shown) p.shown = {};
        p.shown[p.step] = true;
        run.missedThisStep = true;
        save();
      }
      wrap.classList.remove('hidden');
      input.focus();
    });
    var hintButton = document.getElementById('show-hint');
    if (hintButton) {
      hintButton.addEventListener('click', function () {
        document.getElementById('hint').hidden = false;
        hintButton.disabled = true;
        input.focus();
      });
    }

    refresh();
    input.focus();
  }

  // outcome is given only for a step typed on the site: { typed, clean, filled, code }.
  function finishStep(lesson, step, outcome) {
    var p = progress(lesson.id);
    var index = p.step;
    var typed = outcome && outcome.typed;

    var walk = lesson.type === 'walk';
    var mode = walk ? p.mode : 'guided';

    // A little XP for each step, paid once (once per mode in a walkthrough). In a pasted lab the
    // typing is paid for when the file checks out. Code typed on the site is paid for here, line by line.
    var xp = 0;
    var first = index >= p.earned[mode];
    if (first) {
      p.earned[mode] = index + 1;
      xp = step.kind === 'task' ? 30 : step.kind === 'check' ? 5 : 3;
    }
    if (typed) {
      var lines = typedLineCount(outcome.code);
      if (!outcome.clean && p.missed.indexOf(index) === -1) p.missed.push(index);
      if (walk) {
        state.combo = outcome.clean ? state.combo + 1 : 0;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        if (state.combo >= 10) awardBadge('combo-10');
        if (state.combo >= 25) awardBadge('combo-25');
        if (outcome.filled) xp = 0;
      }
      if (!outcome.filled && first) {
        xp = 10 * Math.min(lines, 4);
        if (outcome.clean) xp = Math.round(xp * 1.5);
        if (mode === 'memory') xp = Math.round(xp * 1.5);
      }
      // Typing a walkthrough again is practice too, so its lines count each time.
      if (!outcome.filled && (first || walk)) {
        state.lines += lines;
        awardBadge('first-line');
        if (state.lines >= 100) awardBadge('lines-100');
        if (state.lines >= 500) awardBadge('lines-500');
        if (state.lines >= 1000) awardBadge('lines-1000');
      }
      if (xp > 0) toast('+' + xp + ' XP' + (walk && outcome.clean && state.combo >= 3 ? ' · combo ' + state.combo : ''));
    }
    run.missedThisStep = false;
    run.peeked = false;
    addXp(xp);
    run.runXp += xp;

    p.step = index + 1;
    p.t = Date.now();
    run.lastRange = step.to > step.from ? [step.from, step.to] : run.lastRange;

    if (p.step >= lesson.steps.length && !needsFileCheck(lesson, p)) completeLesson(lesson, p);
    save();
    renderPlayer();
    renderLesson(lesson.id);
  }

  // The student pastes the file from Visual Studio and the site compares it with the finished code.
  function renderFileCheck(lesson, p) {
    var card = document.getElementById('stepcard');
    var last = lastCodeStep(lesson);
    var expected = COURSE.files[lesson.fileId].lines.slice(0, lesson.steps[last].to).join('\n');
    var fileName = lesson.path.split('/').pop();

    card.innerHTML = '<div class="kind kind-check">Check your file</div>' +
      '<p class="explain">You have typed every step. Now paste your file here, and the site checks it against the finished code.</p>' +
      '<ol class="setup">' +
      '<li>In Visual Studio, click anywhere in <code>' + esc(fileName) + '</code>.</li>' +
      '<li>Press <kbd>Ctrl</kbd>+<kbd>A</kbd> to select the whole file, then <kbd>Ctrl</kbd>+<kbd>C</kbd> to copy it.</li>' +
      '<li>Click in the box below, press <kbd>Ctrl</kbd>+<kbd>V</kbd> to paste, and press <strong>Check my file</strong>.</li>' +
      '</ol>' +
      '<label class="visually-hidden" for="paste">Paste your whole file here</label>' +
      '<textarea id="paste" class="pastebox" rows="10" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" ' +
        'placeholder="Paste your whole file here"></textarea>' +
      '<div class="feedback" id="feedback" role="status"></div>' +
      '<div class="actions">' +
        '<button type="button" class="btn primary" id="check-file">Check my file</button>' +
        '<button type="button" class="btn ghost" id="back-step">Back to the last step</button>' +
        (hiddenSteps(lesson, p) ? '<button type="button" class="btn ghost" id="show-all">Show the steps I wrote myself</button>' : '') +
      '</div>' +
      '<p class="tip muted">Spacing, blank lines and comments do not count. Everything else has to match. Matching on the first check earns three stars.</p>';

    var box = document.getElementById('paste');
    var feedback = document.getElementById('feedback');

    function show(kind, html) {
      feedback.className = 'feedback ' + kind;
      feedback.innerHTML = html;
    }
    function lineBox(text) { return '<pre class="code">' + C.highlight(text) + '</pre>'; }
    var again = '<p>Fix it in Visual Studio, then copy the file and paste it here again.</p>';

    document.getElementById('check-file').addEventListener('click', function () {
      var result = C.checkFile(expected, box.value);
      if (result.status === 'empty') {
        show('ok', 'Paste your file into the box first.');
        box.focus();
        return;
      }
      if (result.status === 'match') {
        fileMatched(lesson, p);
        return;
      }
      p.fails = (p.fails || 0) + 1;
      p.t = Date.now();
      save();
      if (result.status === 'short') {
        show('bad', '<p><strong>Your file stops early.</strong> It is right as far as it goes. After line ' + result.line +
          ', the next piece of code should be on a line like this:</p>' + lineBox(result.expectedLine) + again);
      } else {
        show('bad', '<p><strong>Line ' + result.line + ' of your file.</strong> ' + rich(result.message) + '</p>' +
          lineBox(result.lineText) + '<p>Compare that line with the panel on the right.</p>' + again);
      }
    });

    var showAll = document.getElementById('show-all');
    if (showAll) {
      showAll.addEventListener('click', function () {
        if (!confirm('Show the code for the steps you wrote yourself? Each one you look at counts against your stars.')) return;
        if (!p.shown) p.shown = {};
        lesson.steps.forEach(function (step, index) { if (step.faded) p.shown[index] = true; });
        save();
        renderLesson(lesson.id);
      });
    }

    document.getElementById('back-step').addEventListener('click', function () {
      p.step = last;
      save();
      renderLesson(lesson.id);
    });

    box.focus();
  }

  function fileMatched(lesson, p) {
    var xp = 0;
    p.checked = true;
    p.t = Date.now();
    // The typing is paid for once per lab, however many times it is done again.
    if (!p.filePaid) {
      var lines = 0;
      lesson.steps.forEach(function (step) {
        if (step.kind === 'type') lines += typedLineCount(stepCode(lesson, step));
      });
      xp = 10 * lines;
      if (!p.fails) xp = Math.round(xp * 1.5);
      state.lines += lines;
      p.filePaid = true;
      addXp(xp);
      run.runXp += xp;
      awardBadge('first-line');
      if (state.lines >= 100) awardBadge('lines-100');
      if (state.lines >= 500) awardBadge('lines-500');
      if (state.lines >= 1000) awardBadge('lines-1000');
    }
    if (p.step >= lesson.steps.length) completeLesson(lesson, p);
    save();
    renderPlayer();
    toast('Your file matches.' + (xp ? ' +' + xp + ' XP' : ''));
    renderLesson(lesson.id);
  }

  // How many recall steps still have their code hidden.
  function hiddenSteps(lesson, p) {
    return lesson.steps.filter(function (step, index) { return step.faded && !(p.shown && p.shown[index]); }).length;
  }

  // The share of a walkthrough's typed steps that were right the first time.
  var CLEAN_TARGET = 0.9;
  function cleanShare(lesson, p) {
    var typed = lesson.steps.filter(function (s) { return s.kind === 'type'; }).length;
    return typed === 0 ? 1 : 1 - p.missed.length / typed;
  }

  // Three stars for a file that matched on the first check with no code looked up.
  // Two for up to two misses and two looks. One after that.
  function labStars(p, lesson) {
    // A walkthrough: one star for finishing, two for nine typed steps in ten clean, three for that in Memory mode.
    if (lesson && lesson.type === 'walk') return cleanShare(lesson, p) < CLEAN_TARGET ? 1 : p.mode === 'memory' ? 3 : 2;
    if (lesson && lesson.typed) {
      // Typed on the site: three stars when at least nine steps in ten were right the first time.
      var typedSteps = lesson.steps.filter(function (step) { return step.kind === 'type'; }).length;
      var clean = typedSteps ? 1 - (p.missed || []).length / typedSteps : 1;
      return clean >= 0.9 ? 3 : clean >= 0.7 ? 2 : 1;
    }
    var fails = p.fails || 0;
    var looks = p.shown ? Object.keys(p.shown).length : 0;
    return fails === 0 && looks === 0 ? 3 : fails <= 2 && looks <= 2 ? 2 : 1;
  }

  // The checks a student's own work has to pass: pieces of code it must contain, and output it must show.
  // needs is [{ label, code }] checked against codeText. outputs is [{ label, text, value }].
  function workChecks(needs, codeText, outputs) {
    var out = [];
    (needs || []).forEach(function (need) {
      out.push({ label: need.label, ok: C.containsCode(codeText, need.code) });
    });
    (outputs || []).forEach(function (o) {
      out.push({ label: o.label, ok: String(o.value).trim() !== '' && C.outputHas(o.value, o.text) });
    });
    return out;
  }

  function checksHtml(checks) {
    return '<ul class="checks">' + checks.map(function (check) {
      return '<li class="' + (check.ok ? 'pass' : 'miss') + '"><span aria-hidden="true">' + (check.ok ? '✓' : '✗') + '</span> ' +
        rich(check.label) + '<span class="visually-hidden">' + (check.ok ? ' (done)' : ' (not yet)') + '</span></li>';
    }).join('') + '</ul>';
  }

  // A "Your turn" task at the end of a lab. No code is given. The student changes their program,
  // then pastes the file and the output so the site can check the pieces are there.
  function renderTask(lesson, p, step, introHtmlText) {
    var card = document.getElementById('stepcard');
    var fileName = lesson.path.split('/').pop();
    // introHtmlText already holds the task's wording and picture.
    var html = introHtmlText +
      '<p>No code is given for this one. Plan the change, write it in ' + toolOf(lesson) + ', and run it.</p>';
    if (step.needs.length) {
      html += '<h3>Your program needs</h3><ul>' + step.needs.map(function (need) { return '<li>' + rich(need.label) + '</li>'; }).join('') + '</ul>';
    }
    html += '<h3>Show your work</h3>' +
      '<label for="task-file">Copy all of <code>' + esc(fileName) + '</code> from ' + toolOf(lesson) + ' and paste it here.</label>' +
      '<textarea id="task-file" class="pastebox" rows="8" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off"></textarea>';
    step.expects.forEach(function (expect, index) {
      html += '<label for="task-out-' + index + '">' + rich(expect.label) + (lesson.lang === 'js' ? ' Copy what the browser\'s Console shows and paste it here.' : ' Copy what the console window shows and paste it here.') + '</label>' +
        '<textarea id="task-out-' + index + '" class="pastebox short" rows="4" spellcheck="false" autocomplete="off"></textarea>';
    });
    html += '<div class="feedback" id="feedback" role="status"></div>' +
      '<div class="actions"><button type="button" class="btn primary" id="check-task">Check my work</button></div>' +
      (lesson.typed ? '' : '<p class="tip muted">To copy from the console window, drag across the text with the mouse and press Enter.</p>');
    card.innerHTML = '<div class="kind kind-task">Your turn</div>' + html;

    document.getElementById('check-task').addEventListener('click', function () {
      var code = document.getElementById('task-file').value;
      var feedback = document.getElementById('feedback');
      if (C.tokenize(code).length === 0) {
        feedback.className = 'feedback ok';
        feedback.innerHTML = 'Paste your file into the first box.';
        return;
      }
      var outputs = step.expects.map(function (expect, index) {
        return { label: expect.label + ' The output shows `' + expect.text + '`.', text: expect.text, value: document.getElementById('task-out-' + index).value };
      });
      var checks = workChecks(step.needs, code, outputs);
      if (checks.every(function (check) { return check.ok; })) {
        toast('Your turn complete.');
        finishStep(lesson, step);
        return;
      }
      feedback.className = 'feedback bad';
      feedback.innerHTML = '<p>Not there yet. The items marked ✗ are missing or do not match.</p>' + checksHtml(checks);
    });
  }

  function completeLesson(lesson, p) {
    var stars = labStars(p, lesson);
    run.finishedStars = stars;
    p.done = true;
    p.stars = Math.max(p.stars, stars);
    if (p.stars === 3) awardBadge('memory');
    COURSE.quests.forEach(function (quest) {
      if (quest.soon || quest.lessons.indexOf(lesson.id) === -1) return;
      if (quest.lessons.length && !quest.waiting && quest.lessons.every(function (id) { return peekProgress(id).done; })) awardBadge('quest:' + quest.id);
    });
  }

  function renderFinished(lesson, p) {
    var card = document.getElementById('stepcard');
    var stars = run.finishedStars || p.stars;
    var nextId = ORDER[ORDER.indexOf(lesson.id) + 1];
    var advice = p.stars === 3 ? '' : lesson.typed
      ? 'The points are yours either way. For three stars, do the lab again and get nine steps in ten right the first time.'
      : 'The points are yours either way. For three stars, do the lab again and get your file to match on the first check.';
    var typedSteps = lesson.steps.filter(function (step) { return step.kind === 'type'; }).length;

    card.innerHTML =
      '<div class="kind kind-done">Lab complete' + (lesson.points ? ' · ' + lesson.points + ' / ' + lesson.points + ' points' : '') + '</div>' +
      '<div class="finish">' + starsHtml(stars) +
      '<h2>' + esc(lesson.title) + '</h2>' +
      '<dl class="stats">' +
        (lesson.typed
          ? '<div><dt>Right the first time</dt><dd>' + (typedSteps - (p.missed || []).length) + ' / ' + typedSteps + '</dd></div>'
          : '<div><dt>File checks</dt><dd>' + ((p.fails || 0) + 1) + '</dd></div>') +
        '<div><dt>XP this run</dt><dd>' + (run.runXp || 0) + '</dd></div>' +
        '<div><dt>Best</dt><dd>' + starsHtml(p.stars) + '</dd></div>' +
      '</dl>' +
      (lesson.typed
        ? '<p>Every step is typed and checked. The program in ' + toolOf(lesson) + ' is yours to keep and change.</p>'
        : '<p>Your file matched the finished code. The program in Visual Studio is yours to keep and change.</p>') +
      (advice ? '<p class="muted">' + advice + '</p>' : '') +
      '<div class="actions">' +
        (nextId ? '<a class="btn primary" id="next-lesson" href="#/lesson/' + nextId + '">Next: ' + esc(COURSE.lessons[nextId].title) + '</a>' : '<a class="btn primary" href="#/">Back to the map</a>') +
        '<button type="button" class="btn ghost" id="replay">Do this lab again</button>' +
      '</div></div>';
    document.getElementById('replay').addEventListener('click', function () {
      if (confirm('Start this lab again from step 1? Your points and best stars are kept.')) restart(lesson);
    });
    var next = document.getElementById('next-lesson');
    if (next) next.focus();
  }

  function renderWalkFinished(lesson, p) {
    var card = document.getElementById('stepcard');
    var stars = run.finishedStars || p.stars;
    var clean = cleanShare(lesson, p);
    var nextId = ORDER[ORDER.indexOf(lesson.id) + 1];
    var advice = '';
    if (p.stars < 2) advice = 'For two stars, replay it with at least ' + Math.round(CLEAN_TARGET * 100) + '% of the typed steps clean: no wrong Enter, no fill-in.';
    else if (p.stars < 3) advice = 'For three stars, do the same in Memory mode.';

    card.innerHTML =
      '<div class="kind kind-done">Lesson complete</div>' +
      '<div class="finish">' + starsHtml(stars) +
      '<h2>' + esc(lesson.title) + '</h2>' +
      '<dl class="stats">' +
        '<div><dt>Clean steps</dt><dd>' + Math.round(clean * 100) + '%</dd></div>' +
        '<div><dt>XP this run</dt><dd>' + (run.runXp || 0) + '</dd></div>' +
        '<div><dt>Best</dt><dd>' + starsHtml(p.stars) + '</dd></div>' +
      '</dl>' +
      '<p>Check that your file in ' + toolOf(lesson) + ' matches the panel on the right before moving on.</p>' +
      (advice ? '<p class="muted">' + advice + '</p>' : '') +
      '<div class="actions">' +
        (nextId ? '<a class="btn primary" id="next-lesson" href="#/lesson/' + nextId + '">Next lesson</a>' : '<a class="btn primary" href="#/">Back to the map</a>') +
        '<button type="button" class="btn" id="replay-memory">Replay in Memory mode</button>' +
        '<button type="button" class="btn ghost" id="replay-guided">Replay guided</button>' +
      '</div></div>';
    document.getElementById('replay-memory').addEventListener('click', function () { restart(lesson, 'memory'); });
    document.getElementById('replay-guided').addEventListener('click', function () { restart(lesson, 'guided'); });
    var next = document.getElementById('next-lesson');
    if (next) next.focus();
  }

  // ---------- Concept steps: an idea taught with text, pictures, samples and questions ----------

  var ASK_TRIES = 2;   // wrong tries on a question before its answer is shown

  function squashAnswer(text) {
    return String(text).replace(/\s+/g, '');
  }

  function typedRight(block, value) {
    var typed = squashAnswer(value);
    return block.accept.some(function (answer) {
      var want = squashAnswer(answer.text);
      return answer.ci ? want.toLowerCase() === typed.toLowerCase() : want === typed;
    });
  }

  function askHtml(block, n) {
    var label = 'ask-' + n + '-q';
    var html = '<section class="ask" data-ask="' + n + '"><div class="ask-kind">' +
      (block.options ? 'Question' : block.accept ? 'Type the answer' : block.order ? 'Put in order' : 'Match them up') + '</div>' +
      '<p class="ask-q" id="' + label + '">' + rich(block.q) + '</p>';
    if (block.options) {
      html += '<div class="ask-options" role="group" aria-labelledby="' + label + '">' + block.options.map(function (option, at) {
        return '<button type="button" class="ask-option" data-option="' + at + '"><span class="ask-mark" aria-hidden="true"></span>' +
          '<span>' + rich(option) + '</span></button>';
      }).join('') + '</div>';
    } else if (block.accept) {
      html += '<div class="ask-typed"><input type="text" class="ask-input" aria-labelledby="' + label + '" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off">' +
        '<button type="button" class="btn" data-ask-check>Check</button></div>';
    } else {
      html += '<div class="ask-body" role="group" aria-labelledby="' + label + '"></div>' +
        '<div class="actions"><button type="button" class="btn" data-ask-check>Check</button></div>';
    }
    return html + '<p class="feedback" role="status"></p></section>';
  }

  // Makes one question work. settled() is called once, when it is answered right or its answer
  // has been shown after too many wrong tries.
  function bindAsk(section, block, settled) {
    var feedback = section.querySelector('.feedback');
    var tries = 0;
    var done = false;

    function say(kind, lead, more) {
      feedback.className = 'feedback ' + kind;
      feedback.innerHTML = '<strong>' + lead + '</strong>' + (more ? ' <span class="ask-why">' + more + '</span>' : '');
    }

    function finish(right, shownAnswer) {
      done = true;
      section.classList.add(right ? 'right' : 'revealed');
      Array.prototype.forEach.call(section.querySelectorAll('button, input, select'), function (control) { control.disabled = true; });
      var why = block.explain ? rich(block.explain) : '';
      if (right) say('good', tries ? 'That is it.' : 'Correct.', why);
      else say('shown', shownAnswer, why);
      settled();
    }

    // A wrong try. After the last one, reveal() shows the answer and returns the words for it.
    function wrong(message, reveal) {
      tries++;
      if (tries >= ASK_TRIES) finish(false, reveal());
      else say('bad', message);
    }

    if (block.options) {
      var buttons = section.querySelectorAll('.ask-option');
      Array.prototype.forEach.call(buttons, function (button) {
        button.addEventListener('click', function () {
          if (done || button.getAttribute('aria-disabled') === 'true') return;
          var at = Number(button.getAttribute('data-option'));
          if (at === block.answer) {
            button.classList.add('right');
            finish(true);
            return;
          }
          button.classList.add('wrong');
          button.setAttribute('aria-disabled', 'true');
          wrong('Not that one. Try again.', function () {
            buttons[block.answer].classList.add('right');
            return 'Not that one. The answer is marked.';
          });
        });
      });
      return;
    }

    if (block.accept) {
      var input = section.querySelector('.ask-input');
      var checkTyped = function () {
        if (done) return;
        if (input.value.trim() === '') { say('ok', 'Type an answer first.'); return; }
        if (typedRight(block, input.value)) { input.classList.add('right'); finish(true); return; }
        input.classList.add('wrong');
        wrong('Not quite. Check the spelling and punctuation, then try again.', function () {
          return 'The answer is <code>' + esc(block.accept[0].text) + '</code>.';
        });
      };
      input.addEventListener('input', function () { input.classList.remove('wrong'); });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); checkTyped(); }
      });
      section.querySelector('[data-ask-check]').addEventListener('click', checkTyped);
      return;
    }

    // Put in order, or match. Both work with the keyboard and on a touch screen: buttons and
    // menus, no dragging.
    var body = section.querySelector('.ask-body');
    var ordering = !!block.order;
    var items = ordering ? shuffled(block.order) : null;
    var choices = ordering ? null : shuffled(block.pairs.map(function (pair) { return pair[1]; }));
    var picked = ordering ? null : block.pairs.map(function () { return ''; });
    var marks = null;   // after a check: which rows are right
    var n = section.getAttribute('data-ask');

    function draw() {
      if (ordering) {
        body.innerHTML = '<ol class="arrange">' + items.map(function (item, at) {
          return '<li class="' + (marks ? (marks[at] ? 'right' : 'wrong') : '') + '"><span class="arrange-text">' + rich(item) + '</span>' +
            '<span class="arrange-move">' +
            '<button type="button" class="btn small" data-up="' + at + '"' + (at === 0 || done ? ' disabled' : '') + ' aria-label="Move up: ' + escAttr(item) + '">▲</button>' +
            '<button type="button" class="btn small" data-down="' + at + '"' + (at === items.length - 1 || done ? ' disabled' : '') + ' aria-label="Move down: ' + escAttr(item) + '">▼</button>' +
            '</span></li>';
        }).join('') + '</ol>';
      } else {
        body.innerHTML = '<ul class="arrange match">' + block.pairs.map(function (pair, at) {
          var id = 'match-' + n + '-' + at;
          return '<li class="' + (marks ? (marks[at] ? 'right' : 'wrong') : '') + '"><label for="' + id + '" class="arrange-text">' + rich(pair[0]) + '</label>' +
            '<select id="' + id + '" data-match="' + at + '"' + (done ? ' disabled' : '') + '><option value="">Choose…</option>' +
            choices.map(function (choice) {
              return '<option' + (picked[at] === choice ? ' selected' : '') + '>' + esc(choice) + '</option>';
            }).join('') + '</select></li>';
        }).join('') + '</ul>';
      }
      Array.prototype.forEach.call(body.querySelectorAll('[data-up], [data-down]'), function (button) {
        button.addEventListener('click', function () {
          var up = button.hasAttribute('data-up');
          var at = Number(button.getAttribute(up ? 'data-up' : 'data-down'));
          var to = up ? at - 1 : at + 1;
          var keep = items[at]; items[at] = items[to]; items[to] = keep;
          marks = null;
          draw();
          var again = body.querySelector('[data-' + (up ? 'up' : 'down') + '="' + to + '"]');
          if (again && !again.disabled) again.focus();
          else body.querySelector('[data-' + (up ? 'down' : 'up') + '="' + to + '"]').focus();
        });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-match]'), function (select) {
        select.addEventListener('change', function () { picked[Number(select.getAttribute('data-match'))] = select.value; });
      });
    }

    section.querySelector('[data-ask-check]').addEventListener('click', function () {
      if (done) return;
      if (!ordering && picked.some(function (choice) { return choice === ''; })) {
        say('ok', 'Choose a match for every row first.');
        return;
      }
      marks = ordering
        ? items.map(function (item, at) { return item === block.order[at]; })
        : block.pairs.map(function (pair, at) { return picked[at] === pair[1]; });
      var right = marks.filter(Boolean).length;
      if (right === marks.length) { done = true; draw(); finish(true); return; }
      draw();
      wrong(right + ' of ' + marks.length + ' ' + (ordering ? 'are in the right place' : 'are matched correctly') + '. Fix the ones marked and check again.', function () {
        if (ordering) items = block.order.slice();
        else picked = block.pairs.map(function (pair) { return pair[1]; });
        marks = null;
        done = true;
        draw();
        return ordering ? 'Not quite. This is the right order.' : 'Not quite. These are the right matches.';
      });
    });
    draw();
  }

  function renderConcept(lesson, step, introPart) {
    var card = document.getElementById('stepcard');
    var asks = step.blocks.filter(function (block) { return block.t === 'ask'; });
    card.innerHTML = '<div class="kind kind-concept">New idea</div>' + introPart +
      '<article class="concept"><h2>' + rich(step.title) + '</h2>' + blocksHtml(step.blocks) + '</article>' +
      '<div class="actions"><button type="button" class="btn primary" id="next"' + (asks.length ? ' disabled' : '') + '>Continue</button></div>' +
      (asks.length ? '<p class="tip muted" id="concept-wait">' + (asks.length === 1 ? 'Answer the question to continue.' : 'Answer all ' + asks.length + ' questions to continue.') + '</p>' : '');

    var next = document.getElementById('next');
    var left = asks.length;
    next.addEventListener('click', function () { finishStep(lesson, step); });
    Array.prototype.forEach.call(card.querySelectorAll('.ask'), function (section, at) {
      bindAsk(section, asks[at], function () {
        left--;
        if (left > 0) return;
        next.disabled = false;
        document.getElementById('concept-wait').hidden = true;
        // The controls of the question just answered are switched off, so move the keyboard on.
        next.focus({ preventScroll: true });
      });
    });
    // A new concept starts at its top, even when the last step was left by a button far down the page.
    if (card.getBoundingClientRect().top < 0) window.scrollTo(0, 0);
    if (!asks.length) next.focus({ preventScroll: true });
  }

  // ---------- Shared by readings and knowledge checks ----------

  function awardModuleBadge(lesson) {
    COURSE.quests.forEach(function (quest) {
      if (quest.soon || quest.lessons.indexOf(lesson.id) === -1) return;
      if (quest.lessons.length && !quest.waiting && quest.lessons.every(function (id) { return peekProgress(id).done; })) awardBadge('quest:' + quest.id);
    });
  }

  function normalizeAnswer(text) {
    return String(text).replace(/\s+/g, ' ').trim();
  }

  // value is the chosen option number, or the typed text.
  function isRight(step, value) {
    if (value === undefined || value === null || value === '') return false;
    if (step.options) return Number(value) === step.answer;
    var typed = normalizeAnswer(value);
    return step.accept.some(function (answer) {
      var want = normalizeAnswer(answer.text);
      return answer.ci ? want.toLowerCase() === typed.toLowerCase() : want === typed;
    });
  }

  function nextLink(lesson) {
    var nextId = ORDER[ORDER.indexOf(lesson.id) + 1];
    return nextId
      ? '<a class="btn primary" id="next-lesson" href="#/lesson/' + nextId + '">Next: ' + esc(COURSE.lessons[nextId].title) + '</a>'
      : '<a class="btn primary" id="next-lesson" href="#/">Back to the map</a>';
  }

  // ---------- Readings ----------

  function pageNumber(lesson, index) {
    var n = 0;
    for (var i = 0; i <= index && i < lesson.steps.length; i++) if (lesson.steps[i].kind === 'read') n++;
    return n;
  }

  function renderReading(lesson) {
    var p = progress(lesson.id);
    var total = lesson.steps.length;
    var finished = p.step >= total;
    // run.view is set while looking back at a page that is already done.
    var viewing = run.view !== null && run.view < p.step ? run.view : null;
    var index = viewing !== null ? viewing : p.step;
    var pages = pageNumber(lesson, total - 1);
    var sub = finished && viewing === null ? 'Finished'
      : 'Page ' + Math.max(1, pageNumber(lesson, index)) + ' of ' + pages + (viewing !== null ? ' · looking back' : '');
    var pct = Math.round(100 * Math.min(p.step, total) / total);

    app.className = 'lesson reading';
    app.innerHTML = lessonHead(lesson, sub) +
      '<div class="progressbar"><span style="width:' + pct + '%"></span></div>' +
      '<div class="lesson-body single"><section class="stepcard" id="stepcard"></section></div>';

    if (finished && viewing === null) { renderReadingDone(lesson, p); return; }
    var step = lesson.steps[index];
    if (step.kind === 'read') renderPage(lesson, p, step, index, viewing !== null);
    else renderPractice(lesson, p, step, index);
    window.scrollTo(0, 0);
  }

  function advanceReading(lesson, p, index, xp) {
    if (index >= p.earned.guided) p.earned.guided = index + 1;
    else xp = 0;
    addXp(xp);
    p.step = index + 1;
    p.t = Date.now();
    run.missedThisStep = false;
    if (p.step >= lesson.steps.length && !p.done) {
      p.done = true;
      awardModuleBadge(lesson);
    }
    save();
    renderPlayer();
    renderReading(lesson);
  }

  function renderPage(lesson, p, step, index, lookingBack) {
    var card = document.getElementById('stepcard');
    var previous = -1;
    for (var i = index - 1; i >= 0; i--) if (lesson.steps[i].kind === 'read') { previous = i; break; }
    card.innerHTML =
      (index === 0 ? orderNote(lesson) + (lesson.intro ? '<div class="intro"><p>' + rich(lesson.intro) + '</p></div>' : '') : '') +
      '<article class="page">' + (step.title ? '<h2>' + rich(step.title) + '</h2>' : '') + blocksHtml(step.blocks) + '</article>' +
      '<div class="actions">' +
        '<button type="button" class="btn primary" id="next">Continue</button>' +
        (previous >= 0 ? '<button type="button" class="btn ghost" id="back">Back a page</button>' : '') +
      '</div>';

    document.getElementById('next').addEventListener('click', function () {
      if (!lookingBack) { advanceReading(lesson, p, index, 3); return; }
      var later = null;
      for (var i = index + 1; i < p.step; i++) if (lesson.steps[i].kind === 'read') { later = i; break; }
      run.view = later;
      renderReading(lesson);
    });
    var back = document.getElementById('back');
    if (back) back.addEventListener('click', function () { run.view = previous; renderReading(lesson); });
  }

  // A shuffled copy that is never in the original order (unless there is only one way to arrange it).
  function shuffled(list) {
    var out = list.slice();
    for (var attempt = 0; attempt < 20; attempt++) {
      for (var i = out.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var keep = out[i]; out[i] = out[j]; out[j] = keep;
      }
      if (out.some(function (item, at) { return item !== list[at]; })) break;
    }
    return out;
  }

  // Practice by doing: put shuffled lines in order, or match each item to its partner.
  // Both work with the keyboard and on a touch screen: buttons and menus, no dragging.
  function renderArrange(lesson, p, step, index) {
    var card = document.getElementById('stepcard');
    var ordering = !!step.order;
    var items = ordering ? shuffled(step.order) : null;
    var choices = ordering ? null : shuffled(step.pairs.map(function (pair) { return pair[1]; }));
    var picked = ordering ? null : step.pairs.map(function () { return ''; });
    var marks = null;   // after a check: which rows are right

    function draw() {
      var html = '<div class="kind kind-type">' + (ordering ? 'Put in order' : 'Match them up') + '</div>' +
        '<div class="prompt">' + blocksHtml(step.q) + '</div>';
      if (ordering) {
        html += '<ol class="arrange">' + items.map(function (item, at) {
          return '<li class="' + (marks ? (marks[at] ? 'right' : 'wrong') : '') + '"><span class="arrange-text">' + rich(item) + '</span>' +
            '<span class="arrange-move">' +
            '<button type="button" class="btn small" data-up="' + at + '"' + (at === 0 ? ' disabled' : '') + ' aria-label="Move up: ' + escAttr(item) + '">▲</button>' +
            '<button type="button" class="btn small" data-down="' + at + '"' + (at === items.length - 1 ? ' disabled' : '') + ' aria-label="Move down: ' + escAttr(item) + '">▼</button>' +
            '</span></li>';
        }).join('') + '</ol>';
      } else {
        html += '<ul class="arrange match">' + step.pairs.map(function (pair, at) {
          return '<li class="' + (marks ? (marks[at] ? 'right' : 'wrong') : '') + '"><label for="match-' + at + '" class="arrange-text">' + rich(pair[0]) + '</label>' +
            '<select id="match-' + at + '" data-match="' + at + '"><option value="">Choose…</option>' +
            choices.map(function (choice) {
              return '<option' + (picked[at] === choice ? ' selected' : '') + '>' + esc(choice) + '</option>';
            }).join('') + '</select></li>';
        }).join('') + '</ul>';
      }
      html += '<div class="actions"><button type="button" class="btn primary" id="check-arrange">Check</button></div>' +
        '<p class="feedback" id="feedback" role="status"></p><div class="actions" id="after"></div>';
      card.innerHTML = html;

      card.querySelectorAll('[data-up], [data-down]').forEach(function (button) {
        button.addEventListener('click', function () {
          var up = button.hasAttribute('data-up');
          var at = Number(button.getAttribute(up ? 'data-up' : 'data-down'));
          var to = up ? at - 1 : at + 1;
          var keep = items[at]; items[at] = items[to]; items[to] = keep;
          marks = null;
          draw();
          var again = card.querySelector('[data-' + (up ? 'up' : 'down') + '="' + to + '"]');
          if (again && !again.disabled) again.focus();
          else card.querySelector('[data-' + (up ? 'down' : 'up') + '="' + to + '"]').focus();
        });
      });
      card.querySelectorAll('[data-match]').forEach(function (select) {
        select.addEventListener('change', function () { picked[Number(select.getAttribute('data-match'))] = select.value; });
      });
      document.getElementById('check-arrange').addEventListener('click', check);
    }

    function check() {
      var feedback;
      if (!ordering && picked.some(function (choice) { return choice === ''; })) {
        feedback = document.getElementById('feedback');
        feedback.className = 'feedback bad';
        feedback.textContent = 'Choose a match for every row first.';
        return;
      }
      marks = ordering
        ? items.map(function (item, at) { return item === step.order[at]; })
        : step.pairs.map(function (pair, at) { return picked[at] === pair[1]; });
      var right = marks.filter(Boolean).length;
      draw();
      feedback = document.getElementById('feedback');
      if (right < marks.length) {
        run.missedThisStep = true;
        feedback.className = 'feedback bad';
        feedback.textContent = right + ' of ' + marks.length + ' ' + (ordering ? 'are in the right place' : 'are matched correctly') + '. Fix the ones marked and check again.';
        return;
      }
      var clean = !run.missedThisStep;
      if (!clean && p.missed.indexOf(index) === -1) p.missed.push(index);
      card.querySelectorAll('.arrange button, .arrange select, #check-arrange').forEach(function (control) { control.disabled = true; });
      feedback.className = 'feedback good';
      feedback.innerHTML = (clean ? 'Correct. ' : 'That is it. ') + rich(step.explain || '');
      document.getElementById('after').innerHTML = '<button type="button" class="btn primary" id="next">Continue</button>';
      var next = document.getElementById('next');
      next.addEventListener('click', function () { advanceReading(lesson, p, index, clean ? 10 : 4); });
      next.focus();
    }

    draw();
  }

  function renderPractice(lesson, p, step, index) {
    var card = document.getElementById('stepcard');
    if (step.order || step.pairs) { renderArrange(lesson, p, step, index); return; }
    var html = '<div class="kind kind-type">Practice question</div><div class="prompt">' + blocksHtml(step.q) + '</div>';
    if (step.options) {
      html += '<div class="options" role="group" aria-label="Answers">' + step.options.map(function (option, i) {
        return '<button type="button" class="option" data-option="' + i + '">' + rich(option) + '</button>';
      }).join('') + '</div>';
    } else {
      html += '<form id="typed-form" class="row"><label class="visually-hidden" for="typed">Your answer</label>' +
        '<input id="typed" class="answer" autocomplete="off" spellcheck="false" autocapitalize="off">' +
        '<button class="btn primary">Check</button></form>';
    }
    html += '<p class="feedback" id="feedback" role="status"></p><div class="actions" id="after"></div>';
    card.innerHTML = html;
    var feedback = document.getElementById('feedback');

    function solved() {
      var clean = !run.missedThisStep;
      if (!clean && p.missed.indexOf(index) === -1) p.missed.push(index);
      feedback.className = 'feedback good';
      feedback.innerHTML = (clean ? 'Correct. ' : 'That is it. ') + rich(step.explain || '');
      document.getElementById('after').innerHTML = '<button type="button" class="btn primary" id="next">Continue</button>';
      var next = document.getElementById('next');
      next.addEventListener('click', function () { advanceReading(lesson, p, index, clean ? 10 : 4); });
      next.focus();
    }

    function wrong(message) {
      run.missedThisStep = true;
      feedback.className = 'feedback bad';
      feedback.textContent = message;
    }

    card.querySelectorAll('.option').forEach(function (button) {
      button.addEventListener('click', function () {
        if (isRight(step, button.dataset.option)) {
          card.querySelectorAll('.option').forEach(function (other) { other.disabled = true; });
          button.classList.add('right');
          solved();
        } else {
          button.disabled = true;
          button.classList.add('wrong');
          wrong('Not that one. Look again and try another.');
        }
      });
    });
    var form = document.getElementById('typed-form');
    if (form) {
      var input = document.getElementById('typed');
      var tries = 0;
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        if (input.value.trim() === '') return;
        if (isRight(step, input.value)) {
          input.disabled = true;
          form.querySelector('button').disabled = true;
          solved();
        } else {
          tries++;
          wrong(tries >= 3 ? 'Not quite. The answer is: ' + step.accept[0].text : 'Not quite. Check capitals, spaces and punctuation, then try again.');
        }
      });
      input.focus();
    }
  }

  function renderReadingDone(lesson, p) {
    var asks = lesson.steps.filter(function (s) { return s.kind === 'ask'; }).length;
    var card = document.getElementById('stepcard');
    card.innerHTML =
      '<div class="kind kind-done">Reading complete</div>' +
      '<div class="finish"><h2>' + esc(lesson.title) + '</h2>' +
      (asks ? '<dl class="stats"><div><dt>Practice questions right first time</dt><dd>' + (asks - p.missed.length) + ' / ' + asks + '</dd></div></dl>' : '') +
      '<p>You can come back and reread this at any time. It never changes your grade.</p>' +
      '<div class="actions">' + nextLink(lesson) +
        '<button type="button" class="btn" id="reread">Read it again</button></div></div>';
    document.getElementById('reread').addEventListener('click', function () { run.view = 0; renderReading(lesson); });
    document.getElementById('next-lesson').focus();
  }

  // ---------- Knowledge checks ----------

  // With accounts on, a knowledge check is handed in and scored by the grading job, so the
  // answers never reach the browser. Without accounts (the teacher's own preview) it is scored here.
  function remoteScoring() {
    return !!(account && Cloud.configured);
  }

  // True while an attempt has been handed in and its score has not come back yet.
  function waiting(lesson, p) {
    return !!p.pending && p.pending > (p.attempts ? p.attempts.length : 0);
  }

  var official = null;        // this student's grades document, as written by the grading job
  var gradesCheckedAt = 0;

  // Copies the official knowledge check results into the saved progress.
  function applyGrades(doc) {
    official = doc;
    if (!doc || !doc.items || !COURSE) return;
    Object.keys(doc.items).forEach(function (id) {
      var lesson = COURSE.lessons[id];
      var item = doc.items[id];
      if (!lesson || lesson.type !== 'quiz' || !item.attempts) return;
      var p = progress(id);
      p.attempts = item.attempts;
      p.reveal = item.reveal || null;
      if (p.pending && item.attempts.length >= p.pending) delete p.pending;
      if (item.attempts.length) p.done = true;
    });
    save();
  }

  function refreshGrades(force) {
    if (!GRADED || !remoteScoring()) return Promise.resolve();
    if (!force && Date.now() - gradesCheckedAt < 30000) return Promise.resolve();
    gradesCheckedAt = Date.now();
    var uid = account.uid;
    var scores = Cloud.loadScores(uid);
    return Cloud.loadGrades(uid).then(applyGrades, function () { /* try again next time */ })
      .then(function () { return scores; })
      .then(applyScores, function () { /* try again next time */ });
  }

  function renderQuiz(lesson) {
    var p = progress(lesson.id);
    if (!p.attempts) p.attempts = [];
    var used = Math.max(p.attempts.length, p.pending || 0);
    var left = lesson.attempts - used;
    if (p.answers && left > 0 && run.taking === undefined) run.taking = true;   // pick up an attempt left half done
    var got = earnedPoints(lesson, p);
    var sub = lesson.points + ' points · ' + (got === null ? (waiting(lesson, p) ? 'waiting for score' : 'not taken yet') : 'best score ' + fmtPoints(got) + ' / ' + lesson.points);

    app.className = 'lesson quiz';
    app.innerHTML = lessonHead(lesson, sub) +
      '<div class="lesson-body single"><section class="stepcard" id="stepcard"></section></div>';
    if (run.taking && left > 0 && !waiting(lesson, p)) renderQuizForm(lesson, p);
    else renderQuizHome(lesson, p, left);
    window.scrollTo(0, 0);

    // Pick up a score that has come back since the page was drawn.
    if (waiting(lesson, p)) {
      refreshGrades(false).then(function () {
        if (run && run.lesson === lesson && !waiting(lesson, progress(lesson.id))) { renderPlayer(); renderQuiz(lesson); }
      });
    }
  }

  function renderQuizHome(lesson, p, left) {
    var card = document.getElementById('stepcard');
    var last = p.attempts[p.attempts.length - 1];
    var got = earnedPoints(lesson, p);
    var html = orderNote(lesson) +
      '<div class="kind kind-check">Knowledge check</div>' +
      (lesson.intro ? '<p>' + rich(lesson.intro) + '</p>' : '') + blocksHtml(lesson.introBlocks) +
      '<dl class="stats">' +
        '<div><dt>Questions</dt><dd>' + lesson.steps.length + '</dd></div>' +
        '<div><dt>Points</dt><dd>' + lesson.points + '</dd></div>' +
        '<div><dt>Attempts used</dt><dd>' + Math.max(p.attempts.length, p.pending || 0) + '<span class="muted"> / ' + lesson.attempts + '</span></dd></div>' +
        '<div><dt>Your grade</dt><dd>' + (got === null ? '–' : fmtPoints(got) + '<span class="muted"> / ' + lesson.points + '</span>') + '</dd></div>' +
      '</dl>';

    var isWaiting = waiting(lesson, p);
    if (isWaiting) {
      html += '<div class="note"><strong>Attempt ' + p.pending + ' is handed in.</strong> Scores are worked out a few times an hour, ' +
        'so yours should appear within about 15 minutes. You can keep working and come back.</div>' +
        '<div class="actions"><button type="button" class="btn" id="recheck">Check for my score</button></div>';
    }
    if (last) {
      // Explanations would give the second attempt away, so they wait until the attempts are used up.
      // With accounts on, the answers arrive with the score, and only once they may be shown.
      var answers = lesson.remote ? p.reveal : lesson.steps.map(function (step) {
        return { answerText: step.options ? step.options[step.answer] : step.accept[0].text, explain: step.explain, code: !step.options };
      });
      var reveal = !!answers && (left <= 0 || last.right === last.total) && !isWaiting;
      html += '<h2>' + (p.attempts.length > 1 ? 'Attempt ' + p.attempts.length : 'Your attempt') + ': ' + last.right + ' of ' + last.total + ' correct</h2><ol class="results">';
      lesson.steps.forEach(function (step, i) {
        var ok = last.marks[i];
        html += '<li class="' + (ok ? 'right' : 'wrong') + '"><span class="mark">' + (ok ? 'Correct' : 'Incorrect') + '</span>' +
          '<div class="prompt">' + blocksHtml(step.q) + '</div>' +
          (reveal && answers[i] ? '<p class="muted">Answer: ' + (step.options ? rich(answers[i].answerText) : '<code>' + esc(answers[i].answerText) + '</code>') +
            (answers[i].explain ? '. ' + rich(answers[i].explain) : '') + '</p>' : '') + '</li>';
      });
      html += '</ol>';
      if (!reveal && !isWaiting) html += '<p class="muted">The answers are shown after your last attempt. Reread the chapter before you try again: only the better score counts.</p>';
    } else if (!isWaiting) {
      html += '<p>You get ' + lesson.attempts + ' attempts and the better score counts. Nothing is graded until you press Submit, and your answers are saved as you go.</p>';
    }

    html += '<div class="actions">';
    if (left > 0 && !isWaiting && !(last && last.right === last.total)) {
      html += '<button type="button" class="btn ' + (last ? '' : 'primary') + '" id="start">' +
        (last ? 'Use attempt ' + (p.attempts.length + 1) + ' of ' + lesson.attempts : 'Start') + '</button>';
    }
    if (last || isWaiting) html += nextLink(lesson);
    html += '</div>';
    card.innerHTML = html;

    var start = document.getElementById('start');
    if (start) start.addEventListener('click', function () { run.taking = true; renderQuiz(lesson); });
    var recheck = document.getElementById('recheck');
    if (recheck) {
      recheck.addEventListener('click', function () {
        recheck.disabled = true;
        refreshGrades(true).then(function () {
          if (waiting(lesson, progress(lesson.id))) toast('No score yet. Try again in a few minutes.');
          renderPlayer();
          renderQuiz(lesson);
        });
      });
    }
  }

  function renderQuizForm(lesson, p) {
    var card = document.getElementById('stepcard');
    if (!p.answers) p.answers = {};
    var html = '<div class="kind kind-check">Attempt ' + (p.attempts.length + 1) + ' of ' + lesson.attempts + '</div><form id="quiz-form">';
    lesson.steps.forEach(function (step, i) {
      html += '<fieldset class="question"><legend>Question ' + (i + 1) + '</legend><div class="prompt">' + blocksHtml(step.q) + '</div>';
      if (step.options) {
        html += step.options.map(function (option, o) {
          return '<label class="choice"><input type="radio" name="q' + i + '" value="' + o + '"' +
            (String(p.answers[i]) === String(o) ? ' checked' : '') + '><span>' + rich(option) + '</span></label>';
        }).join('');
      } else {
        html += '<label class="visually-hidden" for="q' + i + '">Your answer</label><input class="answer" id="q' + i + '" name="q' + i +
          '" autocomplete="off" spellcheck="false" autocapitalize="off" value="' + escAttr(p.answers[i] || '') + '">';
      }
      html += '</fieldset>';
    });
    html += '<div class="actions"><button class="btn primary">Submit attempt</button>' +
      '<button type="button" class="btn ghost" id="later">Save and finish later</button></div></form>';
    card.innerHTML = html;

    var form = document.getElementById('quiz-form');
    function collect() {
      lesson.steps.forEach(function (step, i) {
        var field = form.elements['q' + i];
        var value = field ? field.value : '';
        if (value === '') delete p.answers[i];
        else p.answers[i] = value;
      });
      p.t = Date.now();
      save();
    }
    form.addEventListener('change', collect);
    form.addEventListener('input', collect);
    document.getElementById('later').addEventListener('click', function () {
      collect();
      run.taking = false;
      location.hash = '#/';
    });
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      collect();
      var blank = lesson.steps.length - Object.keys(p.answers).length;
      if (blank > 0 && !confirm(blank + ' question' + (blank === 1 ? ' is' : 's are') + ' not answered. Submit anyway?')) return;
      if (blank === 0 && !confirm('Submit this attempt? It cannot be changed afterwards.')) return;
      if (remoteScoring()) {
        var attempt = p.attempts.length + 1;
        var handedIn = {};
        Object.keys(p.answers).forEach(function (i) { handedIn[i] = String(p.answers[i]); });
        var button = form.querySelector('button.primary');
        button.disabled = true;
        Cloud.submitAttempt(account, lesson.id, attempt, handedIn).then(function () {
          p.pending = attempt;
          delete p.answers;
          p.done = true;
          p.t = Date.now();
          awardModuleBadge(lesson);
          run.taking = false;
          gradesCheckedAt = Date.now();   // no point asking for a score in the first half minute
          save();
          toast('Attempt ' + attempt + ' handed in.');
          renderQuiz(lesson);
        }, function () {
          button.disabled = false;
          toast('Could not hand it in. Your answers are saved. Check the connection and press Submit again.', 'bad');
        });
        return;
      }
      var marks = lesson.steps.map(function (step, i) { return isRight(step, p.answers[i]); });
      var right = marks.filter(Boolean).length;
      p.attempts.push({ right: right, total: marks.length, marks: marks, t: Date.now() });
      delete p.answers;
      p.done = true;
      // XP is paid once per question, so a second attempt only pays for the improvement.
      var paid = p.paid || 0;
      if (right > paid) { addXp(10 * (right - paid)); p.paid = right; }
      if (right === marks.length) awardBadge('perfect-check');
      awardModuleBadge(lesson);
      run.taking = false;
      save();
      renderPlayer();
      renderQuiz(lesson);
    });
  }

  // ---------- Build it: work the student designs and hands in, scored by the teacher ----------

  function fmtWhen(t) {
    var d = new Date(t);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  // Every automatic check on a build activity, run against the given field values.
  function buildChecks(lesson, values) {
    var out = [];
    lesson.fields.forEach(function (field) {
      var value = values[field.id] || '';
      out = out.concat(workChecks(field.needs, value, field.expects.map(function (text) {
        return { label: field.label + ' The output shows `' + text + '`.', text: text, value: value };
      })));
    });
    return out;
  }

  // True when the latest hand-in has not been scored yet.
  function awaitingScore(p) {
    return !!p.handedAt && (!p.score || (p.score.handinT || 0) < p.handedAt);
  }

  function buildStatus(lesson, p) {
    if (p.score && !awaitingScore(p)) return 'scored ' + fmtPoints(p.score.total) + ' / ' + lesson.points;
    if (p.handedAt) return 'handed in, waiting for a score';
    return 'not handed in yet';
  }

  function rubricHtml(lesson, score) {
    var rows = lesson.rubric.map(function (row, index) {
      var got = score && score.rows && typeof score.rows[index] === 'number' ? fmtPoints(score.rows[index]) : '';
      return '<tr><th scope="row">' + rich(row.text) + '</th>' + (score ? '<td class="num">' + got + '</td>' : '') +
        '<td class="num">' + fmtPoints(row.points) + '</td></tr>';
    }).join('');
    return '<div class="tablewrap"><table><thead><tr><th scope="col">What earns the points</th>' +
      (score ? '<th scope="col" class="num">Earned</th>' : '') + '<th scope="col" class="num">Out of</th></tr></thead><tbody>' + rows + '</tbody>' +
      '<tfoot><tr><th scope="row">Total</th>' + (score ? '<td class="num">' + fmtPoints(score.total) + '</td>' : '') +
      '<td class="num">' + lesson.points + '</td></tr></tfoot></table></div>';
  }

  function renderBuild(lesson) {
    var p = progress(lesson.id);
    if (!p.fields) p.fields = {};
    var scored = p.score && !awaitingScore(p);
    var hasChecks = lesson.fields.some(function (field) { return field.needs.length || field.expects.length; });

    var html = '<div class="kind kind-task">Build it</div>' + orderNote(lesson) +
      (lesson.intro ? '<div class="intro"><p>' + rich(lesson.intro) + '</p></div>' : '') +
      blocksHtml(lesson.blocks);

    if (p.score) {
      html += '<h3>Your score</h3>' +
        (awaitingScore(p) ? '<p class="muted">You have handed in again since this score was given. A new score will replace it.</p>' : '') +
        rubricHtml(lesson, p.score) +
        (p.score.comment ? '<div class="note"><strong>From your teacher:</strong> ' + esc(p.score.comment) + '</div>' : '');
    } else {
      html += '<h3>How it is scored</h3>' + rubricHtml(lesson, null);
    }

    html += '<h3>Hand in your work</h3>';
    lesson.fields.forEach(function (field) {
      var hint = field.kind === 'code' ? 'Copy the whole file from ' + (CONFIG.tool || 'Visual Studio') + ' and paste it here.'
        : field.kind === 'output' ? 'Copy what the console window shows and paste it here.' : '';
      html += '<label for="field-' + field.id + '">' + rich(field.label) + (hint ? ' <span class="muted">' + hint + '</span>' : '') + '</label>' +
        '<textarea id="field-' + field.id + '" data-field="' + field.id + '" class="' + (field.kind === 'text' ? 'answerbox' : 'pastebox' + (field.kind === 'output' ? ' short' : '')) + '" ' +
        'rows="' + (field.kind === 'code' ? 10 : 4) + '"' + (field.kind === 'text' ? '' : ' spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off"') + '>' +
        esc(p.fields[field.id] || '') + '</textarea>';
    });
    html += '<div class="feedback" id="feedback" role="status"></div>' +
      '<div class="actions">' +
        (hasChecks ? '<button type="button" class="btn" id="check-build">Check my work</button>' : '') +
        '<button type="button" class="btn primary" id="hand-in">' + (p.handedAt ? 'Hand in again' : 'Hand in') + '</button>' +
      '</div>' +
      '<p class="tip muted">' + (p.handedAt ? 'Handed in ' + esc(fmtWhen(p.handedAt)) + '. ' : '') +
        'What you type here is saved as you go. Your teacher scores it after you hand it in' +
        (remoteScoring() ? '.' : ', once you are signed in. Without an account it stays on this computer.') + '</p>';

    app.className = 'lesson quiz';
    app.innerHTML = lessonHead(lesson, lesson.points + ' points · ' + buildStatus(lesson, p)) +
      '<div class="lesson-body single"><section class="stepcard buildcard" id="stepcard">' + html + '</section></div>';

    var feedback = document.getElementById('feedback');
    var saveTimer = null;
    function values() {
      var out = {};
      app.querySelectorAll('[data-field]').forEach(function (box) { out[box.dataset.field] = box.value; });
      return out;
    }
    app.querySelectorAll('[data-field]').forEach(function (box) {
      box.addEventListener('input', function () {
        p.fields[box.dataset.field] = box.value;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(save, 1500);
      });
      box.addEventListener('change', function () { clearTimeout(saveTimer); save(); });
    });

    var checkButton = document.getElementById('check-build');
    if (checkButton) {
      checkButton.addEventListener('click', function () {
        var checks = buildChecks(lesson, values());
        var missed = checks.filter(function (check) { return !check.ok; }).length;
        feedback.className = 'feedback ' + (missed ? 'bad' : 'good');
        feedback.innerHTML = '<p>' + (missed ? 'The items marked ✗ are missing or do not match yet.' : 'Every automatic check passes. Your teacher scores the rest.') + '</p>' + checksHtml(checks);
      });
    }

    document.getElementById('hand-in').addEventListener('click', function () {
      var button = this;
      var now = values();
      var empty = lesson.fields.filter(function (field) { return (now[field.id] || '').trim() === ''; });
      if (empty.length) {
        feedback.className = 'feedback bad';
        feedback.innerHTML = '<p>Fill in every box before you hand in. Still empty: ' + rich(empty[0].label) + '</p>';
        return;
      }
      var checks = buildChecks(lesson, now);
      var missed = checks.filter(function (check) { return !check.ok; }).length;
      if (missed && !confirm(missed + ' of the ' + checks.length + ' automatic checks have not passed. Hand in anyway?')) return;
      if (p.score && !confirm('This has already been scored. Handing in again asks your teacher to score it again. Go ahead?')) return;

      function handedIn(t) {
        var first = !p.handedAt;
        p.fields = now;
        p.handedAt = t;
        p.done = true;
        p.t = Date.now();
        if (first) { addXp(50); awardModuleBadge(lesson); }
        save();
        renderPlayer();
        toast('Handed in.');
        renderLesson(lesson.id);
      }
      if (!remoteScoring()) { handedIn(Date.now()); return; }
      button.disabled = true;
      Cloud.handIn(account, lesson.id, now, { passed: checks.length - missed, total: checks.length }).then(handedIn, function () {
        button.disabled = false;
        feedback.className = 'feedback bad';
        feedback.innerHTML = '<p>Could not hand in. Check your connection and try again. Your work is still in the boxes.</p>';
      });
    });
    window.scrollTo(0, 0);
  }

  // Copies the teacher's scores into the saved progress.
  function applyScores(scores) {
    if (!scores || !COURSE) return;
    Object.keys(scores).forEach(function (id) {
      var lesson = COURSE.lessons[id];
      if (!lesson || lesson.type !== 'build') return;
      var s = scores[id];
      progress(id).score = { total: s.total, rows: s.rows || [], comment: s.comment || '', handinT: s.handinT || 0, t: s.t || 0 };
    });
    save();
  }

  // ---------- Calendar ----------

  // The course's student calendar, as { md, publishedAt }, or null when it has none. It is written
  // in Markdown. On the teacher's own computer it comes with js/course.js. On the public site it is
  // loaded after sign-in, and only someone in the course is sent it.
  function localCalendar() {
    return localCourse && typeof COURSE.calendar === 'string' && COURSE.calendar.trim() !== '' ? { md: COURSE.calendar } : null;
  }
  var calendar = localCalendar();

  // The cells of one "| a | b |" table row. A "\|", or a "|" inside `code`, does not split a cell.
  function tableCells(line) {
    var text = line.trim().replace(/^\|/, '').replace(/\|$/, '');
    var cells = [];
    var cell = '';
    var inCode = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (ch === '\\' && text.charAt(i + 1) === '|') { cell += '|'; i++; continue; }
      if (ch === '`') inCode = !inCode;
      if (ch === '|' && !inCode) { cells.push(cell.trim()); cell = ''; continue; }
      cell += ch;
    }
    cells.push(cell.trim());
    return cells;
  }

  // Markdown to HTML, for the calendar: headings, paragraphs, lists, tables, notes and code blocks,
  // with `code`, **bold** and https links inside them. The text is never trusted: every piece goes
  // through rich() or esc(), so any HTML written in it is shown as text.
  function markdownHtml(md) {
    var lines = String(md).replace(/\r\n?/g, '\n').split('\n');
    var html = '';
    var heading = '';
    var i = 0;
    var m;
    function isRow(line) { return /^\s*\|.*\|\s*$/.test(line); }
    function isRule(cells) { return cells.length > 0 && cells.every(function (cell) { return /^:?-+:?$/.test(cell); }); }
    function listItem(line) { return line.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/); }
    function startsBlock(line) {
      return line.trim() === '' || /^#{1,6}\s/.test(line) || isRow(line) || !!listItem(line) || /^>/.test(line) || /^```/.test(line) || /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line);
    }
    while (i < lines.length) {
      var line = lines[i];
      if (line.trim() === '') { i++; continue; }
      if ((m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) {
        var level = Math.min(m[1].length, 4);
        heading = m[2];
        html += '<h' + level + '>' + rich(m[2]) + '</h' + level + '>';
        i++;
      } else if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
        html += '<hr>';
        i++;
      } else if (/^```/.test(line)) {
        var code = [];
        i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) code.push(lines[i++]);
        i++;
        html += '<pre class="code sample">' + esc(code.join('\n')) + '</pre>';
      } else if (isRow(line)) {
        var rows = [];
        while (i < lines.length && isRow(lines[i])) rows.push(tableCells(lines[i++]));
        var head = rows.length > 1 && isRule(rows[1]) ? rows[0] : null;
        var body = rows.slice(head ? 2 : 0).filter(function (row) { return !isRule(row); });
        var width = Math.max.apply(null, rows.map(function (row) { return row.length; }));
        // Colour coding: a cell that carries one of the calendar's square markers is tinted, and a
        // column whose heading carries one is tinted lightly all the way down.
        var marks = [['\u2B1B', 'black'], ['\uD83D\uDFE8', 'gold'], ['\uD83D\uDFE6', 'elearn'], ['\u2B1C', 'off'], ['\uD83D\uDFE9', 'due'], ['\uD83D\uDFE5', 'exam']];
        var markOf = function (text) {
          for (var k = 0; k < marks.length; k++) if (String(text || '').indexOf(marks[k][0]) >= 0) return marks[k][1];
          return '';
        };
        var columnMark = head ? head.map(markOf) : [];
        var cellsHtml = function (row, tag) {
          var out = '';
          for (var c = 0; c < width; c++) {
            var mark = markOf(row[c]);
            var cls = mark ? 'cal-' + mark : (tag === 'td' && columnMark[c] ? 'cal-col-' + columnMark[c] : '');
            out += '<' + tag + (tag === 'th' ? ' scope="col"' : '') + (cls ? ' class="' + cls + '"' : '') + '>' + rich(row[c] || '') + '</' + tag + '>';
          }
          return out;
        };
        // The table scrolls sideways inside its own box, so a wide one never widens the page.
        html += '<div class="tablewrap" tabindex="0" role="region" aria-label="' + escAttr((heading || 'Table').replace(/[*`]/g, '')) + '">' +
          '<table class="doc' + (width > 4 ? ' wide' : '') + (head && head[0] === 'Mon' ? ' month' : '') + '">' + (head ? '<thead><tr>' + cellsHtml(head, 'th') + '</tr></thead>' : '') +
          '<tbody>' + body.map(function (row) { return '<tr>' + cellsHtml(row, 'td') + '</tr>'; }).join('') + '</tbody></table></div>';
      } else if ((m = listItem(line))) {
        var tag = /^\d/.test(m[1]) ? 'ol' : 'ul';
        var items = [];
        while (i < lines.length && lines[i].trim() !== '') {
          var item = listItem(lines[i]);
          if (item) items.push(item[2]);
          else if (/^\s+\S/.test(lines[i])) items[items.length - 1] += ' ' + lines[i].trim();   // a wrapped line of the item above
          else break;
          i++;
        }
        html += '<' + tag + '>' + items.map(function (text) { return '<li>' + rich(text) + '</li>'; }).join('') + '</' + tag + '>';
      } else if (/^>/.test(line)) {
        var quote = [];
        while (i < lines.length && /^>/.test(lines[i])) quote.push(lines[i++].replace(/^>\s?/, '').trim());
        html += '<div class="note">' + rich(quote.join(' ')) + '</div>';
      } else {
        var text = [line.trim()];
        i++;
        while (i < lines.length && !startsBlock(lines[i])) text.push(lines[i++].trim());
        html += '<p>' + rich(text.join(' ')) + '</p>';
      }
    }
    return html;
  }

  function renderCalendar() {
    document.title = 'Calendar · ' + SITE;
    app.className = 'map calendar';
    app.innerHTML = '<section class="calendar-page"><div class="cal-bar"><a class="back" href="#/">← ' + (COURSE ? 'Map' : 'Back') + '</a>' +
      '<span class="muted">' + (calendar.publishedAt ? 'Calendar, last changed ' + esc(new Date(calendar.publishedAt).toLocaleDateString()) : 'Calendar') + '</span>' +
      '<button type="button" class="btn small" id="print-calendar">Print</button></div>' +
      '<article class="page caldoc">' + markdownHtml(calendar.md) + '</article></section>';
    document.getElementById('print-calendar').addEventListener('click', function () { window.print(); });
  }

  // The Calendar link in the top bar, shown only when this course has a calendar to show.
  function renderCalendarLink() {
    var link = document.getElementById('open-calendar');
    if (!link) {
      var classLink = document.getElementById('open-class');
      link = document.createElement('a');
      link.className = 'btn ghost';
      link.id = 'open-calendar';
      link.href = '#/calendar';
      link.textContent = 'Calendar';
      classLink.parentNode.insertBefore(link, classLink.nextSibling);
    }
    link.hidden = !calendar || denied;
  }

  // ---------- Read it all (teachers only) ----------

  // A whole activity, or a whole module, on one page with every answer the site holds. Nothing in
  // it can be typed, answered or handed in, and nothing here touches saved progress: these
  // functions never call progress(), save() or anything that writes to the account.
  //
  // Only a teacher of the course can open it, or someone running the site on their own computer
  // from js/course.js. A teacher who has switched to the student view does not get it either.
  function canRead() {
    return localCourse || isTeacher;
  }

  // On the public site a knowledge check is published without its answers. They are in the key
  // document, which the rules let only teachers read, and are fetched the first time they are needed.
  var readKey = null;          // { activity id: [{ answer or accept, explain }] }
  var readKeyState = 'idle';   // idle, loading, ready or error

  function withAnswers(lesson) {
    if (lesson.type !== 'quiz' || !lesson.remote) return lesson;
    var key = readKey && readKey[lesson.id];
    if (!key) return lesson;
    return Object.assign({}, lesson, {
      steps: lesson.steps.map(function (step, index) {
        var answer = key[index] || {};
        var out = Object.assign({}, step, { explain: answer.explain || '' });
        if (step.options && typeof answer.answer === 'number') out.answer = answer.answer;
        if (!step.options && Array.isArray(answer.accept)) out.accept = answer.accept;
        return out;
      })
    });
  }

  var KEY_NOTE = '<p class="note read-key">The answer key for this is in <code>TEACHER-KEY.md</code>.</p>';

  function noAnswerHtml() {
    return '<p class="note read-key">' + (readKeyState === 'loading' ? 'Loading the answers…'
      : readKeyState === 'error' ? 'The answers could not be loaded. Reload the page to try again.'
      : 'The answers to this knowledge check have not been published. Publish the course again.') + '</p>';
  }

  // One question with its answer showing: the right choice marked, the accepted answers, the
  // right order, or the matched pairs.
  function readAnswerHtml(step, label) {
    var kind = step.order ? 'Put in order' : step.pairs ? 'Match them up' : step.options ? 'Multiple choice' : 'Typed answer';
    var html = '<section class="stepcard read-step read-ask"><div class="kind kind-type">' + label + ' · ' + kind + '</div>' +
      '<div class="prompt">' + blocksHtml(step.q) + '</div>';
    if (step.order) {
      html += '<p class="read-label">The right order</p><ol class="read-list">' +
        step.order.map(function (item) { return '<li>' + rich(item) + '</li>'; }).join('') + '</ol>';
    } else if (step.pairs) {
      html += '<p class="read-label">The right matches</p><div class="tablewrap"><table class="doc"><tbody>' + step.pairs.map(function (pair) {
        return '<tr><th scope="row">' + rich(pair[0]) + '</th><td>' + rich(pair[1]) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    } else if (step.options) {
      var known = typeof step.answer === 'number';
      html += '<ul class="read-list read-options">' + step.options.map(function (option, at) {
        var right = known && at === step.answer;
        return '<li' + (right ? ' class="right"' : '') + '>' + (right ? '<span aria-hidden="true">✓ </span>' : '') + rich(option) +
          (right ? '<span class="visually-hidden"> (the right answer)</span>' : '') + '</li>';
      }).join('') + '</ul>' + (known ? '' : noAnswerHtml());
    } else if (step.accept && step.accept.length) {
      html += '<p><span class="read-label">' + (step.accept.length > 1 ? 'Accepted answers' : 'Answer') + '</span> ' + step.accept.map(function (answer) {
        return '<code class="read-right">' + esc(answer.text) + '</code>' + (answer.ci ? ' <span class="muted">(capital letters ignored)</span>' : '');
      }).join(' or ') + '</p>';
    } else {
      html += noAnswerHtml();
    }
    return html + (step.explain ? '<p class="read-why"><strong>Explanation:</strong> ' + rich(step.explain) + '</p>' : '') + '</section>';
  }

  function readReadingHtml(lesson) {
    var html = lesson.intro ? '<div class="intro"><p>' + rich(lesson.intro) + '</p></div>' : '';
    var page = 0;
    lesson.steps.forEach(function (step) {
      if (step.kind !== 'read') { html += readAnswerHtml(step, 'Practice question'); return; }
      page++;
      html += '<section class="stepcard read-step"><div class="kind kind-given">Page ' + page + '</div>' +
        '<article class="page">' + (step.title ? '<h2>' + rich(step.title) + '</h2>' : '') + blocksHtml(step.blocks) + '</article></section>';
    });
    return html;
  }

  function readQuizHtml(published) {
    var lesson = withAnswers(published);
    var html = '<section class="stepcard read-step"><div class="kind kind-check">Knowledge check</div>' +
      (lesson.intro ? '<p>' + rich(lesson.intro) + '</p>' : '') + blocksHtml(lesson.introBlocks) +
      '<p class="muted">' + lesson.steps.length + ' question' + (lesson.steps.length === 1 ? '' : 's') + ' · ' + lesson.points + ' points · ' +
      lesson.attempts + ' attempts, the better score counts' + (lesson.category ? ' · ' + esc(lesson.category) : '') + '</p></section>';
    lesson.steps.forEach(function (step, index) { html += readAnswerHtml(step, 'Question ' + (index + 1)); });
    return html;
  }

  function readLabHtml(lesson) {
    var checker = checkerFor(lesson.lang);
    function highlight(code) { return checker.highlight(code); }
    var tool = toolOf(lesson);
    var file = COURSE.files[lesson.fileId];
    var html = '<div class="intro">' + (lesson.intro ? '<p>' + rich(lesson.intro) + '</p>' : '') +
      '<p>Project <strong>' + esc(lesson.project) + '</strong>, file <code>' + esc(lesson.path) + '</code>' +
      (lesson.parts > 1 ? ', part ' + lesson.part + ' of ' + lesson.parts : '') + '. ' +
      (lesson.typed ? 'The student types each step on the site, where it is checked, then runs the file in ' + tool + '.'
        : 'The student types each step in Visual Studio, then pastes the whole file here to be checked.') +
      (lesson.points ? ' Finishing it is worth ' + lesson.points + ' points.' : '') + '</p></div>';

    lesson.steps.forEach(function (step, index) {
      var label = 'Step ' + (index + 1) + ' · ';
      function open(kind, name) {
        return '<section class="stepcard read-step"><div class="kind kind-' + kind + '">' + label + name + '</div>';
      }
      if (step.setup) {
        html += open('check', 'Set up your starter project') + setupHtml(lesson) + '</section>';
        return;
      }
      var body = '<p class="explain">' + rich(step.explain) + '</p>' + pictureHtml(step.img);
      if (step.kind === 'check') {
        html += open('check', lesson.typed ? 'Do this in ' + tool : 'Checkpoint') + body + copyFileHtml(step.copy);
      } else if (step.kind === 'task') {
        html += open('task', 'Your turn') + body +
          '<p>No code is given for this one. The student plans the change, writes it in ' + tool + ', then pastes the file and what it printed.</p>';
        if (step.needs.length) {
          html += '<p class="read-label">The pasted file must contain</p><ul class="read-list">' + step.needs.map(function (need) {
            return '<li>' + rich(need.label) + '<pre class="code sample">' + highlight(need.code) + '</pre></li>';
          }).join('') + '</ul>';
        }
        if (step.expects.length) {
          html += '<p class="read-label">The pasted output must show</p><ul class="read-list">' + step.expects.map(function (expect) {
            return '<li>' + rich(expect.label) + '<pre class="code sample">' + esc(expect.text) + '</pre></li>';
          }).join('') + '</ul>';
        }
        html += KEY_NOTE;
      } else {
        html += open(step.kind === 'given' ? 'given' : 'type',
          step.kind === 'given' ? 'Copy this in' : step.faded ? 'Write this yourself (the student does not see this code)' : lesson.typed ? 'Type this' : 'Type this in Visual Studio') +
          body + '<pre class="code sample">' + highlight(stepCode(lesson, step)) + '</pre>' +
          (step.hint ? '<p class="hint"><strong>Hint:</strong> ' + rich(step.hint) + '</p>' : '');
      }
      html += '</section>';
    });

    // The file as it stands when this lab is finished.
    var lines = file.lines.slice(0, lesson.steps[lesson.steps.length - 1].to);
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
    if (lines.length) {
      html += '<details class="stepcard read-step read-file"><summary>The finished file: <code>' + esc(lesson.path) + '</code> ' +
        '<span class="muted">(' + lines.length + ' lines' + (lesson.parts > 1 && lesson.part < lesson.parts ? ', as it stands after this part' : '') + ')</span></summary>' +
        '<pre class="code sample">' + highlight(lines.join('\n')) + '</pre></details>';
    }
    return html;
  }

  var FIELD_KINDS = { text: 'a written answer', code: 'a pasted file', output: 'pasted output' };

  function readBuildHtml(lesson) {
    var html = '<section class="stepcard read-step buildcard"><div class="kind kind-task">What the student is asked to do</div>' +
      (lesson.intro ? '<div class="intro"><p>' + rich(lesson.intro) + '</p></div>' : '') + blocksHtml(lesson.blocks) + '</section>';

    html += '<section class="stepcard read-step"><div class="kind kind-task">What the student hands in</div><ol class="read-list">' +
      lesson.fields.map(function (field) {
        var checks = field.needs.map(function (need) {
          return '<li>' + rich(need.label) + '<pre class="code sample">' + checkerFor(lesson.lang).highlight(need.code) + '</pre></li>';
        }).concat(field.expects.map(function (text) {
          return '<li>The output shows<pre class="code sample">' + esc(text) + '</pre></li>';
        }));
        return '<li>' + rich(field.label) + ' <span class="muted">(' + FIELD_KINDS[field.kind] + ')</span>' +
          (checks.length ? '<p class="read-label">Checked automatically, for the student and for you. It does not set the grade.</p><ul class="read-list">' + checks.join('') + '</ul>' : '') + '</li>';
      }).join('') + '</ol></section>';

    return html + '<section class="stepcard read-step"><div class="kind kind-check">How it is scored · ' + lesson.points + ' points' +
      (lesson.category ? ' · ' + esc(lesson.category) : '') + '</div>' + rubricHtml(lesson, null) + KEY_NOTE + '</section>';
  }

  // Every step of a walkthrough, with its code and the answers to its questions showing.
  function readWalkHtml(lesson) {
    var html = lesson.intro ? '<div class="intro"><p>' + rich(lesson.intro) + '</p></div>' : '';
    lesson.steps.forEach(function (step, index) {
      var name = step.kind === 'concept' ? 'New idea' : step.kind === 'check' ? 'Checkpoint' : step.kind === 'given' ? 'Copy this in'
        : step.recall === 'recall' ? 'Write this yourself' : step.recall === 'apply' ? 'Use what you know' : 'Type this';
      html += '<section class="stepcard read-step"><div class="kind kind-' + step.kind + '">Step ' + (index + 1) + ' · ' + name + '</div>';
      if (step.kind === 'concept') {
        html += '<article class="concept"><h2>' + rich(step.title) + '</h2>' + step.blocks.map(function (block) {
          return block.t === 'ask' ? readAnswerHtml(Object.assign({}, block, { q: [{ t: 'p', text: block.q }] }), 'Question') : blocksHtml([block]);
        }).join('') + '</article>';
      } else {
        html += '<p class="explain">' + rich(step.explain) + '</p>' + piecesHtml(step.rows) + picturesHtml(step.imgs) +
          (step.kind === 'check' ? '' : '<pre class="code sample">' + checkerFor(lesson.lang).highlight(stepCode(lesson, step)) + '</pre>') +
          (step.hint ? '<p class="hint"><strong>Hint:</strong> ' + rich(step.hint) + '</p>' : '');
      }
      html += '</section>';
    });
    return html;
  }

  function readLessonHtml(lesson) {
    if (lesson.type === 'walk') return readWalkHtml(lesson);
    if (lesson.type === 'read') return readReadingHtml(lesson);
    if (lesson.type === 'quiz') return readQuizHtml(lesson);
    if (lesson.type === 'build') return readBuildHtml(lesson);
    return readLabHtml(lesson);
  }

  function safeDecode(text) {
    try { return decodeURIComponent(text); } catch (e) { return text; }
  }

  // kind is 'lesson' or 'module'. again is true when the page is only being redrawn in place.
  function renderRead(kind, id, again) {
    var modules = COURSE.quests.filter(function (quest) { return !quest.soon && quest.lessons.length; });
    var quest = kind === 'module' ? modules.filter(function (q) { return q.id === id; })[0] : null;
    var lesson = kind === 'lesson' ? COURSE.lessons[id] : null;
    if (!quest && !lesson) { location.replace('#/'); return; }
    var lessons = quest ? quest.lessons.map(function (lessonId) { return COURSE.lessons[lessonId]; }) : [lesson];
    var home = quest || modules.filter(function (q) { return q.lessons.indexOf(id) !== -1; })[0];

    // The knowledge check answers, the first time a page needs them.
    if (readKeyState === 'idle' && lessons.some(function (l) { return l.type === 'quiz' && l.remote; })) {
      readKeyState = 'loading';
      var who = account;
      var hash = location.hash;
      Cloud.loadKey().then(function (key) {
        if (account !== who) return;
        readKey = key;
        readKeyState = 'ready';
      }, function () {
        if (account === who) readKeyState = 'error';
      }).then(function () {
        if (account === who && location.hash === hash && COURSE && canRead()) renderRead(kind, id, true);
      });
    }

    var address = function (target) { return target.steps ? '#/read/' + target.id : '#/read-module/' + encodeURIComponent(target.id); };
    var list = quest ? modules : ORDER.map(function (lessonId) { return COURSE.lessons[lessonId]; });
    var at = list.indexOf(quest || lesson);
    var before = at > 0 ? list[at - 1] : null;
    var after = at >= 0 && at < list.length - 1 ? list[at + 1] : null;
    var nav = '<nav class="read-nav" aria-label="Move through the read-through">' +
      (before ? '<a class="btn small" href="' + address(before) + '">← ' + esc(before.title) + '</a>' : '<span></span>') +
      '<select class="read-pick" aria-label="Choose what to read">' + modules.map(function (q) {
        return '<optgroup label="' + escAttr(q.title) + '"><option value="' + escAttr(address(q)) + '"' + (q === quest ? ' selected' : '') + '>Whole ' + WORDS.group + ': ' + esc(q.title) + '</option>' +
          q.lessons.map(function (lessonId) {
            var other = COURSE.lessons[lessonId];
            return '<option value="' + escAttr(address(other)) + '"' + (other === lesson ? ' selected' : '') + '>' + (other.type === 'walk' ? '' : TYPE_NAMES[other.type] + ': ') + esc(other.title) + '</option>';
          }).join('') + '</optgroup>';
      }).join('') + '</select>' +
      (after ? '<a class="btn small" href="' + address(after) + '">' + esc(after.title) + ' →</a>' : '<span></span>') + '</nav>';

    var title = quest ? quest.title : lesson.title;
    document.title = 'Read: ' + title + ' · ' + SITE;
    var html = '<div class="lesson-head"><a class="back" href="#/">← Map</a>' +
      '<div class="lesson-title"><h1>' + esc(title) + '</h1><span class="muted">' +
        (quest ? 'Read-through · whole ' + WORDS.group + ' · ' + lessons.length + ' ' + (lessons.length === 1 ? WORDS.item : WORDS.items)
          : lessonChip(lesson) + ' Read-through · ' + (lesson.type === 'walk' ? lesson.steps.length + ' steps · ' + esc(lesson.path) : lesson.points ? lesson.points + ' points' : 'not graded')) + '</span></div>' +
      (lesson && home ? '<a class="btn small" href="' + address(home) + '">Read the whole ' + WORDS.group + '</a>' : '') +
      '<a class="btn small" href="' + (lesson ? '#/lesson/' + lesson.id : '#/') + '">Open as a student</a></div>' +
      '<p class="read-banner">Teacher read-through. Every answer the site holds is showing. Nothing here is typed, answered or handed in, and reading it does not change anyone\'s progress or grades.</p>' +
      nav;

    if (quest) {
      html += (quest.blurb ? '<p class="blurb">' + esc(quest.blurb) + '</p>' : '') +
        (quest.waiting ? '<p class="muted">' + quest.waiting + ' more in this ' + WORDS.group + ' could not be loaded.</p>' : '');
      lessons.forEach(function (one, index) {
        html += '<section class="read-lesson"><header class="read-lesson-head"><h2>' + (index + 1) + '. ' + esc(one.title) + '</h2>' +
          lessonChip(one) + '<span class="muted">' + (one.type === 'walk' ? one.steps.length + ' steps' : one.points ? one.points + ' points' : 'Not graded') + '</span>' +
          '<a class="btn small ghost" href="#/lesson/' + one.id + '">Open as a student</a></header>' + readLessonHtml(one) + '</section>';
      });
    } else {
      html += readLessonHtml(lesson);
    }

    app.className = 'lesson readall';
    app.innerHTML = html + nav;
    Array.prototype.forEach.call(app.querySelectorAll('.read-pick'), function (pick) {
      pick.addEventListener('change', function () { location.hash = pick.value; });
    });
    if (!again) window.scrollTo(0, 0);
  }

  // ---------- Grades ----------

  function renderGrades() {
    document.title = 'Grades · ' + SITE;
    var groups = {};
    var names = [];
    ORDER.forEach(function (id) {
      var lesson = COURSE.lessons[id];
      if (!lesson.points) return;
      if (!groups[lesson.category]) { groups[lesson.category] = []; names.push(lesson.category); }
      groups[lesson.category].push(lesson);
    });
    var html = '<section class="classview"><header><h1>Grades on this site</h1></header>' +
      '<p class="muted">Knowledge checks and coding labs are graded by the site. Build it activities are scored by your teacher after you hand them in. The final project and the Unity project are handed in and graded in Canvas.' +
      (remoteScoring() ? ' Knowledge check scores are worked out a few times an hour, and the same scores are sent to Canvas.' : '') + '</p>';
    names.forEach(function (name) {
      var earned = 0;
      var graded = 0;
      var rows = '';
      groups[name].forEach(function (lesson) {
        var p = peekProgress(lesson.id);
        var got = earnedPoints(lesson, p);
        if (got !== null) { earned += got; graded += lesson.points; }
        var note = lesson.type === 'quiz'
          ? (waiting(lesson, p) ? 'Attempt ' + p.pending + ' handed in, waiting for score' : (p.attempts ? p.attempts.length : 0) + ' of ' + lesson.attempts + ' attempts used')
          : lesson.type === 'build' ? buildStatus(lesson, p).replace(/^./, function (c) { return c.toUpperCase(); })
          : (p.done ? 'Finished' : p.step > 0 ? 'Step ' + p.step + ' of ' + lesson.steps.length : 'Not started');
        rows += '<tr><th scope="row"><a href="#/lesson/' + lesson.id + '">' + esc(lesson.title) + '</a></th>' +
          '<td>' + note + '</td><td class="num">' + (got === null ? '–' : fmtPoints(got)) + '</td><td class="num">' + lesson.points + '</td></tr>';
      });
      html += '<h2>' + esc(name) + '</h2><div class="tablewrap"><table><thead><tr><th scope="col">Activity</th><th scope="col">Status</th>' +
        '<th scope="col" class="num">Earned</th><th scope="col" class="num">Out of</th></tr></thead><tbody>' + rows + '</tbody>' +
        '<tfoot><tr><th scope="row">Graded so far</th><td></td><td class="num">' + fmtPoints(earned) + '</td><td class="num">' + graded + '</td></tr></tfoot></table></div>';
    });
    if (!names.length) html += '<p class="empty">Nothing on the site is graded yet.</p>';
    html += '</section>';
    app.className = 'map';
    app.innerHTML = html;
  }

  // ---------- Progress report and settings ----------

  function checksum(text) {
    var hash = 2166136261;
    for (var i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

  function buildReport() {
    var info = levelInfo(state.xp);
    var lines = [
      SITE + ' progress report',
      'Name: ' + (state.name || '(not set)'),
      'Date: ' + today(),
      'Level ' + info.number + ' (' + info.name + '), ' + state.xp + ' XP, ' + state.lines + ' lines typed' + (state.bestCombo ? ', best combo ' + state.bestCombo : ''),
      ''
    ];
    COURSE.quests.forEach(function (quest) {
      if (quest.soon) return;
      var done = quest.lessons.filter(function (id) { return peekProgress(id).done; }).length;
      lines.push(quest.title + ': ' + done + '/' + quest.lessons.length + ' ' + WORDS.items);
      quest.lessons.forEach(function (id) {
        var p = peekProgress(id);
        var lesson = COURSE.lessons[id];
        var got = earnedPoints(lesson, p);
        var status = lesson.type === 'quiz' ? (got === null ? 'not taken' : fmtPoints(got) + '/' + lesson.points + ' points, ' + p.attempts.length + ' attempt' + (p.attempts.length === 1 ? '' : 's'))
          : lesson.type === 'build' ? buildStatus(lesson, p)
          : p.done ? (hasStars(lesson) ? 'finished, ' + p.stars + '/3 stars' : 'read')
          : (p.step > 0 ? 'step ' + p.step + ' of ' + lesson.steps.length : 'not started');
        lines.push('  ' + (lesson.type === 'walk' ? '' : TYPE_NAMES[lesson.type] + ' - ') + lesson.title + ': ' + status);
      });
    });
    var badges = BADGES.filter(function (b) { return state.badges[b.id]; }).map(function (b) { return b.name; });
    lines.push('', 'Badges: ' + (badges.length ? badges.join(', ') : 'none yet'));
    var body = lines.join('\n');
    return body + '\nCheck code: ' + checksum(body + '|' + (CONFIG.reportCode || '7253'));
  }

  var dialog = document.getElementById('dialog');

  function openDialog(html) {
    dialog.innerHTML = html;
    dialog.classList.remove('wide');
    dialog.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () { dialog.close(); });
    });
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function openReport() {
    if (!COURSE) { toast('Sign in first.'); return; }
    var report = buildReport();
    openDialog('<h2>Progress report</h2><p class="muted">A summary of everything you have done on the site.</p>' +
      '<textarea class="report" readonly rows="16">' + esc(report) + '</textarea>' +
      '<div class="actions"><button type="button" class="btn primary" id="copy-report">Copy report</button>' +
      '<button type="button" class="btn" data-close>Close</button></div>');
    document.getElementById('copy-report').addEventListener('click', function () { copyText(report, 'Report copied.'); });
  }

  function openSettings() {
    openDialog('<h2>Settings</h2>' +
      '<label class="field">Name<input id="set-name" maxlength="40" value="' + escAttr(state.name) + '"></label>' +
      (account ? '<p class="muted">Signed in as ' + esc(account.email) + '. Account ID: <code>' + esc(account.uid) + '</code></p>' : '') +
      '<h3>Move progress to another computer</h3>' +
      '<div class="actions"><button type="button" class="btn" id="export">Copy my save</button>' +
      '<button type="button" class="btn" id="import">Load a save</button></div>' +
      '<textarea id="import-box" class="report" rows="4" placeholder="Paste a save here, then press Load a save" hidden></textarea>' +
      '<h3>Start over</h3>' +
      '<div class="actions"><button type="button" class="btn danger" id="reset">Erase all progress</button></div>' +
      '<div class="actions end"><button type="button" class="btn primary" data-close>Done</button></div>');

    document.getElementById('set-name').addEventListener('input', function (event) {
      state.name = event.target.value.trim();
      save();
    });
    document.getElementById('export').addEventListener('click', function () {
      copyText(JSON.stringify(state), 'Save copied. Paste it into Settings on the other computer.');
    });
    document.getElementById('import').addEventListener('click', function () {
      var box = document.getElementById('import-box');
      if (box.hidden) { box.hidden = false; box.focus(); return; }
      try {
        var loaded = JSON.parse(box.value);
        if (!loaded || loaded.v !== 1 || typeof loaded.lessons !== 'object') throw new Error('not a save');
        state = Object.assign(blankState(), loaded);
        save();
        dialog.close();
        toast('Save loaded.');
      } catch (e) {
        toast('That is not a save from this site.', 'bad');
      }
    });
    document.getElementById('reset').addEventListener('click', function () {
      if (!confirm('Erase all XP, stars and badges on this computer? This cannot be undone.')) return;
      state = blankState();
      save();
      dialog.close();
    });
  }

  dialog.addEventListener('close', function () {
    renderPlayer();
    route();
  });
  document.getElementById('open-report').addEventListener('click', openReport);
  document.getElementById('open-settings').addEventListener('click', openSettings);

  // ---------- Accounts (optional, see ACCOUNTS.md) ----------

  var account = null;        // {uid, name, email} when signed in
  var isTeacher = false;

  // Student view: a teacher can switch to seeing the course exactly as an enrolled student does.
  // The page then asks for the course the way a student's page does, so the database sends only
  // what is assigned, and the teacher pages are put away. It is remembered on this computer.
  var realTeacher = false;
  var VIEW_KEY = STORAGE_KEY + ':student-view';

  function studentView() {
    try { return localStorage.getItem(VIEW_KEY) === '1'; } catch (e) { return false; }
  }

  function renderViewSwitch() {
    var button = document.getElementById('student-view');
    var bar = document.getElementById('viewbar');
    if (!button) {
      var classLink = document.getElementById('open-class');
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn ghost';
      button.id = 'student-view';
      classLink.parentNode.insertBefore(button, classLink);
      button.addEventListener('click', function () {
        try {
          if (studentView()) localStorage.removeItem(VIEW_KEY);
          else localStorage.setItem(VIEW_KEY, '1');
        } catch (e) { toast('This browser is blocking saved settings, so the view cannot be switched.', 'bad'); return; }
        // Start again from the map, so the course is loaded afresh for the new view.
        location.hash = '#/';
        location.reload();
      });
      bar = document.createElement('div');
      bar.id = 'viewbar';
      bar.className = 'viewbar';
      bar.textContent = 'Student view: this is exactly what an enrolled student sees. Only assigned work is shown.';
      var header = document.querySelector('.topbar');
      header.parentNode.insertBefore(bar, header.nextSibling);
    }
    var on = realTeacher && studentView();
    button.hidden = !realTeacher;
    button.textContent = on ? 'Back to teacher view' : 'Student view';
    bar.hidden = !on;
  }
  var denied = false;        // signed in, but not on the class list
  var cloudLoaded = false;   // never save to the account before its saved progress has been read
  var cloudTimer = null;
  var cloudFailed = false;

  function hasProgress(s) {
    return s.xp > 0 || Object.keys(s.lessons).length > 0;
  }

  // Combines progress from two computers, keeping the best of each.
  function mergeStates(a, b) {
    var out = blankState();
    out.name = a.name || b.name;
    out.xp = Math.max(a.xp || 0, b.xp || 0);
    out.lines = Math.max(a.lines || 0, b.lines || 0);
    out.bestCombo = Math.max(a.bestCombo || 0, b.bestCombo || 0);
    out.combo = a.combo || 0;
    out.settings = Object.assign({}, b.settings, a.settings);
    out.badges = Object.assign({}, b.badges, a.badges);
    var ids = Object.keys(Object.assign({}, a.lessons, b.lessons));
    ids.forEach(function (id) {
      var x = a.lessons[id];
      var y = b.lessons[id];
      if (!x || !y) { out.lessons[id] = x || y; return; }
      var newer = (y.t || 0) > (x.t || 0) ? y : x;   // where they are in the lesson: most recent wins
      var merged = Object.assign(blankProgress(), newer);
      merged.done = !!(x.done || y.done);
      merged.stars = Math.max(x.stars || 0, y.stars || 0);
      merged.earned = {
        guided: Math.max((x.earned || {}).guided || 0, (y.earned || {}).guided || 0),
        memory: Math.max((x.earned || {}).memory || 0, (y.earned || {}).memory || 0)
      };
      // Knowledge checks: attempts are never lost, whichever computer they were made on.
      var longer = (y.attempts || []).length > (x.attempts || []).length ? y : x;
      if (longer.attempts) merged.attempts = longer.attempts;
      merged.paid = Math.max(x.paid || 0, y.paid || 0);
      // Labs and build activities: nothing earned or handed in on either computer is lost.
      if (x.checked || y.checked) merged.checked = true;
      if (x.filePaid || y.filePaid) merged.filePaid = true;
      var handed = Math.max(x.handedAt || 0, y.handedAt || 0);
      if (handed) merged.handedAt = handed;
      var scoreFrom = (y.score && (!x.score || (y.score.t || 0) > (x.score.t || 0))) ? y : x;
      if (scoreFrom.score) merged.score = scoreFrom.score;
      var pending = Math.max(x.pending || 0, y.pending || 0);
      if (pending) merged.pending = pending;
      out.lessons[id] = merged;
    });
    return out;
  }

  function cloudRecord() {
    var done = 0;
    var stars = 0;
    ORDER.forEach(function (id) {
      var p = peekProgress(id);
      if (p.done) done++;
      if (hasStars(COURSE.lessons[id])) stars += p.stars;
    });
    return {
      uid: account.uid, name: state.name || account.name, email: account.email,
      xp: state.xp, lines: state.lines, bestCombo: state.bestCombo,
      lessonsDone: done, stars: stars, updatedAt: Date.now(), state: state
    };
  }

  function cloudSave(immediately) {
    if (!account || !cloudLoaded) return;
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(function () {
      Cloud.save(account.uid, cloudRecord()).then(function () {
        cloudFailed = false;
      }, function () {
        if (!cloudFailed) toast('Could not save to your account. Progress is still saved on this computer.', 'bad');
        cloudFailed = true;
      });
    }, immediately ? 0 : 1500);
  }

  function renderAccount() {
    var button = document.getElementById('account');
    button.hidden = !Cloud.configured;
    button.textContent = account ? 'Sign out' : 'Sign in with Google';
    button.className = account ? 'btn ghost' : 'btn primary';
    document.getElementById('open-class').hidden = !isTeacher;
    renderViewSwitch();
    renderCalendarLink();
  }

  function refreshAll() {
    renderAccount();
    renderPlayer();
    renderFooter();
    run = null;
    route();
  }

  function onAccount(user) {
    cloudLoaded = false;
    isTeacher = false;
    realTeacher = false;
    denied = false;
    official = null;
    gradesCheckedAt = 0;
    calendar = localCalendar();
    readKey = null;
    readKeyState = 'idle';
    clearTimeout(cloudTimer);
    courseState = user ? 'loading' : 'idle';
    if (!localCourse) setCourse(null);
    if (!user) {
      account = null;
      storageKey = STORAGE_KEY;
      state = loadState();
      refreshAll();
      return;
    }
    var guest = state;
    account = user;
    storageKey = STORAGE_KEY + ':' + user.uid;
    var local = loadState();
    state = local;
    refreshAll();

    // Everything is asked for at once, not one after another. Whether this is a teacher is not
    // known yet, so the course is asked for the way it was needed last time on this computer
    // (as a student the first time). If that guess turns out wrong, it is asked for again.
    var roleKey = STORAGE_KEY + ':role:' + user.uid;
    var guess = false;
    try { guess = localStorage.getItem(roleKey) === 'teacher' && !studentView(); } catch (e) { /* guess student */ }
    var settled = function (promise) {
      return promise.then(function (value) { return { value: value }; }, function (error) { return { error: error }; });
    };
    var early = localCourse ? null : settled(Cloud.loadCourse(guess));
    var earlyRecord = settled(Cloud.load(user.uid));
    var unwrap = function (result) { if (result.error) throw result.error; return result.value; };
    // The calendar is asked for on its own. Everyone in the course can read it, even before any
    // work is assigned or published. An account that is not in the course is refused, and gets none.
    if (!calendar) {
      Cloud.loadCalendar().then(function (found) {
        if (account !== user || !found) return;
        calendar = found;
        renderCalendarLink();
        if (location.hash === '#/calendar') route();
      }, function () { /* not in the course, or no connection: no Calendar page */ });
    }

    Promise.all([Cloud.isTeacher(user.uid), Cloud.isAllowed(user.email)]).then(function (answers) {
      if (account !== user) return null;   // signed out while this was loading
      realTeacher = answers[0];
      isTeacher = realTeacher && !studentView();
      try { localStorage.setItem(roleKey, realTeacher ? 'teacher' : 'student'); } catch (e) { /* guess again next time */ }
      denied = !answers[0] && !answers[1];
      if (denied) { refreshAll(); return null; }
      var wanted = localCourse ? Promise.resolve(COURSE)
        : isTeacher === guess ? early.then(unwrap) : Cloud.loadCourse(isTeacher);
      return wanted.then(function (course) {
        if (account !== user) return null;
        courseState = course ? 'ready' : 'missing';
        if (!localCourse) setCourse(course);
        if (!course) { refreshAll(); return null; }
        return earlyRecord.then(unwrap);
      }).then(function (record) {
        if (account !== user || courseState !== 'ready') return;
        var merged = record && record.state ? mergeStates(local, Object.assign(blankState(), record.state)) : local;
        if (!hasProgress(merged) && hasProgress(guest) &&
            confirm('Move the progress already on this computer into your account?')) {
          merged = guest;
          try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* nothing to clear */ }
        }
        if (!merged.name) merged.name = user.name;
        state = merged;
        cloudLoaded = true;
        save();
        refreshAll();
        toast('Signed in as ' + (user.name || user.email) + '.');
        refreshGrades(true).then(function () { if (account === user) { renderPlayer(); route(); } });
      });
    }).catch(function () {
      if (!COURSE) courseState = 'error';
      toast('Could not load from your account. Reload the page to try again.', 'bad');
      refreshAll();
    });
  }

  document.getElementById('account').addEventListener('click', function () {
    if (account) {
      // Finish saving before signing out, or the last few steps could be lost.
      clearTimeout(cloudTimer);
      var saved = cloudLoaded ? Cloud.save(account.uid, cloudRecord()) : Promise.resolve();
      saved.catch(function () { /* still saved on this computer */ }).then(function () { Cloud.signOut(); });
      return;
    }
    Cloud.signIn().catch(function (error) {
      if (error && (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request')) return;
      var local = location.protocol === 'file:';
      toast(local ? 'Sign-in does not work from a file on disk. Open the site from its web address.'
        : 'Sign-in failed. Check that pop-ups are allowed and try again.', 'bad');
    });
  });

  window.addEventListener('pagehide', function () { cloudSave(true); });

  // Shown when there are no lessons to show yet: before sign-in on the public site, while they
  // load, or when none have been published.
  function renderGate() {
    document.title = SITE;
    app.className = 'map';
    var body;
    if (!Cloud.configured) {
      body = '<h1>No course content found</h1><p>Run <code>node tools/build-course.mjs</code> to create <code>js/course.js</code>.</p>';
    } else if (!account) {
      body = '<h1>Sign in to start</h1><p>This course is for ' + esc(AUDIENCE) + ' students. Sign in with the Google account your teacher has on the class list.</p>' +
        '<div class="actions"><button type="button" class="btn primary" id="gate-in">Sign in with Google</button></div>';
    } else if (courseState === 'missing') {
      body = '<h1>Nothing published yet</h1><p>' + (isTeacher
        ? 'Publish it from the computer that has the content files: <code>node tools/publish.mjs</code> followed by the course id.'
        : 'Your teacher has not published the course yet. Check back soon.') + '</p>' +
        (calendar ? '<p>The calendar is ready. <a href="#/calendar">Open the calendar</a></p>' : '');
    } else if (courseState === 'error') {
      body = '<h1>Could not load the course</h1><p>Check the internet connection and reload the page.</p>';
    } else {
      body = '<p class="muted">Loading the course…</p>';
    }
    app.innerHTML = '<section class="denied">' + body + '</section>';
    var button = document.getElementById('gate-in');
    if (button) button.addEventListener('click', function () { document.getElementById('account').click(); });
  }

  // Shown instead of the site to a signed-in account that is not on the class list.
  function renderDenied() {
    document.title = SITE;
    app.className = 'map';
    app.innerHTML = '<section class="denied"><h1>This account is not on the class list</h1>' +
      '<p>You are signed in as <strong>' + esc(account.email) + '</strong>. ' +
      'If you have a school account, sign out and use that one. Otherwise ask your teacher to add this email.</p>' +
      '<p class="muted">Account ID: <code>' + esc(account.uid) + '</code></p>' +
      '<div class="actions"><button type="button" class="btn primary" id="denied-out">Sign out</button></div></section>';
    document.getElementById('denied-out').addEventListener('click', function () { Cloud.signOut(); });
  }

  // ---------- Class view (teachers only) ----------

  // Total points the grading job has recorded for one student, as "earned / possible so far".
  function gradedPoints(doc) {
    if (!doc || !doc.items) return '–';
    var earned = 0;
    var possible = 0;
    Object.keys(doc.items).forEach(function (id) {
      var item = doc.items[id];
      if (typeof item.earned !== 'number') return;
      earned += item.earned;
      possible += item.points || 0;
    });
    return fmtPoints(earned) + ' / ' + possible;
  }

  function renderClass() {
    document.title = 'Class · ' + SITE;
    app.className = 'map';
    if (!account || !isTeacher) {
      app.innerHTML = '<p class="empty">The class view is for teacher accounts. ' +
        (account ? 'This account is not set up as a teacher.' : 'Sign in first.') + ' <a href="#/">Back to the map</a></p>';
      return;
    }
    app.innerHTML = '<p class="empty">Loading the class…</p>';
    Promise.all([Cloud.listStudents(), Cloud.listAllowed(), Cloud.loadCourseMeta(), Cloud.listGrades(), Cloud.listAssigned()]).then(function (results) {
      if (location.hash !== '#/class') return;
      var records = results[0];
      var classList = results[1].sort();
      records.sort(function (a, b) { return (a.name || '').localeCompare(b.name || ''); });
      var quests = COURSE.quests.filter(function (quest) { return !quest.soon; });

      var html = '<section class="classview"><header><h1>Class progress</h1>' +
        '<span class="muted">' + records.length + ' student' + (records.length === 1 ? '' : 's') + '</span>' +
        (GRADED ? '<a class="btn small" href="#/handins">Hand-ins to score</a>' : '') +
        '<button type="button" class="btn small" id="class-refresh">Refresh</button></header>' +
        '<div class="tablewrap"><table><thead><tr><th scope="col">Student</th><th scope="col">Level</th>' +
        '<th scope="col" class="num">XP</th><th scope="col" class="num">' + capital(WORDS.items) + '</th>' +
        (GRADED ? '<th scope="col" class="num" title="Points recorded by the grading job">Graded points</th>' : '') + '<th scope="col" class="num">' + (GRADED ? 'Lab stars' : 'Stars') + '</th>';
      quests.forEach(function (quest, index) {
        html += '<th scope="col" class="num" title="' + escAttr(quest.title) + '">Q' + (index + 1) + '</th>';
      });
      html += '<th scope="col" class="num">Lines</th><th scope="col">Last active</th></tr></thead><tbody>';

      records.forEach(function (record, row) {
        var lessons = (record.state && record.state.lessons) || {};
        var info = levelInfo(record.xp || 0);
        var seen = record.updatedAt ? new Date(record.updatedAt) : null;
        html += '<tr><th scope="row"><button type="button" class="linkbtn" data-row="' + row + '" aria-expanded="false">' +
          esc(record.name || '(no name)') + '</button><span class="muted email">' + esc(record.email || '') + '</span></th>' +
          '<td>' + info.number + ' ' + esc(info.name) + '</td>' +
          '<td class="num">' + (record.xp || 0).toLocaleString() + '</td>' +
          '<td class="num">' + (record.lessonsDone || 0) + ' / ' + ORDER.length + '</td>' +
          (GRADED ? '<td class="num">' + gradedPoints(results[3][record.uid]) + '</td>' : '') +
          '<td class="num">' + (record.stars || 0) + '</td>';
        quests.forEach(function (quest) {
          var done = quest.lessons.filter(function (id) { return lessons[id] && lessons[id].done; }).length;
          html += '<td class="num' + (done === quest.lessons.length ? ' full' : '') + '">' + done + '/' + quest.lessons.length + '</td>';
        });
        html += '<td class="num">' + (record.lines || 0).toLocaleString() + '</td>' +
          '<td>' + (seen ? esc(seen.toLocaleDateString() + ' ' + seen.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) : '') + '</td></tr>';

        html += '<tr class="detail" id="detail-' + row + '" hidden><td colspan="' + ((GRADED ? 8 : 7) + quests.length) + '">';
        quests.forEach(function (quest) {
          html += '<h3>' + esc(quest.title) + '</h3><ul>';
          quest.lessons.forEach(function (id) {
            var p = lessons[id];
            var lesson = COURSE.lessons[id];
            var got = p ? earnedPoints(lesson, p) : null;
            var status = !p ? '<span class="muted">not started</span>'
              : lesson.type === 'quiz' ? (got === null ? '<span class="muted">started</span>' : fmtPoints(got) + ' / ' + lesson.points + ' <span class="muted">(' + p.attempts.length + ' attempt' + (p.attempts.length === 1 ? '' : 's') + ')</span>')
              : lesson.type === 'build' ? '<span class="muted">' + buildStatus(lesson, p) + '</span>'
              : p.done ? (hasStars(lesson) ? starsHtml(p.stars || 0) : '<span class="muted">read</span>')
              : '<span class="muted">step ' + p.step + ' of ' + lesson.steps.length + '</span>';
            html += '<li>' + (lesson.type === 'walk' ? '' : TYPE_NAMES[lesson.type] + ': ') + esc(lesson.title) + ' ' + status + '</li>';
          });
          html += '</ul>';
        });
        html += '</td></tr>';
      });
      html += '</tbody></table></div>' +
        '<p class="muted">Q1 to Q' + quests.length + ' are the ' + WORDS.groups + ' in map order: ' +
        quests.map(function (quest, index) { return 'Q' + (index + 1) + ' ' + esc(quest.title); }).join(', ') +
        '. Select a name to see every ' + WORDS.item + '.</p></section>';
      if (records.length === 0) html = '<p class="empty">No students have signed in yet.</p>';

      var signedIn = {};
      records.forEach(function (record) { signedIn[(record.email || '').toLowerCase()] = true; });
      html += '<section class="classlist"><h2>Class list</h2>' +
        '<p class="muted">Only these Google accounts, and teachers, can sign in and save progress.</p>' +
        '<form id="allow-form"><label for="allow-box">Add students, one email per line</label>' +
        '<textarea id="allow-box" rows="4" spellcheck="false" placeholder="student@school.org"></textarea>' +
        '<div class="actions"><button class="btn primary">Add to class list</button></div></form>';
      if (classList.length === 0) {
        html += '<p class="empty">The list is empty, so no student can sign in yet.</p>';
      } else {
        html += '<ul>';
        classList.forEach(function (email) {
          html += '<li><span>' + esc(email) + (signedIn[email] ? '' : ' <span class="muted">(has not signed in)</span>') + '</span>' +
            '<button type="button" class="btn small ghost" data-remove="' + escAttr(email) + '">Remove</button></li>';
        });
        html += '</ul>';
      }
      html += '</section>';

      var published = results[2];
      html += '<section class="classlist"><h2>Course content</h2><p>' + (published
        ? 'Students currently get the content published ' + esc(new Date(published.publishedAt).toLocaleString()) +
          (sourcesText(published.sources) ? ', built from ' + sourcesText(published.sources) : '') + '.'
        : 'Nothing is published yet, so students see an empty site.') + '</p>';
      if (localCourse) {
        html += '<p>This computer has the content built ' + esc(COURSE.builtAt || '') + (sourcesText(COURSE.sources) ? ' from ' + sourcesText(COURSE.sources) : '') + '.</p>' +
          '<div class="actions"><button type="button" class="btn primary" id="publish-course">Publish to the class</button></div>';
      } else {
        html += '<p class="muted">To publish new content, run <code>node tools/publish.mjs</code> followed by the course id on the computer that has the content files.</p>';
      }
      html += '</section>';

      // Shared project only: the teacher chooses when each activity reaches the class.
      var assigned = results[4];
      if (assigned) {
        html += '<section class="classlist assign"><h2>Assign work</h2>' +
          '<p>Students see only what is ticked here. A change is saved as soon as you make it, and students get it the next time they load the page. Taking work back hides it but keeps any work already done on it.</p>';
        COURSE.quests.forEach(function (quest) {
          if (quest.soon) return;
          var known = quest.lessons.filter(function (id) { return id in assigned; });
          var on = known.filter(function (id) { return assigned[id]; }).length;
          html += '<details' + (on > 0 && on < known.length ? ' open' : '') + '><summary><strong>' + esc(quest.title) + '</strong> ' +
            '<span class="muted">' + on + ' of ' + known.length + ' assigned</span></summary>';
          if (!known.length) {
            html += '<p class="muted">Nothing in this ' + WORDS.group + ' is published yet.</p>';
          } else {
            html += '<div class="actions"><button type="button" class="btn small" data-assign-all="' + escAttr(quest.id) + '">Assign all</button>' +
              '<button type="button" class="btn small ghost" data-assign-none="' + escAttr(quest.id) + '">Take all back</button></div><ul>';
            known.forEach(function (id) {
              var lesson = COURSE.lessons[id];
              html += '<li><label><input type="checkbox" data-assign="' + escAttr(id) + '"' + (assigned[id] ? ' checked' : '') + '> ' +
                lessonChip(lesson) + ' ' + esc(lesson.title) + '</label></li>';
            });
            html += '</ul>';
          }
          if (known.length < quest.lessons.length) html += '<p class="muted">' + (quest.lessons.length - known.length) + ' built on this computer but not published yet.</p>';
          html += '</details>';
        });
        html += '</section>';
      }
      app.innerHTML = html;

      function assign(ids, open) {
        if (!ids.length) return;
        // A walkthrough's source file goes to students while any of its lessons is assigned.
        var fileOpen = {};
        ids.forEach(function (id) {
          var fileId = COURSE.lessons[id].fileId;
          if (COURSE.lessons[id].type !== 'walk') return;
          fileOpen[fileId] = open || Object.keys(assigned).some(function (other) {
            return assigned[other] && ids.indexOf(other) === -1 && COURSE.lessons[other] && COURSE.lessons[other].fileId === fileId;
          });
        });
        Cloud.setAssigned(ids, open, fileOpen).then(function () {
          toast(open ? (ids.length === 1 ? 'Assigned.' : 'Assigned ' + ids.length + ' ' + WORDS.items + '.') : (ids.length === 1 ? 'Taken back.' : 'Took back ' + ids.length + ' ' + WORDS.items + '.'));
          ids.forEach(function (id) { assigned[id] = open; });
          var openNow = Array.prototype.map.call(app.querySelectorAll('.assign details[open] [data-assign-all]'), function (b) { return b.getAttribute('data-assign-all'); });
          var top = window.scrollY;
          renderClass.keepOpen = openNow;
          renderClass.keepScroll = top;
          renderClass();
        }, function () {
          toast('Could not save that. Reload the page and try again.', 'bad');
          renderClass();
        });
      }
      if (renderClass.keepOpen) {
        renderClass.keepOpen.forEach(function (questId) {
          var button = app.querySelector('[data-assign-all="' + questId + '"]');
          if (button) button.closest('details').open = true;
        });
        window.scrollTo(0, renderClass.keepScroll);
        renderClass.keepOpen = null;
      }
      Array.prototype.forEach.call(app.querySelectorAll('[data-assign]'), function (box) {
        box.addEventListener('change', function () { assign([box.getAttribute('data-assign')], box.checked); });
      });
      Array.prototype.forEach.call(app.querySelectorAll('[data-assign-all], [data-assign-none]'), function (button) {
        button.addEventListener('click', function () {
          var open = button.hasAttribute('data-assign-all');
          var quest = COURSE.quests.find(function (q) { return q.id === (button.getAttribute('data-assign-all') || button.getAttribute('data-assign-none')); });
          assign(quest.lessons.filter(function (id) { return id in assigned && assigned[id] !== open; }), open);
        });
      });

      var publish = document.getElementById('publish-course');
      if (publish) {
        publish.addEventListener('click', function () {
          publish.disabled = true;
          Cloud.saveCourse(COURSE).then(function () {
            toast('Course content published to the class.');
            renderClass();
          }, function () {
            publish.disabled = false;
            toast('Could not publish the lessons.', 'bad');
          });
        });
      }

      document.getElementById('allow-form').addEventListener('submit', function (event) {
        event.preventDefault();
        var entries = document.getElementById('allow-box').value.split(/[\s,;]+/)
          .map(function (entry) { return entry.trim().toLowerCase(); })
          .filter(function (entry) { return entry !== ''; });
        var bad = entries.filter(function (entry) { return !/^[^@\s\/]+@[^@\s\/]+\.[^@\s\/]+$/.test(entry); });
        if (bad.length) { toast('Not an email address: ' + bad[0], 'bad'); return; }
        if (entries.length === 0) return;
        Cloud.addAllowed(entries).then(function () {
          toast(entries.length + ' added to the class list.');
          renderClass();
        }, function () { toast('Could not update the class list.', 'bad'); });
      });
      app.querySelectorAll('[data-remove]').forEach(function (button) {
        button.addEventListener('click', function () {
          var email = button.dataset.remove;
          if (!confirm('Remove ' + email + ' from the class list? Their saved progress is kept, but they can no longer sign in to it.')) return;
          Cloud.removeAllowed(email).then(renderClass, function () { toast('Could not update the class list.', 'bad'); });
        });
      });

      app.querySelectorAll('.linkbtn').forEach(function (button) {
        button.addEventListener('click', function () {
          var detail = document.getElementById('detail-' + button.dataset.row);
          detail.hidden = !detail.hidden;
          button.setAttribute('aria-expanded', String(!detail.hidden));
        });
      });
      var refresh = document.getElementById('class-refresh');
      if (refresh) refresh.addEventListener('click', renderClass);
    }, function () {
      app.innerHTML = '<p class="empty">Could not load the class. Check that the Firestore rules are published and that this account has a teacher document.</p>';
    });
  }

  // ---------- Hand-ins (teachers only): read each student's build activity and score it ----------

  function renderHandins() {
    document.title = 'Hand-ins · ' + SITE;
    app.className = 'map';
    if (!account || !isTeacher) {
      app.innerHTML = '<p class="empty">Scoring is for teacher accounts. <a href="#/">Back to the map</a></p>';
      return;
    }
    app.innerHTML = '<p class="empty">Loading the hand-ins…</p>';
    Promise.all([Cloud.listHandins(), Cloud.listScores(), Cloud.listStudents()]).then(function (results) {
      if (location.hash !== '#/handins') return;
      var handins = results[0];
      var scores = results[1];
      var names = {};
      results[2].forEach(function (record) { names[record.uid] = record.name || record.email || ''; });
      var builds = ORDER.map(function (id) { return COURSE.lessons[id]; }).filter(function (lesson) { return lesson.type === 'build'; });
      var waiting = 0;

      var html = '<section class="classview"><header><h1>Hand-ins</h1>' +
        '<a class="btn small" href="#/class">Class progress</a>' +
        '<button type="button" class="btn small" id="handins-refresh">Refresh</button></header>' +
        '<p class="muted">Work students have handed in for the Build it activities. Open one to read it and score it against its rubric. ' +
        'Students see the score and your comment straight away. The grading job sends the score to Canvas on its next run.</p>';
      if (!builds.length) html += '<p class="empty">This course has no Build it activities yet.</p>';

      builds.forEach(function (lesson) {
        var mine = handins.filter(function (h) { return h.activity === lesson.id; });
        mine.sort(function (a, b) {
          var sa = scores[a.uid + '__' + lesson.id], sb = scores[b.uid + '__' + lesson.id];
          var wa = !sa || (sa.handinT || 0) < a.t, wb = !sb || (sb.handinT || 0) < b.t;
          return wa !== wb ? (wa ? -1 : 1) : (names[a.uid] || '').localeCompare(names[b.uid] || '');
        });
        html += '<h2>' + esc(lesson.title) + ' <span class="muted">' + lesson.points + ' points · ' + esc(lesson.category) + '</span></h2>';
        if (!mine.length) { html += '<p class="empty">Nobody has handed this in yet.</p>'; return; }
        html += '<div class="tablewrap"><table><thead><tr><th scope="col">Student</th><th scope="col">Handed in</th>' +
          '<th scope="col" class="num">Checks passed</th><th scope="col">Score</th><th scope="col"></th></tr></thead><tbody>';
        mine.forEach(function (h) {
          var score = scores[h.uid + '__' + lesson.id];
          var needs = !score || (score.handinT || 0) < h.t;
          if (needs) waiting++;
          html += '<tr><th scope="row">' + esc(names[h.uid] || '(no name)') + '<span class="muted email">' + esc(h.email || '') + '</span></th>' +
            '<td>' + esc(fmtWhen(h.t)) + '</td>' +
            '<td class="num">' + (h.auto && h.auto.total ? h.auto.passed + ' / ' + h.auto.total : '–') + '</td>' +
            '<td>' + (score ? fmtPoints(score.total) + ' / ' + lesson.points + (needs ? ' <strong>handed in again</strong>' : '') : '<strong>Needs scoring</strong>') + '</td>' +
            '<td><button type="button" class="btn small' + (needs ? ' primary' : '') + '" data-score="' + escAttr(h.uid + '__' + lesson.id) + '">' + (score ? 'Open' : 'Score') + '</button></td></tr>';
        });
        html += '</tbody></table></div>';
      });
      html += '</section>';
      app.innerHTML = html.replace('<h1>Hand-ins</h1>', '<h1>Hand-ins</h1><span class="muted">' + waiting + ' waiting to be scored</span>');

      document.getElementById('handins-refresh').addEventListener('click', renderHandins);
      app.querySelectorAll('[data-score]').forEach(function (button) {
        button.addEventListener('click', function () {
          var key = button.dataset.score;
          var handin = handins.filter(function (h) { return h.uid + '__' + h.activity === key; })[0];
          openScoring(COURSE.lessons[handin.activity], handin, scores[key], names[handin.uid] || handin.email || '');
        });
      });
    }, function () {
      app.innerHTML = '<p class="empty">Could not load the hand-ins. Check that the newest Firestore rules are published (see ACCOUNTS.md).</p>';
    });
  }

  function openScoring(lesson, handin, score, studentName) {
    var fields = handin.fields || {};
    var html = '<h2>' + esc(lesson.title) + '</h2><p class="muted">' + esc(studentName) + ' · handed in ' + esc(fmtWhen(handin.t)) + '</p>';
    lesson.fields.forEach(function (field) {
      var value = String(fields[field.id] || '');
      html += '<h3>' + rich(field.label) + '</h3>' +
        (field.kind === 'code' ? '<pre class="code handin">' + C.highlight(value) + '</pre>'
          : '<pre class="handin' + (field.kind === 'output' ? ' code' : ' prose') + '">' + esc(value) + '</pre>');
    });
    var checks = buildChecks(lesson, fields);
    if (checks.length) html += '<h3>Automatic checks</h3>' + checksHtml(checks);

    html += '<h3>Score</h3><form id="score-form"><div class="tablewrap"><table><thead><tr><th scope="col">What earns the points</th>' +
      '<th scope="col" class="num">Earned</th><th scope="col" class="num">Out of</th></tr></thead><tbody>';
    lesson.rubric.forEach(function (row, index) {
      var had = score && score.rows && typeof score.rows[index] === 'number' ? score.rows[index] : '';
      html += '<tr><th scope="row"><label for="row-' + index + '">' + rich(row.text) + '</label></th>' +
        '<td class="num"><input type="number" class="rowscore" id="row-' + index + '" min="0" max="' + row.points + '" step="0.5" value="' + had + '" required></td>' +
        '<td class="num">' + fmtPoints(row.points) + '</td></tr>';
    });
    html += '</tbody><tfoot><tr><th scope="row">Total</th><td class="num" id="score-total">–</td><td class="num">' + lesson.points + '</td></tr></tfoot></table></div>' +
      '<label for="score-comment">Comment for the student (optional)</label>' +
      '<textarea id="score-comment" class="answerbox" rows="3">' + esc(score ? score.comment || '' : '') + '</textarea>' +
      '<div class="actions"><button class="btn primary">Save score</button>' +
      '<button type="button" class="btn" id="full-marks">Full marks</button>' +
      '<button type="button" class="btn ghost" data-close>Close</button></div></form>';
    openDialog(html);
    dialog.classList.add('wide');

    var inputs = Array.prototype.slice.call(dialog.querySelectorAll('.rowscore'));
    function rowValues() {
      return inputs.map(function (input, index) {
        var n = parseFloat(input.value);
        if (isNaN(n)) return null;
        return Math.max(0, Math.min(lesson.rubric[index].points, n));
      });
    }
    function showTotal() {
      var rows = rowValues();
      document.getElementById('score-total').textContent = rows.some(function (n) { return n === null; })
        ? '–' : fmtPoints(rows.reduce(function (a, b) { return a + b; }, 0));
    }
    inputs.forEach(function (input) { input.addEventListener('input', showTotal); });
    document.getElementById('full-marks').addEventListener('click', function () {
      inputs.forEach(function (input, index) { input.value = lesson.rubric[index].points; });
      showTotal();
    });
    document.getElementById('score-form').addEventListener('submit', function (event) {
      event.preventDefault();
      var rows = rowValues();
      if (rows.some(function (n) { return n === null; })) { toast('Give every row a score.', 'bad'); return; }
      var total = Math.round(rows.reduce(function (a, b) { return a + b; }, 0) * 100) / 100;
      Cloud.saveScore(handin.uid, lesson.id, {
        rows: rows, total: total, comment: document.getElementById('score-comment').value.trim(), handinT: handin.t
      }).then(function () {
        dialog.close();
        toast('Score saved.');
        renderHandins();
      }, function () { toast('Could not save the score.', 'bad'); });
    });
    showTotal();
  }

  // ---------- Routing ----------

  function route() {
    if (denied) { renderDenied(); return; }
    // The calendar does not need the course: it can be read before anything is published.
    if (location.hash === '#/calendar' && calendar) {
      run = null;
      renderCalendar();
      window.scrollTo(0, 0);
      return;
    }
    if (!COURSE) { renderGate(); return; }
    C = DEFAULT_CHECKER;
    var reading = location.hash.match(/^#\/read\/([\w-]+)$/);
    var readingModule = location.hash.match(/^#\/read-module\/([^\/]+)$/);
    if (reading || readingModule) {
      if (canRead()) {
        run = null;
        renderRead(reading ? 'lesson' : 'module', reading ? reading[1] : safeDecode(readingModule[1]), false);
        return;
      }
      // The read-through is the teacher's. Anyone else who types its address gets the normal view.
      location.replace(reading && COURSE.lessons[reading[1]] ? '#/lesson/' + reading[1] : '#/');
      return;
    }
    var match = location.hash.match(/^#\/lesson\/([\w-]+)$/);
    if (match) {
      renderLesson(match[1]);
    } else if (location.hash === '#/class') {
      run = null;
      renderClass();
    } else if (location.hash === '#/handins') {
      run = null;
      renderHandins();
    } else if (location.hash === '#/grades') {
      run = null;
      renderGrades();
      refreshGrades(false).then(function () { if (location.hash === '#/grades') renderGrades(); });
    } else {
      run = null;
      renderMap();
    }
    if (!match) window.scrollTo(0, 0);
  }

  // A picture that is not in the img folder yet becomes a placeholder saying what to capture.
  // Image errors do not bubble, so this listens on the way down.
  document.addEventListener('error', function (event) {
    var img = event.target;
    if (!img || img.tagName !== 'IMG' || !img.parentNode || !img.parentNode.classList.contains('shot')) return;
    var box = document.createElement('div');
    box.className = 'shot-todo';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', 'Picture not added yet: ' + img.getAttribute('alt'));
    box.innerHTML = '<strong>Picture to add: ' + esc(img.getAttribute('src').split('/').pop()) + '</strong>' +
      (img.dataset.todo ? '<span>' + rich(img.dataset.todo) + '</span>' : '');
    img.parentNode.replaceChild(box, img);
  }, true);

  window.addEventListener('hashchange', route);
  renderPlayer();
  renderFooter();
  renderAccount();
  route();
  Cloud.init(onAccount).catch(function () {
    toast('Could not reach the sign-in service. Progress is saved on this computer only.', 'bad');
  });
})();
