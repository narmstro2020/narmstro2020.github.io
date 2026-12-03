/* Decisions, Decisions, Decisions — activity logic.
   Content and amounts are in data.js. Nothing here needs editing to change the activity. */
(function () {
  'use strict';

  var DATA = window.DECISIONS_DATA;
  // Each site keeps its own saved progress, even when both are hosted under the same github.io address.
  var STORE_KEY = 'decisions-activity-v1-' + DATA.parts.map(function (p) { return p.id; }).join('-');
  var app = document.getElementById('app');
  var statusEl = document.getElementById('status');
  var TYPE_LABEL = { decision: 'Decision', consequence: 'Consequence', random: 'Random event' };

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    return (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US');
  }
  function signed(n) {
    return (n > 0 ? '+' : '') + money(n);
  }
  function tone(n) { return n > 0 ? 'pos' : n < 0 ? 'neg' : 'zero'; }
  function getPart(id) { return DATA.parts.filter(function (p) { return p.id === id; })[0]; }
  function getSit(part, n) { return part.situations.filter(function (s) { return s.n === n; })[0]; }
  function choiceOf(sit, key) { return sit.choices.filter(function (c) { return c.key === key; })[0]; }
  function drawNumber() {
    try {
      var a = new Uint32Array(1);
      do { window.crypto.getRandomValues(a); } while (a[0] >= 4294967292); // avoid modulo bias
      return (a[0] % 6) + 1;
    } catch (e) { return Math.floor(Math.random() * 6) + 1; }
  }

  /* ---------- saved progress ---------- */
  function blankPart(part, attempts) {
    var change = [];
    var count = part.reflection ? part.reflection.changeCount : 0;
    for (var i = 0; i < count; i++) change.push({ n: '', why: '' });
    return {
      started: false, step: 0, resolved: false, done: false, finishedAt: null,
      attempts: attempts || 1, choices: {}, whys: {}, draws: {},
      reflection: { change: change, factors: {} }
    };
  }
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') s = {};
    s.student = s.student || { name: '', period: '' };
    s.parts = s.parts || {};
    DATA.parts.forEach(function (p) { if (!s.parts[p.id]) s.parts[p.id] = blankPart(p); });
    // Saved progress from before a reflection was added (or its size changed) still gets every row.
    DATA.parts.forEach(function (p) {
      var ps = s.parts[p.id], want = p.reflection ? p.reflection.changeCount : 0;
      if (!ps.reflection) ps.reflection = { change: [], factors: {} };
      if (!ps.reflection.change) ps.reflection.change = [];
      if (!ps.reflection.factors) ps.reflection.factors = {};
      while (ps.reflection.change.length < want) ps.reflection.change.push({ n: '', why: '' });
    });
    return s;
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* private mode: progress lasts until the tab closes */ }
  }

  var state = load();
  var ui = { view: 'home', partId: null, confirmReset: null, rolling: false, nameError: false };

  /* ---------- the math ---------- */
  function amountOf(sit, choices, draws) {
    if (sit.type === 'decision') return choiceOf(sit, choices[sit.n]).amount;
    if (sit.type === 'consequence') return outcomeOf(sit, choices).amount;
    var amt = sit.draws[draws[sit.n] - 1].amount;
    if (sit.adjust) amt += sit.adjust.outcomes[choices[sit.adjust.basedOn]].amount;
    return amt;
  }
  function outcomeOf(sit, choices) {
    var key = sit.basedOn.map(function (n) { return choices[n]; }).join('+');
    return sit.outcomes[key];
  }
  function ledger(part, choices, draws, count) {
    var bal = part.startBalance, rows = [];
    for (var i = 0; i < count; i++) {
      var sit = part.situations[i];
      var amt = amountOf(sit, choices, draws);
      bal += amt;
      rows.push({ sit: sit, amount: amt, balance: bal });
    }
    return rows;
  }
  function resolvedCount(part, ps) {
    return ps.done ? part.situations.length : ps.step + (ps.resolved ? 1 : 0);
  }
  function currentBalance(part, ps) {
    var rows = ledger(part, ps.choices, ps.draws, resolvedCount(part, ps));
    return rows.length ? rows[rows.length - 1].balance : part.startBalance;
  }

  /* ---------- rendering ---------- */
  function render() {
    if (ui.view === 'home') renderHome();
    else if (ui.view === 'play') renderPlay();
    else renderSummary();
    renderStatus();
  }

  function renderStatus() {
    if (ui.view === 'home' || !ui.partId) { statusEl.innerHTML = ''; return; }
    var part = getPart(ui.partId), ps = state.parts[part.id];
    var bal = currentBalance(part, ps);
    statusEl.innerHTML =
      '<span class="status-who">' + esc(state.student.name) + '</span>' +
      '<span class="status-bal"><span class="status-label">' + esc(part.title) + ' balance</span> ' +
      '<strong class="amt ' + tone(bal) + '">' + money(bal) + '</strong></span>';
  }

  function renderHome() {
    var cards = DATA.parts.map(function (part) {
      var ps = state.parts[part.id];
      var total = part.situations.length;
      var statusLine, button;
      if (ps.done) {
        statusLine = 'Finished with <strong class="amt ' + tone(currentBalance(part, ps)) + '">' + money(currentBalance(part, ps)) + '</strong>';
        button = '<button class="btn" data-action="open" data-part="' + part.id + '">See your results</button>';
      } else if (ps.started) {
        statusLine = 'On situation ' + (ps.step + 1) + ' of ' + total;
        button = '<button class="btn" data-action="open" data-part="' + part.id + '">Continue ' + esc(part.title) + '</button>';
      } else {
        statusLine = total + ' situations';
        button = '<button class="btn" data-action="open" data-part="' + part.id + '">Start ' + esc(part.title) + '</button>';
      }
      var pct = Math.round(resolvedCount(part, ps) / total * 100);
      return '<article class="part-card">' +
        '<h2>' + esc(part.title) + '</h2>' +
        '<p class="part-sub">' + esc(part.subtitle) + '</p>' +
        '<p>' + esc(part.intro) + '</p>' +
        '<div class="meter" role="img" aria-label="' + pct + ' percent complete"><span style="width:' + pct + '%"></span></div>' +
        '<p class="part-status">' + statusLine + '</p>' + button +
        '</article>';
    }).join('');

    app.innerHTML =
      '<section class="home">' +
        '<div class="home-intro">' +
          '<h1>Every choice has a price.<br>Some of them send the bill later.</h1>' +
          '<p class="lede">You will make a series of decisions without knowing what each one costs or pays. Each one changes your balance as soon as you lock it in. Some come back later as consequences, and random events will hit you whether you planned for them or not.</p>' +
          '<ul class="legend">' +
            '<li><span class="tag tag-decision">Decision</span> You pick one of three choices and say why. You will not see what it costs or pays until you lock it in, and then it cannot be changed.</li>' +
            '<li><span class="tag tag-consequence">Consequence</span> The result of a decision you made earlier.</li>' +
            '<li><span class="tag tag-random">Random event</span> You roll a die. You get one roll.</li>' +
          '</ul>' +
        '</div>' +
        '<form class="who" data-form="who" novalidate>' +
          '<div class="field"><label for="f-name">Your name</label>' +
            '<input id="f-name" data-field="name" autocomplete="name" value="' + esc(state.student.name) + '"' + (ui.nameError ? ' aria-invalid="true" aria-describedby="name-err"' : '') + '>' +
            (ui.nameError ? '<p class="err" id="name-err">Type your name before you start. It goes on your score sheet.</p>' : '') +
          '</div>' +
          '<div class="field field-small"><label for="f-period">Class period</label>' +
            '<input id="f-period" data-field="period" value="' + esc(state.student.period) + '"></div>' +
        '</form>' +
        '<div class="part-grid">' + cards + '</div>' +
        '<p class="fine">Your progress saves on this device and browser. Finish on the same one you started on.</p>' +
      '</section>';
  }

  function registerHTML(part, ps, rows, currentIndex) {
    var body = part.situations.map(function (sit, i) {
      var row = rows[i];
      var cls = 'r-' + sit.type + (row ? ' filled' : '') + (i === currentIndex ? ' current' : '');
      var mark = '';
      if (row) {
        if (sit.type === 'decision') mark = ps.choices[sit.n];
        else if (sit.type === 'random') mark = 'rolled ' + ps.draws[sit.n];
      }
      return '<tr class="' + cls + '">' +
        '<td class="num">' + sit.n + '</td>' +
        '<td><span class="reg-type">' + TYPE_LABEL[sit.type] + '</span>' + esc(sit.topic) + '</td>' +
        '<td class="mark">' + esc(mark) + '</td>' +
        '<td class="amt ' + (row ? tone(row.amount) : '') + '">' + (row ? signed(row.amount) : '') + '</td>' +
        '<td class="amt bal ' + (row ? tone(row.balance) : '') + '">' + (row ? money(row.balance) : '') + '</td>' +
        '</tr>';
    }).join('');
    return '<table class="register">' +
      '<caption>' + esc(part.title) + ' score sheet</caption>' +
      '<thead><tr><th scope="col" class="num">No.</th><th scope="col">Situation</th><th scope="col">Choice</th><th scope="col" class="amt">Amount</th><th scope="col" class="amt">Balance</th></tr></thead>' +
      '<tbody><tr class="filled start"><td></td><td>' + esc(part.startLabel) + '</td><td></td><td></td><td class="amt bal">' + money(part.startBalance) + '</td></tr>' +
      body + '</tbody></table>';
  }

  function basedOnHTML(part, ps, list) {
    return list.map(function (n) {
      var d = getSit(part, n), c = choiceOf(d, ps.choices[n]);
      return '<p class="because">In Situation ' + n + ', ' + esc(d.topic) + ', you chose <strong>' + c.key + ': ' + esc(c.label) + '</strong>.</p>';
    }).join('');
  }

  var PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  // How far to turn the cube so that face n points at the viewer.
  var FACE_TURN = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
  function turn(n, spinsX, spinsY) {
    var t = FACE_TURN[n];
    return 'rotateX(' + (t[0] + 360 * spinsX) + 'deg) rotateY(' + (t[1] + 360 * spinsY) + 'deg)';
  }
  function cubeHTML(face, settled) {
    var faces = '';
    for (var n = 1; n <= 6; n++) {
      var cells = '';
      for (var c = 1; c <= 9; c++) cells += '<i' + (PIPS[n].indexOf(c) >= 0 ? ' class="pip"' : '') + '></i>';
      faces += '<span class="face face-' + n + '">' + cells + '</span>';
    }
    return '<span class="cube' + (settled ? ' settled' : ' idle') + '"' + (face ? ' style="transform:' + turn(face, 0, 0) + '"' : '') + ' aria-hidden="true">' + faces + '</span>';
  }

  function renderPlay() {
    var part = getPart(ui.partId), ps = state.parts[part.id];
    var sit = part.situations[ps.step];
    var total = part.situations.length;
    // A page refresh in the middle of a roll: the number is already saved, so show its result.
    if (sit.type === 'random' && ps.draws[sit.n] && !ps.resolved && !ui.rolling) { ps.resolved = true; save(); }
    var rows = ledger(part, ps.choices, ps.draws, resolvedCount(part, ps));
    var row = ps.resolved ? rows[rows.length - 1] : null;
    var inner = '';

    if (sit.type === 'decision') {
      if (!ps.resolved) {
        inner =
          '<p class="think"><strong>Before you choose:</strong> ' + esc(sit.think) + '</p>' +
          '<form data-form="decision" novalidate>' +
          '<fieldset class="choices"><legend class="sr">Pick one choice</legend>' +
          sit.choices.map(function (c) {
            return '<label class="choice"><input type="radio" name="choice" value="' + c.key + '">' +
              '<span class="choice-key">' + c.key + '</span>' +
              '<span class="choice-body"><span class="choice-label">' + esc(c.label) + '</span>' +
              '<span class="choice-detail">' + esc(c.detail) + '</span></span>' +
              (DATA.settings.showAmountsBeforeChoosing ? '<span class="amt ' + tone(c.amount) + '">' + signed(c.amount) + '</span>' : '') + '</label>';
          }).join('') + '</fieldset>' +
          '<div class="field"><label for="why">Why this choice?</label>' +
          '<textarea id="why" rows="3" placeholder="One or two sentences. This goes on your reflection sheet."></textarea></div>' +
          '<div class="actions"><button class="btn" type="submit" id="lock" disabled>Lock in my choice</button>' +
          '<span class="hint" id="lock-hint">Pick a choice and explain why.</span></div>' +
          (DATA.settings.showAmountsBeforeChoosing ? '' : '<p class="fine blind-note">Dollar amounts stay hidden until you lock in.</p>') + '</form>';
      } else {
        inner =
          '<div class="choices locked">' + sit.choices.map(function (c) {
            var mine = c.key === ps.choices[sit.n];
            return '<div class="choice' + (mine ? ' mine' : ' other') + '"><span class="choice-key">' + c.key + '</span>' +
              '<span class="choice-body"><span class="choice-label">' + esc(c.label) + '</span>' +
              '<span class="choice-detail">' + esc(c.detail) + '</span></span>' +
              (mine || DATA.settings.showAmountsBeforeChoosing ? '<span class="amt ' + tone(c.amount) + '">' + signed(c.amount) + '</span>' : '') + '</div>';
          }).join('') + '</div>' +
          '<p class="why-shown"><strong>Your reason:</strong> ' + esc(ps.whys[sit.n]) + '</p>';
      }
    } else if (sit.type === 'consequence') {
      inner = basedOnHTML(part, ps, sit.basedOn);
      if (!ps.resolved) {
        inner += '<div class="actions"><button class="btn" data-action="reveal">See what happened</button></div>';
      } else {
        inner += '<p class="outcome">' + esc(outcomeOf(sit, ps.choices).text) + '</p>';
      }
    } else {
      var drawn = ps.draws[sit.n];
      inner =
        '<div class="draw">' +
          (drawn
            ? '<div class="die-wrap" id="die" data-face="' + drawn + '" role="img" aria-label="The die shows ' + drawn + '">' + cubeHTML(drawn, true) + '</div>' +
              '<p class="rolled">You rolled a <strong>' + drawn + '</strong>.</p>'
            : '<button class="die-wrap die-btn" id="die" type="button" data-action="draw" aria-label="Roll the die">' + cubeHTML(0, false) + '</button>' +
              '<p class="rolled" id="roll-hint">Click the die to roll it. You get one roll.</p>') +
        '</div>';
      if (ps.resolved) {
        inner += '<ol class="draw-table">' + sit.draws.map(function (d, i) {
          return '<li class="' + (i + 1 === drawn ? 'hit' : '') + '"><span class="draw-n">' + (i + 1) + '</span>' +
            '<span class="draw-text">' + esc(d.text) + '</span><span class="amt ' + tone(d.amount) + '">' + signed(d.amount) + '</span></li>';
        }).join('') + '</ol>';
        if (sit.adjust) {
          var adj = sit.adjust.outcomes[ps.choices[sit.adjust.basedOn]];
          inner += '<p class="outcome">' + esc(adj.text) + ' <span class="amt ' + tone(adj.amount) + '">' + signed(adj.amount) + '</span></p>';
        }
      }
    }

    var result = '';
    if (ps.resolved) {
      var last = ps.step === total - 1;
      result =
        '<div class="result">' +
          '<div class="result-line"><span>This situation</span><strong class="amt ' + tone(row.amount) + '">' + signed(row.amount) + '</strong></div>' +
          '<div class="result-line"><span>New balance</span><strong class="amt ' + tone(row.balance) + '">' + money(row.balance) + '</strong></div>' +
          '<button class="btn" data-action="next" id="next">' + (last ? 'See my final balance' : 'Next situation') + '</button>' +
        '</div>';
    }

    app.innerHTML =
      '<div class="play">' +
        '<section class="card card-' + sit.type + '" aria-labelledby="sit-title">' +
          '<div class="card-top"><span class="tag tag-' + sit.type + '">' + TYPE_LABEL[sit.type] + '</span>' +
          '<span class="count">Situation ' + sit.n + ' of ' + total + '</span></div>' +
          '<div class="meter" aria-hidden="true"><span style="width:' + Math.round(resolvedCount(part, ps) / total * 100) + '%"></span></div>' +
          '<h1 id="sit-title" tabindex="-1">' + esc(sit.topic) + '</h1>' +
          '<p class="prompt">' + esc(sit.prompt) + '</p>' +
          inner + result +
        '</section>' +
        '<aside class="sheet" aria-label="Your score sheet">' + registerHTML(part, ps, rows, ps.step) + '</aside>' +
      '</div>';

    var cur = app.querySelector('.register tr.current');
    var sheet = app.querySelector('.sheet');
    if (cur && sheet && sheet.scrollHeight > sheet.clientHeight) {
      sheet.scrollTop = Math.max(0, cur.offsetTop - sheet.clientHeight / 2);
    }
  }

  function chartHTML(part, rows) {
    var pts = [part.startBalance].concat(rows.map(function (r) { return r.balance; }));
    var min = Math.min.apply(null, pts.concat([0])), max = Math.max.apply(null, pts.concat([0]));
    if (max === min) max = min + 1;
    var W = 640, H = 200, L = 8, R = 8, T = 14, B = 22;
    function x(i) { return L + (W - L - R) * i / (pts.length - 1); }
    function y(v) { return T + (H - T - B) * (1 - (v - min) / (max - min)); }
    var line = pts.map(function (v, i) { return x(i).toFixed(1) + ',' + y(v).toFixed(1); }).join(' ');
    var dots = rows.map(function (r, i) {
      return '<circle class="dot dot-' + r.sit.type + '" cx="' + x(i + 1).toFixed(1) + '" cy="' + y(r.balance).toFixed(1) + '" r="4.5">' +
        '<title>' + r.sit.n + '. ' + esc(r.sit.topic) + ': ' + signed(r.amount) + ', balance ' + money(r.balance) + '</title></circle>';
    }).join('');
    return '<figure class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Line chart of your balance after each situation">' +
      '<line class="zero" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '"/>' +
      '<polyline class="path" points="' + line + '"/>' + dots +
      '<text class="axis" x="' + L + '" y="' + (H - 4) + '">Start</text>' +
      '<text class="axis" x="' + (W - R) + '" y="' + (H - 4) + '" text-anchor="end">Situation ' + rows.length + '</text>' +
      '</svg><figcaption>Your balance after each situation. ' +
      '<span class="key"><i class="dot-decision"></i>Decision</span><span class="key"><i class="dot-consequence"></i>Consequence</span><span class="key"><i class="dot-random"></i>Random event</span>' +
      '</figcaption></figure>';
  }

  function whatIfHTML(part, ps, finalBal) {
    var total = part.situations.length;
    var body = part.situations.filter(function (s) { return s.type === 'decision'; }).map(function (sit) {
      var cells = sit.choices.map(function (c) {
        if (c.key === ps.choices[sit.n]) return '<td class="mine">Your choice</td>';
        var alt = {};
        Object.keys(ps.choices).forEach(function (k) { alt[k] = ps.choices[k]; });
        alt[sit.n] = c.key;
        var rows = ledger(part, alt, ps.draws, total);
        var diff = rows[rows.length - 1].balance - finalBal;
        return '<td class="amt ' + tone(diff) + '">' + (diff === 0 ? 'Same' : signed(diff)) + '</td>';
      }).join('');
      return '<tr><th scope="row">' + sit.n + '. ' + esc(sit.topic) + '</th>' + cells + '</tr>';
    }).join('');
    return '<section class="block whatif"><h2>What if you had chosen differently?</h2>' +
      '<p>Each number shows how your final balance would change if you had made that one choice instead, with every die roll staying the same.</p>' +
      '<div class="scroll"><table class="plain"><thead><tr><th scope="col">Decision</th><th scope="col">A</th><th scope="col">B</th><th scope="col">C</th></tr></thead><tbody>' + body + '</tbody></table></div>' +
      '<p class="fine">Money is one way to judge a decision. It is not the only one.</p></section>';
  }

  function whysHTML(part, ps) {
    var body = part.situations.filter(function (s) { return s.type === 'decision'; }).map(function (sit) {
      var c = choiceOf(sit, ps.choices[sit.n]);
      return '<tr><th scope="row">' + sit.n + '. ' + esc(sit.topic) + '</th><td><strong>' + c.key + '</strong>: ' + esc(c.label) + '</td><td>' + esc(ps.whys[sit.n]) + '</td></tr>';
    }).join('');
    return '<section class="block"><h2>Your decisions and reasons</h2><div class="scroll"><table class="plain whys"><thead><tr><th scope="col">Decision</th><th scope="col">Choice</th><th scope="col">Why</th></tr></thead><tbody>' + body + '</tbody></table></div></section>';
  }

  function reflectionHTML(part, ps) {
    if (!part.reflection) return '';
    var decisions = part.situations.filter(function (s) { return s.type === 'decision'; });
    var change = ps.reflection.change.map(function (r, i) {
      var opts = '<option value="">Pick a decision</option>' + decisions.map(function (d) {
        return '<option value="' + d.n + '"' + (String(r.n) === String(d.n) ? ' selected' : '') + '>' + d.n + '. ' + esc(d.topic) + '</option>';
      }).join('');
      var picked = r.n ? getSit(part, Number(r.n)) : null;
      return '<div class="reflect-row"><div class="field"><label for="ch-n-' + i + '">Decision ' + (i + 1) + '</label>' +
        '<select id="ch-n-' + i + '" data-reflect="change-n" data-i="' + i + '">' + opts + '</select>' +
        '<p class="print-only">' + (picked ? picked.n + '. ' + esc(picked.topic) : '') + '</p></div>' +
        '<div class="field"><label for="ch-w-' + i + '">Why would you change it?</label>' +
        '<textarea id="ch-w-' + i + '" rows="2" data-reflect="change-why" data-i="' + i + '">' + esc(r.why) + '</textarea>' +
        '<p class="print-only" data-mirror="ch-w-' + i + '">' + esc(r.why) + '</p></div></div>';
    }).join('');
    var factors = part.reflection.factors.map(function (n) {
      var d = getSit(part, n), v = ps.reflection.factors[n] || '';
      return '<div class="field"><label for="fa-' + n + '">' + n + '. ' + esc(d.topic) + '</label>' +
        '<textarea id="fa-' + n + '" rows="2" data-reflect="factor" data-n="' + n + '">' + esc(v) + '</textarea>' +
        '<p class="print-only" data-mirror="fa-' + n + '">' + esc(v) + '</p></div>';
    }).join('');
    return '<section class="block reflect"><h2>Reflection</h2>' +
      '<h3>Which decisions might you have made differently?</h3>' +
      '<p>Name ' + part.reflection.changeCount + ', using what the consequences and random events did to you.</p>' + change +
      '<h3>What did you not know or not think about?</h3>' +
      '<p>For each decision below, describe a factor you missed and only saw during or after the activity.</p>' + factors +
      '<p class="saved-note" id="reflect-count"></p></section>';
  }

  function reflectionCount(part, ps) {
    if (!part.reflection) return '';
    var done = ps.reflection.change.filter(function (r) { return r.n && r.why.trim(); }).length +
      part.reflection.factors.filter(function (n) { return (ps.reflection.factors[n] || '').trim(); }).length;
    var total = part.reflection.changeCount + part.reflection.factors.length;
    return done + ' of ' + total + ' reflection answers written. They save as you type.';
  }

  function renderSummary() {
    var part = getPart(ui.partId), ps = state.parts[part.id];
    var rows = ledger(part, ps.choices, ps.draws, part.situations.length);
    var finalBal = rows[rows.length - 1].balance;
    var change = finalBal - part.startBalance;
    var when = ps.finishedAt ? new Date(ps.finishedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '';
    var other = DATA.parts.filter(function (p) { return p.id !== part.id; })[0];
    var reset = ui.confirmReset === part.id
      ? '<span class="confirm">Erase your ' + esc(part.title) + ' answers and start over? <button class="btn btn-danger" data-action="reset-yes">Yes, erase them</button> <button class="btn btn-quiet" data-action="reset-no">Keep my answers</button></span>'
      : '<button class="btn btn-quiet" data-action="reset-ask">Start ' + esc(part.title) + ' over</button>';

    app.innerHTML =
      '<div class="summary">' +
        '<header class="final">' +
          '<p class="final-who"><span><strong>' + esc(state.student.name) + '</strong>' + (state.student.period ? ', period ' + esc(state.student.period) : '') + '</span>' +
          '<span class="final-meta">Finished ' + esc(when) + ' • Attempt ' + ps.attempts + '</span></p>' +
          '<h1 id="sit-title" tabindex="-1">' + esc(part.title) + ' final balance</h1>' +
          '<p class="final-amt amt ' + tone(finalBal) + '">' + money(finalBal) + '</p>' +
          '<p class="final-note">You started with ' + money(part.startBalance) + ' and ended ' +
          (change === 0 ? 'exactly where you began.' : '<span class="amt ' + tone(change) + '">' + money(Math.abs(change)) + '</span> ' + (change > 0 ? 'ahead.' : 'behind.')) + '</p>' +
          '<div class="actions no-print"><button class="btn" data-action="pdf">Download PDF</button>' +
          (other ? '<button class="btn btn-quiet" data-action="open" data-part="' + other.id + '">Go to ' + esc(other.title) + '</button>' : '') + '</div>' +
        '</header>' +
        chartHTML(part, rows) +
        '<section class="block"><h2>Score sheet</h2><div class="scroll">' + registerHTML(part, ps, rows, -1) + '</div></section>' +
        whysHTML(part, ps) +
        '<div class="no-print">' + whatIfHTML(part, ps, finalBal) + '</div>' +
        reflectionHTML(part, ps) +
        '<div class="actions no-print end-actions"><button class="btn" data-action="pdf">Download PDF</button>' + reset + '</div>' +
      '</div>';
    var rc = document.getElementById('reflect-count');
    if (rc) rc.textContent = reflectionCount(part, ps);
  }

  /* ---------- the turn-in PDF ---------- */
  // Everything the PDF shows, as plain values. pdf.js draws it.
  function pdfModel() {
    var part = getPart(ui.partId), ps = state.parts[part.id];
    var rows = ledger(part, ps.choices, ps.draws, part.situations.length);
    var decisions = part.situations.filter(function (s) { return s.type === 'decision'; });
    function label(sit) { return sit ? sit.n + '. ' + sit.topic : ''; }
    return {
      title: DATA.settings.title, course: DATA.settings.course, partTitle: part.title,
      name: state.student.name, period: state.student.period,
      when: ps.finishedAt ? new Date(ps.finishedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '',
      attempts: ps.attempts,
      startLabel: part.startLabel, startBalance: part.startBalance,
      finalBalance: rows[rows.length - 1].balance,
      rows: rows.map(function (row) {
        var sit = row.sit;
        return {
          n: sit.n, type: TYPE_LABEL[sit.type], topic: sit.topic,
          mark: sit.type === 'decision' ? ps.choices[sit.n] : sit.type === 'random' ? 'rolled ' + ps.draws[sit.n] : '',
          amount: row.amount, balance: row.balance
        };
      }),
      reasons: decisions.map(function (sit) {
        var c = choiceOf(sit, ps.choices[sit.n]);
        return { decision: label(sit), choice: c.key + ': ' + c.label, why: ps.whys[sit.n] };
      }),
      reflection: !part.reflection ? null : {
        change: ps.reflection.change.map(function (r) {
          return { decision: r.n ? label(getSit(part, Number(r.n))) : '', why: r.why };
        }),
        factors: part.reflection.factors.map(function (n) {
          return { decision: label(getSit(part, n)), text: ps.reflection.factors[n] || '' };
        })
      }
    };
  }

  function downloadPDF(button) {
    var label = button.textContent;
    button.disabled = true;
    button.textContent = 'Making your PDF…';
    function restore() { button.disabled = false; button.textContent = label; }
    window.DecisionsPDF.download(pdfModel()).then(restore, function () {
      // The PDF files could not load (offline, for example). Fall back to the print dialog,
      // which can also save a PDF.
      restore();
      window.print();
    });
  }

  /* ---------- actions ---------- */
  function go(view, partId) {
    ui.view = view; ui.partId = partId || null; ui.confirmReset = null;
    render();
    window.scrollTo(0, 0);
    var h = document.getElementById('sit-title');
    if (h) h.focus({ preventScroll: true });
  }

  function openPart(id) {
    if (!state.student.name.trim()) {
      ui.nameError = true; renderHome();
      var f = document.getElementById('f-name'); if (f) f.focus();
      return;
    }
    ui.nameError = false;
    var ps = state.parts[id];
    if (!ps.started) { ps.started = true; save(); }
    go(ps.done ? 'summary' : 'play', id);
  }

  function resolve() {
    state.parts[ui.partId].resolved = true;
    save(); render();
    var n = document.getElementById('next');
    if (n) n.focus({ preventScroll: true });
  }

  function doDraw() {
    if (ui.rolling) return;
    var part = getPart(ui.partId), ps = state.parts[part.id];
    var sit = part.situations[ps.step];
    if (ps.draws[sit.n]) return;
    var n = drawNumber();
    ps.draws[sit.n] = n; // saved right away so a refresh cannot give a second roll
    save();
    var die = document.getElementById('die');
    var cube = die && die.querySelector('.cube');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!cube || reduce) { resolve(); return; }
    ui.rolling = true;
    die.disabled = true;
    var hint = document.getElementById('roll-hint');
    if (hint) hint.textContent = 'Rolling\u2026';
    cube.classList.remove('idle');
    cube.getBoundingClientRect(); // lock in the starting position before the tumble
    cube.classList.add('rolling');
    cube.style.transform = turn(n, 2 + (n % 2), 3);
    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      ui.rolling = false;
      resolve();
    }
    cube.addEventListener('transitionend', finish);
    setTimeout(finish, 1900); // in case the browser never reports the end of the tumble
  }

  function next() {
    var part = getPart(ui.partId), ps = state.parts[part.id];
    if (!ps.resolved) return;
    if (ps.step >= part.situations.length - 1) {
      ps.done = true; ps.finishedAt = Date.now(); save();
      go('summary', part.id);
    } else {
      ps.step++; ps.resolved = false; save();
      go('play', part.id);
    }
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.getAttribute('data-action');
    if (a === 'home') go('home');
    else if (a === 'open') openPart(el.getAttribute('data-part'));
    else if (a === 'reveal') resolve();
    else if (a === 'draw') doDraw();
    else if (a === 'next') next();
    else if (a === 'pdf') downloadPDF(el);
    else if (a === 'reset-ask') { ui.confirmReset = ui.partId; renderSummary(); }
    else if (a === 'reset-no') { ui.confirmReset = null; renderSummary(); }
    else if (a === 'reset-yes') {
      var part = getPart(ui.partId);
      state.parts[part.id] = blankPart(part, state.parts[part.id].attempts + 1);
      save(); go('home');
    }
  });

  function updateLock() {
    var form = app.querySelector('[data-form="decision"]');
    if (!form) return;
    var picked = form.querySelector('input[name="choice"]:checked');
    var why = form.querySelector('#why').value.trim();
    var need = DATA.settings.minWhyLength;
    var hint = document.getElementById('lock-hint');
    var ok = !!picked && why.length >= need;
    document.getElementById('lock').disabled = !ok;
    hint.textContent = ok ? 'You cannot change it after this.'
      : !picked ? 'Pick a choice and explain why.'
      : 'Explain why in at least ' + need + ' characters.';
  }

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.matches('[data-field]')) {
      state.student[t.getAttribute('data-field')] = t.value;
      save();
      return;
    }
    if (t.closest('[data-form="decision"]')) { updateLock(); return; }
    if (t.matches('[data-reflect]')) {
      var part = getPart(ui.partId), ps = state.parts[part.id];
      var kind = t.getAttribute('data-reflect');
      if (kind === 'change-n') ps.reflection.change[Number(t.getAttribute('data-i'))].n = t.value;
      else if (kind === 'change-why') ps.reflection.change[Number(t.getAttribute('data-i'))].why = t.value;
      else ps.reflection.factors[t.getAttribute('data-n')] = t.value;
      save();
      var mirror = app.querySelector('[data-mirror="' + t.id + '"]');
      if (mirror) mirror.textContent = t.value;
      if (kind === 'change-n') {
        var p = t.parentNode.querySelector('.print-only');
        if (p) p.textContent = t.value ? t.options[t.selectedIndex].text : '';
      }
      document.getElementById('reflect-count').textContent = reflectionCount(part, ps);
    }
  });

  document.addEventListener('submit', function (e) {
    e.preventDefault();
    var form = e.target;
    if (form.getAttribute('data-form') !== 'decision') return;
    var picked = form.querySelector('input[name="choice"]:checked');
    var why = form.querySelector('#why').value.trim();
    if (!picked || why.length < DATA.settings.minWhyLength) return;
    var part = getPart(ui.partId), ps = state.parts[part.id];
    var sit = part.situations[ps.step];
    if (ps.resolved || sit.type !== 'decision') return;
    ps.choices[sit.n] = picked.value;
    ps.whys[sit.n] = why;
    resolve();
  });

  document.title = DATA.settings.title;
  var brandName = document.querySelector('.brand-name');
  if (brandName) brandName.textContent = DATA.settings.title;
  render();
})();
