// Java line checker. Compares what a student typed against the expected code by
// tokens, so spacing, line breaks and comments never count as mistakes.
// Loaded in the browser as window.Checker and by Node for the tests.
(function (root) {
  'use strict';

  var OPERATORS = [
    '...', '->', '::', '++', '--', '&&', '||', '==', '!=', '<=', '>=',
    '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^='
  ];

  var KEYWORDS = new Set(('abstract assert boolean break byte case catch char class const continue ' +
    'default do double else enum extends final finally float for goto if implements import ' +
    'instanceof int interface long native new package private protected public record return ' +
    'short static strictfp super switch synchronized this throw throws transient try var void ' +
    'volatile while true false null').split(' '));

  // Returns tokens as {t: text, s: start, e: end, k: kind}.
  // Kinds: id, num, str, chr, op, and (only when keepComments is set) com.
  function tokenize(src, keepComments) {
    var tokens = [];
    var i = 0;
    var n = src.length;
    while (i < n) {
      var c = src[i];
      if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue; }
      var start = i;
      if (c === '/' && src[i + 1] === '/') {
        while (i < n && src[i] !== '\n') i++;
        if (keepComments) tokens.push({ t: src.slice(start, i), s: start, e: i, k: 'com' });
        continue;
      }
      if (c === '/' && src[i + 1] === '*') {
        var close = src.indexOf('*/', i + 2);
        i = close === -1 ? n : close + 2;
        if (keepComments) tokens.push({ t: src.slice(start, i), s: start, e: i, k: 'com' });
        continue;
      }
      if (c === '"' || c === "'") {
        i++;
        var closed = false;
        while (i < n && src[i] !== '\n') {
          if (src[i] === '\\') { i += 2; continue; }
          if (src[i] === c) { i++; closed = true; break; }
          i++;
        }
        if (i > n) i = n;
        tokens.push({ t: src.slice(start, i), s: start, e: i, k: c === '"' ? 'str' : 'chr', open: !closed });
        continue;
      }
      if (/[A-Za-z_$]/.test(c)) {
        while (i < n && /[A-Za-z0-9_$]/.test(src[i])) i++;
        tokens.push({ t: src.slice(start, i), s: start, e: i, k: 'id' });
        continue;
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        i++;
        while (i < n) {
          if (/[0-9A-Za-z_.]/.test(src[i])) { i++; continue; }
          if ((src[i] === '+' || src[i] === '-') && /[eE]/.test(src[i - 1]) && /[0-9]/.test(src[i + 1] || '')) { i++; continue; }
          break;
        }
        tokens.push({ t: src.slice(start, i), s: start, e: i, k: 'num' });
        continue;
      }
      var op = null;
      for (var j = 0; j < OPERATORS.length; j++) {
        if (src.startsWith(OPERATORS[j], i)) { op = OPERATORS[j]; break; }
      }
      if (!op) op = c;
      i += op.length;
      tokens.push({ t: op, s: start, e: i, k: 'op' });
    }
    return tokens;
  }

  function editDistance(a, b) {
    var prev = [];
    for (var j = 0; j <= b.length; j++) prev[j] = j;
    for (var i = 1; i <= a.length; i++) {
      var cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  function describeError(exp, typed, i) {
    var want = exp[i];
    var got = typed[i];
    var q = '`' + got.t + '`';
    if (want.t.toLowerCase() === got.t.toLowerCase()) {
      return { kind: 'case', message: 'Java is case-sensitive. Check the capital letters in ' + q + '.' };
    }
    if (exp[i + 1] && exp[i + 1].t === got.t) {
      return want.k === 'op'
        ? { kind: 'missing', message: 'A `' + want.t + '` is missing just before ' + q + '.' }
        : { kind: 'missing', message: 'Something is missing just before ' + q + '.' };
    }
    if (typed[i + 1] && typed[i + 1].t === want.t) {
      return { kind: 'extra', message: q + ' does not belong here. Try removing it.' };
    }
    if (want.k === 'str' && got.k === 'str') {
      return { kind: 'string', message: 'The text inside the quotes has to match exactly, capitals and spaces included.' };
    }
    if (want.k === 'num' && got.k === 'num') {
      return { kind: 'number', message: 'Check the number ' + q + '. In Java `0` is an int and `0.0` is a double, so they are not the same.' };
    }
    if (want.k === 'id' && got.k === 'id' && editDistance(want.t, got.t) <= 2) {
      return { kind: 'spelling', message: 'Check the spelling of ' + q + '.' };
    }
    if (want.k === 'op' && got.k === 'op') {
      return { kind: 'symbol', message: q + ' is the wrong symbol here.' };
    }
    return { kind: 'wrong', message: q + ' is not what goes here.' };
  }

  // Compares typed text against the expected tokens.
  //   status 'complete': everything matches.
  //   status 'partial':  correct so far, not finished.
  //   status 'error':    errorAt is the {s, e} range of the first wrong token in the typed text.
  function check(expected, typedText) {
    var typed = tokenize(typedText);
    var total = expected.length;
    var endsOnToken = typed.length > 0 && typed[typed.length - 1].e === typedText.length;
    for (var i = 0; i < typed.length; i++) {
      var got = typed[i];
      if (i >= total) {
        return {
          status: 'error', matched: total, total: total, errorAt: { s: got.s, e: got.e }, kind: 'extra',
          message: 'This step is already complete before `' + got.t + '`. Remove the extra code.'
        };
      }
      var want = expected[i];
      if (got.t === want.t && !got.open) continue;
      var isLast = i === typed.length - 1;
      if (isLast && endsOnToken && want.t.length > got.t.length && want.t.startsWith(got.t)) {
        return { status: 'partial', matched: i, total: total };
      }
      var err = describeError(expected, typed, i);
      return { status: 'error', matched: i, total: total, errorAt: { s: got.s, e: got.e }, kind: err.kind, message: err.message };
    }
    if (typed.length === total) return { status: 'complete', matched: total, total: total };
    return { status: 'partial', matched: typed.length, total: total };
  }

  // What to tell a student who pressed Enter on a correct but unfinished step.
  function describeUnfinished(expected, matched) {
    var rest = expected.slice(matched).map(function (tok) { return tok.t; });
    if (rest.length === 1 && rest[0] === ';') return 'Almost. The line needs a semicolon `;` at the end.';
    if (rest.every(function (t) { return /^[)\]};,]$/.test(t); })) {
      return 'Almost. You still need to close it off with `' + rest.join(' ') + '`.';
    }
    return 'Right so far, but not finished. ' + rest.length + ' more piece' + (rest.length === 1 ? '' : 's') + ' to go.';
  }

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Syntax-highlighted HTML for Java source. errorAt optionally marks a bad range.
  function highlight(src, errorAt) {
    var tokens = tokenize(src, true);
    var out = '';
    var pos = 0;
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      out += escapeHtml(src.slice(pos, tok.s));
      var cls = '';
      if (tok.k === 'com') cls = 'tk-com';
      else if (tok.k === 'str' || tok.k === 'chr') cls = 'tk-str';
      else if (tok.k === 'num') cls = 'tk-num';
      else if (tok.k === 'id' && KEYWORDS.has(tok.t)) cls = 'tk-kw';
      else if (tok.k === 'id' && /^[A-Z]/.test(tok.t) && /[a-z]/.test(tok.t)) cls = 'tk-type';
      else if (tok.k === 'id' && tokens[i - 1] && tokens[i - 1].t === '@') cls = 'tk-ann';
      if (errorAt && tok.s === errorAt.s) cls += ' tk-err';
      // A block comment can span lines. Wrap each line separately so callers can split on newlines.
      out += cls ? tok.t.split('\n').map(function (piece) {
        return '<span class="' + cls.trim() + '">' + escapeHtml(piece) + '</span>';
      }).join('\n') : escapeHtml(tok.t);
      pos = tok.e;
    }
    return out + escapeHtml(src.slice(pos));
  }

  var api = {
    tokenize: tokenize, check: check, describeUnfinished: describeUnfinished,
    highlight: highlight, escapeHtml: escapeHtml
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Checker = api;
})(typeof window !== 'undefined' ? window : globalThis);
