// DigiLib Mastery: the map, the lesson player and the progress tracking.
// Lesson content comes from js/lessons.js (generated), checking from js/checker.js.
(function () {
  'use strict';

  var C = window.Checker;
  // On the teacher's own computer the lessons come from js/lessons.js. On the public site that file
  // is not published, and the lessons are loaded from the account service after sign-in.
  var COURSE = window.COURSE || null;
  var localCourse = !!COURSE;
  var courseState = 'idle';   // idle, loading, ready, missing or error
  var Cloud = window.Cloud || { configured: false, init: function () { return Promise.resolve(); } };
  var STORAGE_KEY = 'digilib-mastery-v1';
  var storageKey = STORAGE_KEY;   // signed-in students get their own key, so shared computers do not mix progress
  var app = document.getElementById('app');

  // ---------- Game rules ----------

  var LEVELS = [
    [0, 'Rookie'], [200, 'Pit Crew'], [500, 'Code Cadet'], [1000, 'Line Writer'],
    [1800, 'Builder'], [3000, 'Driver'], [4500, 'Tuner'], [6500, 'Debugger'],
    [9000, 'Strategist'], [12000, 'Lead Programmer'], [16000, 'Drive Coach'], [21000, 'Digital GOAT']
  ];
  var CLEAN_TARGET = 0.9;   // share of typed steps that must be clean for the second star
  var BADGES = [
    { id: 'first-line', name: 'First Line', how: 'Finish your first typed step.' },
    { id: 'combo-10', name: 'On a Roll', how: '10 clean steps in a row.' },
    { id: 'combo-25', name: 'Locked In', how: '25 clean steps in a row.' },
    { id: 'lines-100', name: '100 Lines', how: 'Type 100 lines of code.' },
    { id: 'lines-500', name: '500 Lines', how: 'Type 500 lines of code.' },
    { id: 'lines-1000', name: '1,000 Lines', how: 'Type 1,000 lines of code.' },
    { id: 'memory', name: 'From Memory', how: 'Earn three stars on a lesson.' }
  ];
  var BASE_BADGES = BADGES.slice();
  var ORDER = [];

  function setCourse(course) {
    COURSE = course;
    BADGES = BASE_BADGES.slice();
    ORDER = [];
    if (!course) return;
    course.quests.forEach(function (quest) {
      if (quest.soon) return;
      // A student is sent only the lessons that are assigned. The rest are counted, not shown.
      var all = quest.lessons;
      quest.lessons = all.filter(function (id) { return !!course.lessons[id]; });
      quest.waiting = all.length - quest.lessons.length;
      BADGES.push({ id: 'quest:' + quest.id, name: quest.title, how: 'Finish every lesson in this quest.' });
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

  function escAttr(s) {
    return esc(s).replace(/"/g, '&quot;');
  }

  // Explanations allow `code` and **bold** only.
  function rich(text) {
    return esc(text)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  }

  // A picture from the img folder. If the file is not there yet, the page shows a placeholder that
  // says what to capture (see the 'error' listener near the end of this file). A plain <img> is
  // used so that animated GIF and SVG files play.
  function pictureHtml(block) {
    return '<figure class="shot"><img src="' + escAttr(block.src) + '" alt="' + escAttr(block.alt) + '"' +
      ' data-todo="' + escAttr(block.todo || '') + '">' +
      '<figcaption>' + rich(block.alt) + '</figcaption></figure>';
  }

  function picturesHtml(list) {
    return (list || []).map(pictureHtml).join('');
  }

  // Step through code one line at a time and watch the variables change. Every state is drawn
  // up front and one click handler for the whole page shows the right one.
  function traceHtml(block) {
    var steps = block.steps;
    var lines = steps.map(function (step, i) {
      return '<span class="trace-line" data-line="' + i + '">' + C.highlight(step.code) + '</span>';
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
        (rows ? '<table class="trace-vars"><thead><tr><th scope="col">Name</th><th scope="col">Value</th></tr></thead><tbody>' + rows + '</tbody></table>'
          : '<p class="muted">No variables yet.</p>') +
        (step.note ? '<p class="trace-note">' + rich(step.note) + '</p>' : '') + '</div>';
    }).join('');
    return '<div class="trace" data-at="-1" data-steps="' + steps.length + '">' +
      '<div class="trace-main"><pre class="code trace-code">' + lines + '</pre>' +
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

  function starsHtml(count) {
    var out = '<span class="stars" role="img" aria-label="' + count + ' of 3 stars">';
    for (var i = 1; i <= 3; i++) out += '<span class="' + (i <= count ? 'on' : 'off') + '">★</span>';
    return out + '</span>';
  }

  function repoChip(repo) {
    return repo ? '<span class="chip chip-' + repo.toLowerCase() + '">' + esc(repo) + '</span>' : '';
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

  function renderFooter() {
    var bits = Object.keys((COURSE && COURSE.sources) || {}).filter(function (repo) { return COURSE.sources[repo]; })
      .map(function (repo) { return esc(repo) + ' <code>' + esc(COURSE.sources[repo]) + '</code>'; });
    document.getElementById('footer').innerHTML =
      (bits.length ? 'Lessons match ' + bits.join(' and ') + '. ' : '') +
      (account ? 'Progress is saved to your account (' + esc(account.email) + ').'
        : 'Progress is saved in this browser on this computer.' + (Cloud.configured ? ' Sign in to save it to your account.' : ''));
  }

  // ---------- Map ----------

  function renderMap() {
    document.title = 'DigiLib Mastery';
    var totalStars = 0;
    var doneCount = 0;
    ORDER.forEach(function (id) {
      var p = peekProgress(id);
      totalStars += p.stars;
      if (p.done) doneCount++;
    });

    var html = (canRead() && ORDER.length ? '<p class="read-entry"><a class="btn small" href="#/read/' + ORDER[0] + '">Teacher: read the lessons straight through</a></p>' : '') + '<section class="hero">';
    if (!state.name) {
      html += '<form class="namebox" id="name-form"><label for="name-input">What is your name?</label>' +
        '<div class="row"><input id="name-input" autocomplete="name" maxlength="40" required>' +
        '<button class="btn primary">Start</button></div>' +
        '<p class="muted">It goes on the progress report you hand in.</p></form>';
    } else {
      html += '<h1>' + esc(state.name) + '</h1>';
    }
    html += '<dl class="stats">' +
      '<div><dt>Lessons</dt><dd>' + doneCount + '<span class="muted"> / ' + ORDER.length + '</span></dd></div>' +
      '<div><dt>Stars</dt><dd>' + totalStars + '<span class="muted"> / ' + ORDER.length * 3 + '</span></dd></div>' +
      '<div><dt>Lines typed</dt><dd>' + state.lines.toLocaleString() + '</dd></div>' +
      '<div><dt>Best combo</dt><dd>' + state.bestCombo + '</dd></div>' +
      '</dl></section>';

    html += '<section class="howto"><h2>How it works</h2><ol>' +
      '<li>Read what the next line does, then type it in the box. Mistakes are flagged as you type.</li>' +
      '<li>When a step is right it is added to the file on the right. Put the same lines in IntelliJ, by typing along or with the copy button.</li>' +
      '<li>Stars: one for finishing a lesson, two for ' + Math.round(CLEAN_TARGET * 100) + '% clean steps, three for doing that in Memory mode, where the code hides once you start typing.</li>' +
      '<li>Lessons are listed in build order, and <strong>Next up</strong> marks where you are. You can jump to any lesson, but your project only builds once the lessons before it are done.</li>' +
      '</ol></section>';

    html += '<section class="badges"><h2>Badges</h2><ul>';
    BADGES.forEach(function (badge) {
      var earned = state.badges[badge.id];
      html += '<li class="' + (earned ? 'earned' : '') + '" title="' + escAttr(badge.how) + '">' +
        '<span class="medal" aria-hidden="true">' + (earned ? '★' : '☆') + '</span>' + esc(badge.name) +
        '<span class="visually-hidden">' + (earned ? ' (earned)' : ' (not yet earned)') + '</span></li>';
    });
    html += '</ul></section>';

    var questNumber = 0;
    var upNext = nextUp();
    COURSE.quests.forEach(function (quest) {
      if (quest.soon) return;
      questNumber++;
      var finished = quest.lessons.filter(function (id) { return peekProgress(id).done; }).length;
      html += '<section class="quest"><header><h2><span class="qnum">' + questNumber + '</span>' + esc(quest.title) + '</h2>' +
        repoChip(quest.repo) + '<span class="qcount">' + finished + ' / ' + quest.lessons.length + '</span></header>' +
        '<p class="blurb">' + esc(quest.blurb) + '</p>' +
        (quest.waiting ? '<p class="muted">' + (quest.lessons.length ? quest.waiting + ' more ' + (quest.waiting === 1 ? 'lesson has' : 'lessons have') + ' not been assigned yet.' : 'Nothing in this quest has been assigned yet.') + '</p>' : '') +
        '<div class="cards">';
      quest.lessons.forEach(function (id) {
        var lesson = COURSE.lessons[id];
        var p = peekProgress(id);
        var pct = p.done ? 100 : Math.round(100 * p.step / lesson.steps.length);
        var fileName = lesson.path.split('/').pop();
        var status = p.done ? 'done' : (p.step > 0 ? 'started' : (id === upNext ? 'next' : 'ready'));
        var inner =
          '<span class="card-top">' + repoChip(lesson.repo) + '<span class="cardfile">' + esc(fileName) +
          (lesson.parts > 1 ? ' · part ' + lesson.part + ' of ' + lesson.parts : '') + '</span></span>' +
          '<span class="card-title">' + esc(lesson.title) + '</span>' +
          '<span class="card-bottom">' + starsHtml(p.stars) +
          '<span class="muted">' + (id === upNext && !p.done ? '<strong class="nexttag">Next up</strong> · ' : '') + lesson.steps.length + ' steps</span></span>' +
          '<span class="bar"><span style="width:' + pct + '%"></span></span>';
        html += '<a class="card ' + status + '" href="#/lesson/' + id + '">' + inner + '</a>';
      });
      html += '</div></section>';
    });

    var soon = COURSE.quests.filter(function (quest) { return quest.soon; });
    if (soon.length) {
      html += '<section class="quest soon"><header><h2>Coming as DigiLib grows</h2></header><ul class="soonlist">';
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

  // ---------- Lesson player ----------

  var run = null;   // what is on screen right now: { lesson, missedThisStep, peeked, lastRange }

  function renderLesson(id) {
    var lesson = COURSE.lessons[id];
    if (!lesson) { location.hash = '#/'; return; }
    if (!run || run.lesson !== lesson) run = { lesson: lesson, missedThisStep: false, peeked: false, lastRange: null, runXp: 0 };
    document.title = lesson.title + ' · DigiLib Mastery';

    var p = progress(id);
    var total = lesson.steps.length;
    var atEnd = p.step >= total;
    var pct = Math.round(100 * Math.min(p.step, total) / total);

    app.className = 'lesson';
    app.innerHTML =
      '<div class="lesson-head">' +
        '<a class="back" href="#/">← Map</a>' +
        '<div class="lesson-title"><h1>' + esc(lesson.title) + '</h1>' +
          '<span class="muted">' + (atEnd ? 'Finished' : 'Step ' + (p.step + 1) + ' of ' + total) + '</span></div>' +
        (canRead() ? '<a class="btn small" href="#/read/' + id + '">Read it all</a>' : '') +
        '<div class="mode" role="group" aria-label="Mode">' +
          '<button type="button" data-mode="guided" class="' + (p.mode === 'guided' ? 'on' : '') + '" title="The code stays on screen while you type.">Guided</button>' +
          '<button type="button" data-mode="memory" class="' + (p.mode === 'memory' ? 'on' : '') + '" title="The code hides when you start typing. Needed for three stars.">Memory</button>' +
        '</div>' +
        '<div class="combo' + (state.combo >= 3 ? ' hot' : '') + '" title="Clean steps in a row">Combo <strong>' + state.combo + '</strong></div>' +
      '</div>' +
      '<div class="progressbar"><span style="width:' + pct + '%"></span></div>' +
      '<div class="lesson-body"><section class="stepcard" id="stepcard"></section>' +
      '<aside class="filepanel" id="filepanel"></aside></div>';

    app.querySelectorAll('.mode button').forEach(function (button) {
      button.addEventListener('click', function () { changeMode(lesson, button.dataset.mode); });
    });

    renderFilePanel(lesson, p);
    if (atEnd) renderFinished(lesson, p);
    else renderStep(lesson, p);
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
    p.step = 0;
    p.missed = [];
    p.mode = mode;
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
      var highlighted = C.highlight(lines.join('\n')).split('\n');
      body = '<pre class="code file" id="filecode">' + highlighted.map(function (lineHtml, index) {
        var fresh = index >= freshFrom && index < freshTo;
        return '<span class="line' + (fresh ? ' fresh' : '') + '">' + (lineHtml || ' ') + '</span>';
      }).join('') + '</pre>';
    }

    panel.innerHTML =
      '<header><div class="filepath">' + repoChip(lesson.repo) +
        '<span class="path" title="' + escAttr(lesson.path) + '">' + esc(lesson.path) + '</span></div>' +
        '<div class="row">' +
          '<button type="button" class="btn small" id="copy-new"' + (range ? '' : ' disabled') + '>Copy new lines</button>' +
          '<button type="button" class="btn small ghost" id="copy-all"' + (lines.length ? '' : ' disabled') + '>Copy file so far</button>' +
        '</div></header>' + body +
      '<p class="panel-note">This is what your file in IntelliJ should look like so far. New lines are highlighted.</p>';

    document.getElementById('copy-new').addEventListener('click', function () {
      copyText(file.lines.slice(range[0], range[1]).join('\n') + '\n', 'New lines copied. Paste them into IntelliJ.');
    });
    document.getElementById('copy-all').addEventListener('click', function () {
      copyText(lines.join('\n') + '\n', 'File so far copied.');
    });

    var code = document.getElementById('filecode');
    if (code) {
      var fresh = code.querySelector('.fresh');
      if (fresh) code.scrollTop = Math.max(0, fresh.offsetTop - code.clientHeight / 2);
      else code.scrollTop = code.scrollHeight;
    }
  }

  function introHtml(lesson) {
    var where = lesson.part === 1
      ? 'In IntelliJ, open the <strong>' + esc(lesson.repo) + '</strong> project and create or open <code>' + esc(lesson.path) + '</code>.'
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

  // ---------- Read-through: the whole lesson on one page, for the teacher ----------

  // Only the teacher, or anyone running the site from their own computer, can read a lesson
  // straight through. Students work through it step by step.
  function canRead() { return localCourse || realTeacher; }

  function answerHtml(block) {
    var html = '<section class="ask read-ask"><div class="ask-kind">' +
      (block.options ? 'Question' : block.accept ? 'Type the answer' : block.order ? 'Put in order' : 'Match them up') + '</div>' +
      '<p class="ask-q">' + rich(block.q) + '</p>';
    if (block.options) {
      html += '<ul class="read-list">' + block.options.map(function (option, at) {
        return '<li class="' + (at === block.answer ? 'right' : '') + '">' + (at === block.answer ? '✓ ' : '') + rich(option) + '</li>';
      }).join('') + '</ul>';
    } else if (block.accept) {
      html += '<p>Accepted: ' + block.accept.map(function (answer) { return '<code>' + esc(answer.text) + '</code>'; }).join(' or ') + '</p>';
    } else if (block.order) {
      html += '<ol class="read-list">' + block.order.map(function (item) { return '<li>' + rich(item) + '</li>'; }).join('') + '</ol>';
    } else {
      html += '<table class="pieces"><tbody>' + block.pairs.map(function (pair) {
        return '<tr><th scope="row">' + rich(pair[0]) + '</th><td>' + rich(pair[1]) + '</td></tr>';
      }).join('') + '</tbody></table>';
    }
    return html + (block.explain ? '<p class="muted">' + rich(block.explain) + '</p>' : '') + '</section>';
  }

  function renderRead(id) {
    var lesson = COURSE.lessons[id];
    if (!lesson) { location.hash = '#/'; return; }
    document.title = 'Read: ' + lesson.title + ' · DigiLib Mastery';
    var at = ORDER.indexOf(id);
    var before = at > 0 ? ORDER[at - 1] : null;
    var after = at >= 0 && at < ORDER.length - 1 ? ORDER[at + 1] : null;
    var nav = '<nav class="read-nav">' +
      (before ? '<a class="btn small" href="#/read/' + before + '">← ' + esc(COURSE.lessons[before].title) + '</a>' : '<span></span>') +
      '<select id="read-pick" aria-label="Choose a lesson">' + ORDER.map(function (other, n) {
        return '<option value="' + other + '"' + (other === id ? ' selected' : '') + '>' + (n + 1) + '. ' + esc(COURSE.lessons[other].title) + '</option>';
      }).join('') + '</select>' +
      (after ? '<a class="btn small" href="#/read/' + after + '">' + esc(COURSE.lessons[after].title) + ' →</a>' : '<span></span>') + '</nav>';

    var html = '<div class="lesson-head"><a class="back" href="#/">← Map</a>' +
      '<div class="lesson-title"><h1>' + esc(lesson.title) + '</h1><span class="muted">Read-through · ' + lesson.steps.length + ' steps · ' +
      esc(lesson.path) + '</span></div><a class="btn small" href="#/lesson/' + id + '">Open as a student</a></div>' + nav +
      (lesson.intro ? '<div class="intro"><p>' + rich(lesson.intro) + '</p></div>' : '');

    lesson.steps.forEach(function (step, n) {
      var own = step.recall || '';
      var kind = step.kind === 'concept' ? 'New idea' : step.kind === 'check' ? 'Checkpoint' : step.kind === 'given' ? 'Copy this in'
        : own === 'recall' ? 'Write this yourself' : own === 'apply' ? 'Use what you know' : 'Type this';
      html += '<section class="stepcard read-step" id="step-' + (n + 1) + '"><div class="kind kind-' +
        (step.kind === 'concept' ? 'concept' : step.kind === 'check' ? 'check' : step.kind === 'given' ? 'given' : 'type') + '">Step ' + (n + 1) + ' · ' + kind + '</div>';
      if (step.kind === 'concept') {
        html += '<article class="concept"><h2>' + rich(step.title) + '</h2>' + step.blocks.map(function (block) {
          if (block.t === 'p') return '<p>' + rich(block.text) + '</p>';
          if (block.t === 'img') return pictureHtml(block);
          if (block.t === 'code') return '<pre class="code sample">' + C.highlight(block.code) + '</pre>';
          if (block.t === 'trace') return traceHtml(block);
          if (block.t === 'ask') return answerHtml(block);
          return '';
        }).join('') + '</article>';
      } else {
        html += '<p class="explain">' + rich(step.explain) + '</p>';
        if (step.rows && step.rows.length) {
          html += '<table class="pieces"><thead><tr><th scope="col">Piece</th><th scope="col">What it means</th></tr></thead><tbody>' +
            step.rows.map(function (row) { return '<tr><th scope="row">' + rich(row[0]) + '</th><td>' + rich(row[1]) + '</td></tr>'; }).join('') +
            '</tbody></table>';
        }
        html += picturesHtml(step.imgs);
        if (step.kind !== 'check') html += '<pre class="code target">' + C.highlight(stepCode(lesson, step)) + '</pre>';
        if (step.hint) html += '<p class="hint"><strong>Hint:</strong> ' + rich(step.hint) + '</p>';
      }
      html += '</section>';
    });

    app.className = 'lesson reading';
    app.innerHTML = html + nav;
    Array.prototype.forEach.call(app.querySelectorAll('#read-pick'), function (pick) {
      pick.addEventListener('change', function () { location.hash = '#/read/' + pick.value; });
    });
    window.scrollTo(0, 0);
  }

  function renderStep(lesson, p) {
    var step = lesson.steps[p.step];
    var card = document.getElementById('stepcard');
    var html = p.step === 0 ? introHtml(lesson) : '';
    if (step.kind === 'concept') { renderConcept(lesson, step, html); return; }
    html += '<p class="explain">' + rich(step.explain) + '</p>';

    if (step.kind === 'check') {
      html += '<div class="actions"><button type="button" class="btn primary" id="next">Done, keep going</button></div>';
      card.innerHTML = '<div class="kind kind-check">Checkpoint</div>' + html;
      bindNext(lesson, step);
      return;
    }

    if (step.rows && step.rows.length) {
      html += '<table class="pieces"><thead><tr><th scope="col">Piece</th><th scope="col">What it means</th></tr></thead><tbody>' +
        step.rows.map(function (row) { return '<tr><th scope="row">' + rich(row[0]) + '</th><td>' + rich(row[1]) + '</td></tr>'; }).join('') +
        '</tbody></table>';
    }
    html += picturesHtml(step.imgs);
    var code = stepCode(lesson, step);
    if (step.kind === 'given') {
      html += '<pre class="code target">' + C.highlight(code) + '</pre>' +
        '<div class="actions"><button type="button" class="btn primary" id="next">I have added it, next</button>' +
        '<button type="button" class="btn" id="copy-given">Copy</button></div>';
      card.innerHTML = '<div class="kind kind-given">Copy this in</div>' + html;
      document.getElementById('copy-given').addEventListener('click', function () {
        var file = COURSE.files[lesson.fileId];
        copyText(file.lines.slice(step.from, step.to).join('\n') + '\n', 'Copied. Paste it into IntelliJ.');
      });
      bindNext(lesson, step);
      return;
    }

    var memory = p.mode === 'memory';
    // A recall or apply step never shows its code unless the student asks. It is something they
    // have typed before (recall) or an idea they have met, used in a new place (apply).
    var own = step.recall || '';
    html +=
      '<div class="targetwrap' + (!run.peeked ? ' hidden' : '') + '" id="targetwrap"><pre class="code target" id="target">' + C.highlight(code) + '</pre>' +
        '<div class="veil"><span>' + (own === 'recall' ? 'You have written this before. Write it from the description.'
          : own === 'apply' ? 'You know the idea. Work out the code from the description.' : memory ? 'Hidden. Type it from memory.' : 'Work it out from the description, then type it.') + '</span>' +
        '<button type="button" class="btn small" id="peek">' + (own ? 'Show the code' : 'Peek') + '</button></div></div>' +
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
      (memory ? '' : '<p class="tip muted">Spacing and line breaks do not matter here. IntelliJ can tidy them (Reformat Code).</p>');
    card.innerHTML = '<div class="kind kind-type">' + (own === 'recall' ? 'Write this yourself' : own === 'apply' ? 'Use what you know' : 'Type this') +
      (memory && !own ? ' · Memory mode' : '') + '</div>' + html;
    bindTyping(lesson, step, code, memory, !!own);
  }

  // ---------- Concept steps: an idea taught with text, pictures, samples and questions ----------

  var ASK_TRIES = 2;   // wrong tries on a question before its answer is shown

  function normalizeAnswer(text) {
    return String(text).replace(/\s+/g, '');
  }

  function typedRight(block, value) {
    var typed = normalizeAnswer(value);
    return block.accept.some(function (answer) {
      var want = normalizeAnswer(answer.text);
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

  function blocksHtml(blocks) {
    var asks = 0;
    return blocks.map(function (block) {
      if (block.t === 'p') return '<p>' + rich(block.text) + '</p>';
      if (block.t === 'img') return pictureHtml(block);
      if (block.t === 'code') return '<pre class="code sample">' + C.highlight(block.code) + '</pre>';
      if (block.t === 'trace') return traceHtml(block);
      if (block.t === 'ask') return askHtml(block, asks++);
      return '';
    }).join('');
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
    next.addEventListener('click', function () { finishStep(lesson, step, { typed: false }); });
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

  function bindNext(lesson, step) {
    var button = document.getElementById('next');
    button.addEventListener('click', function () { finishStep(lesson, step, { typed: false }); });
    button.focus();
  }

  function bindTyping(lesson, step, code, memory, own) {
    var expected = C.tokenize(code);
    var expectedLines = code.split('\n').length;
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
      mirror.innerHTML = C.highlight(input.value, result.errorAt) + '​';
      editor.classList.toggle('bad', result.status === 'error');
      editor.classList.toggle('good', result.status === 'complete');
      wrap.classList.toggle('hidden', !run.peeked);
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

    function insertAtCursor(text) {
      var start = input.selectionStart;
      input.value = input.value.slice(0, start) + text + input.value.slice(input.selectionEnd);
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
      if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        insertAtCursor('    ');
        return;
      }
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      var result = C.check(expected, input.value);
      var typedLines = input.value.split('\n').length;
      var canContinue = result.status === 'partial' && result.matched > 0 && typedLines < expectedLines;
      if (event.shiftKey || canContinue) {
        // A multi-line step: Enter moves to the next line, keeping the indentation.
        var before = input.value.slice(0, input.selectionStart);
        var indent = before.slice(before.lastIndexOf('\n') + 1).match(/^[ \t]*/)[0];
        insertAtCursor('\n' + indent);
        return;
      }
      submit();
    });

    document.getElementById('check').addEventListener('click', function () { submit(); input.focus(); });
    document.getElementById('fill').addEventListener('click', function () {
      finishStep(lesson, step, { typed: true, clean: false, filled: true, code: code });
    });
    document.getElementById('peek').addEventListener('click', function () {
      run.peeked = true;
      // Peeking is free on an ordinary step. It counts against a recall, apply or memory step.
      if (own || memory) run.missedThisStep = true;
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

  function finishStep(lesson, step, outcome) {
    var p = progress(lesson.id);
    var index = p.step;
    var memory = p.mode === 'memory';
    var xp = 0;

    if (outcome.typed) {
      var lines = typedLineCount(outcome.code);
      if (!outcome.filled) {
        xp = 10 * Math.min(lines, 4);
        if (outcome.clean) xp = Math.round(xp * 1.5);
        if (memory) xp = Math.round(xp * 1.5);
        state.lines += lines;
      }
      if (outcome.clean) {
        state.combo++;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
      } else {
        state.combo = 0;
        if (p.missed.indexOf(index) === -1) p.missed.push(index);
      }
    } else {
      xp = step.kind === 'check' ? 5 : 3;
    }

    // XP is paid once per step per mode, so replaying a lesson cannot farm it.
    if (index >= p.earned[p.mode]) p.earned[p.mode] = index + 1;
    else xp = 0;

    addXp(xp);
    run.runXp += xp;
    if (xp > 0 && outcome.typed) toast('+' + xp + ' XP' + (outcome.clean && state.combo >= 3 ? ' · combo ' + state.combo : ''));

    if (outcome.typed && !outcome.filled) awardBadge('first-line');
    if (state.combo >= 10) awardBadge('combo-10');
    if (state.combo >= 25) awardBadge('combo-25');
    if (state.lines >= 100) awardBadge('lines-100');
    if (state.lines >= 500) awardBadge('lines-500');
    if (state.lines >= 1000) awardBadge('lines-1000');

    p.step = index + 1;
    p.t = Date.now();
    run.missedThisStep = false;
    run.peeked = false;
    run.lastRange = step.to > step.from ? [step.from, step.to] : run.lastRange;

    if (p.step >= lesson.steps.length) completeLesson(lesson, p);
    save();
    renderPlayer();
    renderLesson(lesson.id);
  }

  function cleanShare(lesson, p) {
    var typed = lesson.steps.filter(function (s) { return s.kind === 'type'; }).length;
    return typed === 0 ? 1 : 1 - p.missed.length / typed;
  }

  function completeLesson(lesson, p) {
    var clean = cleanShare(lesson, p);
    var stars = 1;
    if (clean >= CLEAN_TARGET) stars = p.mode === 'memory' ? 3 : 2;
    run.finishedStars = stars;
    run.finishedClean = clean;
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
    var clean = run.finishedClean === undefined ? cleanShare(lesson, p) : run.finishedClean;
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
      '<p>Check that your file in IntelliJ matches the panel on the right before moving on.</p>' +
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
      'DigiLib Mastery progress report',
      'Name: ' + (state.name || '(not set)'),
      'Date: ' + today(),
      'Level ' + info.number + ' (' + info.name + '), ' + state.xp + ' XP, ' + state.lines + ' lines typed, best combo ' + state.bestCombo,
      ''
    ];
    COURSE.quests.forEach(function (quest) {
      if (quest.soon) return;
      var done = quest.lessons.filter(function (id) { return peekProgress(id).done; }).length;
      lines.push(quest.title + ': ' + done + '/' + quest.lessons.length + ' lessons');
      quest.lessons.forEach(function (id) {
        var p = peekProgress(id);
        var lesson = COURSE.lessons[id];
        var status = p.done ? p.stars + '/3 stars' : (p.step > 0 ? 'step ' + p.step + ' of ' + lesson.steps.length : 'not started');
        lines.push('  ' + lesson.title + ': ' + status);
      });
    });
    var badges = BADGES.filter(function (b) { return state.badges[b.id]; }).map(function (b) { return b.name; });
    lines.push('', 'Badges: ' + (badges.length ? badges.join(', ') : 'none yet'));
    var body = lines.join('\n');
    return body + '\nCheck code: ' + checksum(body + '|829');
  }

  var dialog = document.getElementById('dialog');

  function openDialog(html) {
    dialog.innerHTML = html;
    dialog.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () { dialog.close(); });
    });
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function openReport() {
    if (!COURSE) { toast('Sign in first.'); return; }
    var report = buildReport();
    openDialog('<h2>Progress report</h2><p class="muted">Copy this and hand it in.</p>' +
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
        toast('That is not a DigiLib Mastery save.', 'bad');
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
      stars += p.stars;
    });
    return {
      name: state.name || account.name, email: account.email,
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
    document.title = 'DigiLib Mastery';
    app.className = 'map';
    var body;
    if (!Cloud.configured) {
      body = '<h1>No lessons found</h1><p>Run <code>node tools/build-lessons.mjs</code> to create <code>js/lessons.js</code>.</p>';
    } else if (!account) {
      body = '<h1>Sign in to start</h1><p>The lessons are for FRC 829 students. Sign in with the Google account your teacher has on the class list.</p>' +
        '<div class="actions"><button type="button" class="btn primary" id="gate-in">Sign in with Google</button></div>';
    } else if (courseState === 'missing') {
      body = '<h1>No lessons published yet</h1><p>' + (isTeacher
        ? 'Publish them from the computer that has the lesson files: <code>node tools/publish.mjs digilib-mastery</code>.'
        : 'Your teacher has not published the lessons yet. Check back soon.') + '</p>';
    } else if (courseState === 'error') {
      body = '<h1>Could not load the lessons</h1><p>Check the internet connection and reload the page.</p>';
    } else {
      body = '<p class="muted">Loading the lessons…</p>';
    }
    app.innerHTML = '<section class="denied">' + body + '</section>';
    var button = document.getElementById('gate-in');
    if (button) button.addEventListener('click', function () { document.getElementById('account').click(); });
  }

  // Shown instead of the site to a signed-in account that is not on the class list.
  function renderDenied() {
    document.title = 'DigiLib Mastery';
    app.className = 'map';
    app.innerHTML = '<section class="denied"><h1>This account is not on the class list</h1>' +
      '<p>You are signed in as <strong>' + esc(account.email) + '</strong>. ' +
      'If you have a school account, sign out and use that one. Otherwise ask your teacher to add this email.</p>' +
      '<p class="muted">Account ID: <code>' + esc(account.uid) + '</code></p>' +
      '<div class="actions"><button type="button" class="btn primary" id="denied-out">Sign out</button></div></section>';
    document.getElementById('denied-out').addEventListener('click', function () { Cloud.signOut(); });
  }

  // ---------- Class view (teachers only) ----------

  function renderClass() {
    document.title = 'Class · DigiLib Mastery';
    app.className = 'map';
    if (!account || !isTeacher) {
      app.innerHTML = '<p class="empty">The class view is for teacher accounts. ' +
        (account ? 'This account is not set up as a teacher.' : 'Sign in first.') + ' <a href="#/">Back to the map</a></p>';
      return;
    }
    app.innerHTML = '<p class="empty">Loading the class…</p>';
    Promise.all([Cloud.listStudents(), Cloud.listAllowed(), Cloud.loadCourseMeta(), Cloud.listAssigned()]).then(function (results) {
      if (location.hash !== '#/class') return;
      var records = results[0];
      var classList = results[1].sort();
      records.sort(function (a, b) { return (a.name || '').localeCompare(b.name || ''); });
      var quests = COURSE.quests.filter(function (quest) { return !quest.soon; });

      var html = '<section class="classview"><header><h1>Class progress</h1>' +
        '<span class="muted">' + records.length + ' student' + (records.length === 1 ? '' : 's') + '</span>' +
        '<button type="button" class="btn small" id="class-refresh">Refresh</button></header>' +
        '<div class="tablewrap"><table><thead><tr><th scope="col">Student</th><th scope="col">Level</th>' +
        '<th scope="col" class="num">XP</th><th scope="col" class="num">Lessons</th><th scope="col" class="num">Stars</th>';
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
          '<td class="num">' + (record.stars || 0) + ' / ' + ORDER.length * 3 + '</td>';
        quests.forEach(function (quest) {
          var done = quest.lessons.filter(function (id) { return lessons[id] && lessons[id].done; }).length;
          html += '<td class="num' + (done === quest.lessons.length ? ' full' : '') + '">' + done + '/' + quest.lessons.length + '</td>';
        });
        html += '<td class="num">' + (record.lines || 0).toLocaleString() + '</td>' +
          '<td>' + (seen ? esc(seen.toLocaleDateString() + ' ' + seen.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) : '') + '</td></tr>';

        html += '<tr class="detail" id="detail-' + row + '" hidden><td colspan="' + (7 + quests.length) + '">';
        quests.forEach(function (quest) {
          html += '<h3>' + esc(quest.title) + '</h3><ul>';
          quest.lessons.forEach(function (id) {
            var p = lessons[id];
            var lesson = COURSE.lessons[id];
            var status = !p ? '<span class="muted">not started</span>'
              : p.done ? starsHtml(p.stars || 0)
              : '<span class="muted">step ' + p.step + ' of ' + lesson.steps.length + '</span>';
            html += '<li>' + esc(lesson.title) + ' ' + status + '</li>';
          });
          html += '</ul>';
        });
        html += '</td></tr>';
      });
      html += '</tbody></table></div>' +
        '<p class="muted">Q1 to Q' + quests.length + ' are the quests in map order: ' +
        quests.map(function (quest, index) { return 'Q' + (index + 1) + ' ' + esc(quest.title); }).join(', ') +
        '. Select a name for the lesson-by-lesson view.</p></section>';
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

      function sourcesText(sources) {
        var bits = Object.keys(sources || {}).filter(function (repo) { return sources[repo]; })
          .map(function (repo) { return esc(repo) + ' <code>' + esc(sources[repo]) + '</code>'; });
        return bits.length ? bits.join(' and ') : 'unknown commits';
      }
      var published = results[2];
      html += '<section class="classlist"><h2>Lessons</h2><p>' + (published
        ? 'Students currently get the lessons built from ' + sourcesText(published.sources) +
          ', published ' + esc(new Date(published.publishedAt).toLocaleString()) + '.'
        : 'No lessons are published yet, so students see an empty site.') + '</p>';
      if (localCourse) {
        html += '<p>This computer has the lessons built from ' + sourcesText(COURSE.sources) + '.</p>' +
          '<div class="actions"><button type="button" class="btn primary" id="publish-course">Publish lessons to the class</button></div>';
      } else {
        html += '<p class="muted">To publish new lessons, run <code>node tools/publish.mjs digilib-mastery</code> on the computer that has the lesson files.</p>';
      }
      html += '</section>';

      // The teacher chooses when each lesson reaches the class.
      var assigned = results[3];
      html += '<section class="classlist assign"><h2>Assign work</h2>' +
        '<p>Students see only what is ticked here. A change is saved as soon as you make it, and students get it the next time they load the page. Taking a lesson back hides it but keeps any work already done on it.</p>';
      COURSE.quests.forEach(function (quest) {
        if (quest.soon) return;
        var known = quest.lessons.filter(function (id) { return id in assigned; });
        var on = known.filter(function (id) { return assigned[id]; }).length;
        html += '<details' + (on > 0 && on < known.length ? ' open' : '') + '><summary><strong>' + esc(quest.title) + '</strong> ' +
          '<span class="muted">' + on + ' of ' + known.length + ' assigned</span></summary>';
        if (!known.length) {
          html += '<p class="muted">Nothing in this quest is published yet.</p>';
        } else {
          html += '<div class="actions"><button type="button" class="btn small" data-assign-all="' + escAttr(quest.id) + '">Assign all</button>' +
            '<button type="button" class="btn small ghost" data-assign-none="' + escAttr(quest.id) + '">Take all back</button></div><ul>';
          known.forEach(function (id) {
            html += '<li><label><input type="checkbox" data-assign="' + escAttr(id) + '"' + (assigned[id] ? ' checked' : '') + '> ' +
              esc(COURSE.lessons[id].title) + '</label></li>';
          });
          html += '</ul>';
        }
        if (known.length < quest.lessons.length) html += '<p class="muted">' + (quest.lessons.length - known.length) + ' built on this computer but not published yet.</p>';
        html += '</details>';
      });
      html += '</section>';
      app.innerHTML = html;

      function assign(ids, open) {
        if (!ids.length) return;
        var after = Object.assign({}, assigned);
        ids.forEach(function (id) { after[id] = open; });
        // A file goes to students while any of its lessons is assigned.
        var fileOpen = {};
        ids.forEach(function (id) {
          var fileId = COURSE.lessons[id].fileId;
          fileOpen[fileId] = Object.keys(after).some(function (other) {
            return after[other] && COURSE.lessons[other] && COURSE.lessons[other].fileId === fileId;
          });
        });
        Cloud.setAssigned(ids, open, fileOpen).then(function () {
          toast(open ? (ids.length === 1 ? 'Assigned.' : 'Assigned ' + ids.length + ' lessons.') : (ids.length === 1 ? 'Taken back.' : 'Took back ' + ids.length + ' lessons.'));
          renderClass.keepOpen = Array.prototype.map.call(app.querySelectorAll('.assign details[open] [data-assign-all]'), function (b) { return b.getAttribute('data-assign-all'); });
          renderClass.keepScroll = window.scrollY;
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
            toast('Lessons published to the class.');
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

  // ---------- Routing ----------

  function route() {
    if (denied) { renderDenied(); return; }
    if (!COURSE) { renderGate(); return; }
    var match = location.hash.match(/^#\/lesson\/([\w-]+)$/);
    var reading = location.hash.match(/^#\/read\/([\w-]+)$/);
    if (reading && canRead()) {
      run = null;
      renderRead(reading[1]);
    } else if (match) {
      renderLesson(match[1]);
    } else if (location.hash === '#/class') {
      run = null;
      renderClass();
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
    if (!img || img.tagName !== 'IMG' || !img.parentNode || !img.parentNode.classList || !img.parentNode.classList.contains('shot')) return;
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
