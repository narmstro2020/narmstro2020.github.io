// Line checker for Python and GDScript, the two course languages that mark blocks with indentation.
// It has the same interface as checker.js (the C# checker), so the player works with either one.
// Spacing inside a line and comments never count as mistakes. Line breaks and indentation do,
// because in these languages they change what the code means.
// Loaded in the browser as window.Checker and by Node for the build tool and the tests.
(function (root) {
  'use strict';

  var OPERATORS = [
    '**=', '//=', '>>=', '<<=', '...', '**', '//', '->', ':=', '==', '!=', '<=', '>=', '+=', '-=',
    '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '&&', '||', '..'
  ];

  var KEYWORDS = new Set((
    // Python
    'and as assert async await break class continue def del elif else except False finally for from ' +
    'global if import in is lambda None nonlocal not or pass raise return True try while with yield ' +
    // GDScript
    'breakpoint class_name const enum extends func match self signal static super var void null true false ' +
    'preload export onready tool'
  ).split(' '));

  var TAB_WIDTH = 4;

  function widthOf(space) {
    var w = 0;
    for (var i = 0; i < space.length; i++) w += space[i] === '\t' ? TAB_WIDTH : 1;
    return w;
  }

  // Returns tokens as {t: text, s: start, e: end, k: kind}.
  // Kinds: id, num, str, op, com (only when keepComments is set), and three layout kinds:
  //   nl   a new line of code starts here
  //   ind  this line is indented one level deeper than the line before
  //   ded  this line is indented one level less
  // Layout tokens cover the spaces at the start of their line. The first line of code sets the
  // starting indentation and gets no layout token, so a step can be typed from the left margin.
  function tokenize(src, keepComments) {
    var tokens = [];
    var i = 0;
    var n = src.length;
    var depth = 0;          // open brackets: line breaks inside them are not layout
    var stack = null;       // indentation widths, once the first line of code has been seen
    var lineStart = 0;
    var atLineStart = true;

    function layout(at) {
      var space = src.slice(lineStart, at);
      var w = widthOf(space);
      if (stack === null) { stack = [w]; return; }
      tokens.push({ t: '\n', s: lineStart, e: at, k: 'nl' });
      var top = stack[stack.length - 1];
      if (w > top) {
        stack.push(w);
        tokens.push({ t: '<indent>', s: lineStart, e: at, k: 'ind' });
        return;
      }
      while (w < stack[stack.length - 1]) {
        stack.pop();
        tokens.push({ t: '<dedent>', s: lineStart, e: at, k: 'ded' });
        if (stack.length === 0) { stack.push(w); break; }
      }
      // A width that matches no earlier level: treat it as the level it landed on.
      if (w > stack[stack.length - 1]) stack[stack.length - 1] = w;
    }

    function push(tok) {
      if (atLineStart && depth === 0 && tok.k !== 'com') layout(tok.s);
      if (tok.k !== 'com') atLineStart = false;
      tokens.push(tok);
    }

    while (i < n) {
      var c = src[i];
      if (c === '\n') { i++; lineStart = i; atLineStart = true; continue; }
      if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
      if (c === '\\' && (src[i + 1] === '\n' || src[i + 1] === '\r')) { i++; continue; }   // line continuation
      var start = i;
      if (c === '#') {
        while (i < n && src[i] !== '\n') i++;
        if (keepComments) push({ t: src.slice(start, i), s: start, e: i, k: 'com' });
        continue;
      }
      // String prefixes: r, b, f, u and pairs of them in Python; & and ^ in GDScript.
      var p = i;
      if (/[rRbBfFuU]/.test(c)) {
        p++;
        if (/[rRbBfF]/.test(src[p] || '')) p++;
      } else if (c === '&' || c === '^') {
        p++;
      }
      var q = src[p];
      if (q === '"' || q === "'") {
        var triple = src.substr(p, 3) === q + q + q;
        var closed = false;
        i = p + (triple ? 3 : 1);
        while (i < n) {
          if (src[i] === '\\') { i += 2; continue; }
          if (triple) {
            if (src.substr(i, 3) === q + q + q) { i += 3; closed = true; break; }
          } else {
            if (src[i] === '\n') break;
            if (src[i] === q) { i++; closed = true; break; }
          }
          i++;
        }
        if (i > n) i = n;
        push({ t: src.slice(start, i), s: start, e: i, k: 'str', open: !closed });
        continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        while (i < n && /[A-Za-z0-9_]/.test(src[i])) i++;
        push({ t: src.slice(start, i), s: start, e: i, k: 'id' });
        continue;
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        i++;
        while (i < n) {
          if (/[0-9A-Za-z_.]/.test(src[i])) { i++; continue; }
          if ((src[i] === '+' || src[i] === '-') && /[eE]/.test(src[i - 1]) && /[0-9]/.test(src[i + 1] || '')) { i++; continue; }
          break;
        }
        push({ t: src.slice(start, i), s: start, e: i, k: 'num' });
        continue;
      }
      var op = null;
      for (var j = 0; j < OPERATORS.length; j++) {
        if (src.startsWith(OPERATORS[j], i)) { op = OPERATORS[j]; break; }
      }
      if (!op) op = c;
      i += op.length;
      push({ t: op, s: start, e: i, k: 'op' });
      if (op === '(' || op === '[' || op === '{') depth++;
      else if ((op === ')' || op === ']' || op === '}') && depth > 0) depth--;
    }
    return tokens;
  }

  function isLayout(tok) {
    return tok.k === 'nl' || tok.k === 'ind' || tok.k === 'ded';
  }

  function codeTokens(src) {
    return tokenize(src).filter(function (tok) { return !isLayout(tok); });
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

  // The first piece of real code at or after position i, for messages about layout.
  function nextCode(tokens, i) {
    while (i < tokens.length && isLayout(tokens[i])) i++;
    return tokens[i] ? '`' + tokens[i].t + '`' : 'this line';
  }

  function describeError(exp, typed, i) {
    var want = exp[i];
    var got = typed[i];
    var q = '`' + got.t + '`';

    // Layout first: these are the mistakes that are new to students coming from a language with braces.
    if (want.k === 'nl' && !isLayout(got)) {
      return { kind: 'newline', message: q + ' belongs on a new line. Press Enter before it.' };
    }
    if (got.k === 'nl' && !isLayout(want)) {
      return { kind: 'newline', message: 'This line is not finished. `' + want.t + '` comes next, on the same line.' };
    }
    if (want.k === 'ind' && got.k !== 'ind') {
      return { kind: 'indent', message: 'Indent this line one level. The line above ends with `:`, so the code under it moves in (press Tab).' };
    }
    if (got.k === 'ind' && want.k !== 'ind') {
      return { kind: 'indent', message: 'The line starting with ' + nextCode(typed, i) + ' is indented too far. Line it up with the line above.' };
    }
    if (want.k === 'ded' && got.k !== 'ded') {
      return { kind: 'indent', message: 'The line starting with ' + nextCode(typed, i) + ' is still inside the block above. Move it back out one level.' };
    }
    if (got.k === 'ded' && want.k !== 'ded') {
      return { kind: 'indent', message: 'The line starting with ' + nextCode(typed, i) + ' has moved back out too far. It belongs in the same block as the line above.' };
    }

    if (want.t.toLowerCase() === got.t.toLowerCase()) {
      return { kind: 'case', message: 'Capital letters matter here. Check them in ' + q + '.' };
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
      if (want.t.slice(1, -1) === got.t.slice(1, -1) || want.t.replace(/['"]/g, '') === got.t.replace(/['"]/g, '')) {
        return { kind: 'string', message: 'Use the same kind of quote marks as the example around ' + q + '.' };
      }
      return { kind: 'string', message: 'The text inside the quotes has to match exactly, capitals and spaces included.' };
    }
    if (want.k === 'num' && got.k === 'num') {
      return { kind: 'number', message: 'Check the number ' + q + '. `5` is a whole number and `5.0` is a decimal, so they are not the same.' };
    }
    if (want.k === 'id' && got.k === 'id' && editDistance(want.t, got.t) <= 2) {
      return { kind: 'spelling', message: 'Check the spelling of ' + q + '.' };
    }
    if (want.k === 'op' && got.k === 'op') {
      return { kind: 'symbol', message: q + ' is the wrong symbol here.' };
    }
    return { kind: 'wrong', message: q + ' is not what goes here.' };
  }

  // Where to draw the error: a layout token with no spaces to mark points at the code after it.
  function errorRange(typed, i) {
    var got = typed[i];
    if (isLayout(got) && got.e === got.s) {
      var j = i;
      while (j < typed.length && isLayout(typed[j])) j++;
      if (typed[j]) return { s: typed[j].s, e: typed[j].e };
    }
    return { s: got.s, e: got.e };
  }

  // Compares typed text against the expected tokens.
  //   status 'complete': everything matches.
  //   status 'partial':  correct so far, not finished.
  //   status 'error':    errorAt is the {s, e} range of the first wrong piece in the typed text.
  function check(expected, typedText) {
    var typed = tokenize(typedText);
    var total = expected.length;
    var endsOnToken = typed.length > 0 && typed[typed.length - 1].e === typedText.length;
    for (var i = 0; i < typed.length; i++) {
      var got = typed[i];
      if (i >= total) {
        return {
          status: 'error', matched: total, total: total, errorAt: errorRange(typed, i), kind: 'extra',
          message: 'This step is already complete before ' + nextCode(typed, i) + '. Remove the extra code.'
        };
      }
      var want = expected[i];
      if (got.t === want.t && got.k === want.k && !got.open) continue;
      var isLast = i === typed.length - 1;
      if (isLast && endsOnToken && !isLayout(got) && !isLayout(want) && want.t.length > got.t.length && want.t.startsWith(got.t)) {
        return { status: 'partial', matched: i, total: total };
      }
      var err = describeError(expected, typed, i);
      return { status: 'error', matched: i, total: total, errorAt: errorRange(typed, i), kind: err.kind, message: err.message };
    }
    if (typed.length === total) return { status: 'complete', matched: total, total: total };
    return { status: 'partial', matched: typed.length, total: total };
  }

  // What to tell a student who pressed Enter on a correct but unfinished step.
  function describeUnfinished(expected, matched) {
    var rest = expected.slice(matched);
    var code = rest.filter(function (tok) { return !isLayout(tok); }).map(function (tok) { return tok.t; });
    if (code.length === 1 && code[0] === ':') return 'Almost. The line needs a colon `:` at the end.';
    if (code.length && code.every(function (t) { return /^[)\]},:]$/.test(t); })) {
      return 'Almost. You still need to close it off with `' + code.join(' ') + '`.';
    }
    var lines = rest.filter(function (tok) { return tok.k === 'nl'; }).length;
    if (lines > 0) {
      return 'Right so far, but not finished. ' + lines + ' more line' + (lines === 1 ? '' : 's') + ' to go.';
    }
    return 'Right so far, but not finished. ' + code.length + ' more piece' + (code.length === 1 ? '' : 's') + ' to go.';
  }

  // Compares a whole pasted file against the expected code. Comments and spacing inside a line never
  // count. Line breaks and indentation do. Returns the same shapes as the C# checker.
  function checkFile(expectedSrc, pastedText) {
    var pasted = String(pastedText).replace(/\r\n?/g, '\n');
    var expected = tokenize(expectedSrc);
    var typed = tokenize(pasted);
    if (typed.length === 0) return { status: 'empty' };

    function where(text, offset) {
      var line = text.slice(0, offset).split('\n').length;
      return { line: line, lineText: text.split('\n')[line - 1].trim() };
    }
    function result(status, at, extra) {
      var out = where(pasted, at);
      out.status = status;
      for (var key in extra) out[key] = extra[key];
      return out;
    }

    for (var i = 0; i < typed.length; i++) {
      var got = typed[i];
      if (i >= expected.length) {
        return result('extra', errorRange(typed, i).s, { message: 'The file should end before ' + nextCode(typed, i) + '. Remove the extra code.' });
      }
      if (got.t === expected[i].t && got.k === expected[i].k && !got.open) continue;
      return result('wrong', errorRange(typed, i).s, { message: describeError(expected, typed, i).message });
    }
    if (typed.length === expected.length) return { status: 'match' };
    var next = expected[typed.length];
    while (isLayout(next) && expected[expected.indexOf(next) + 1]) next = expected[expected.indexOf(next) + 1];
    return result('short', typed[typed.length - 1].s, { expectedLine: where(expectedSrc, next.s).lineText });
  }

  // True when the code contains the fragment, piece for piece, wherever it sits and however it is
  // spaced or indented. Used for "your program must have this" checks on code the student designed.
  function containsCode(src, fragment) {
    var hay = codeTokens(String(src));
    var need = codeTokens(String(fragment));
    if (need.length === 0) return true;
    for (var i = 0; i + need.length <= hay.length; i++) {
      var j = 0;
      while (j < need.length && hay[i + j].t === need[j].t) j++;
      if (j === need.length) return true;
    }
    return false;
  }

  // True when pasted console output contains the expected text. Runs of spaces and line breaks count as one space.
  function outputHas(output, expected) {
    var squash = function (text) { return String(text).replace(/\s+/g, ' ').trim(); };
    var want = squash(expected);
    return want === '' || squash(output).indexOf(want) !== -1;
  }

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Syntax-highlighted HTML for Python or GDScript source. errorAt optionally marks a bad range.
  function highlight(src, errorAt) {
    var tokens = tokenize(src, true);
    var out = '';
    var pos = 0;
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      if (isLayout(tok)) {
        // Wrong indentation is marked on the spaces themselves, so the student can see where it is.
        if (errorAt && tok.s === errorAt.s && tok.e === errorAt.e && tok.e > tok.s && tok.s >= pos) {
          out += escapeHtml(src.slice(pos, tok.s)) + '<span class="tk-err">' + escapeHtml(src.slice(tok.s, tok.e)) + '</span>';
          pos = tok.e;
        }
        continue;
      }
      out += escapeHtml(src.slice(pos, tok.s));
      var cls = '';
      if (tok.k === 'com') cls = 'tk-com';
      else if (tok.k === 'str') cls = 'tk-str';
      else if (tok.k === 'num') cls = 'tk-num';
      else if (tok.k === 'id' && KEYWORDS.has(tok.t)) cls = 'tk-kw';
      else if (tok.k === 'id' && /^[A-Z]/.test(tok.t) && /[a-z]/.test(tok.t)) cls = 'tk-type';
      if (errorAt && tok.s === errorAt.s && tok.e === errorAt.e) cls += ' tk-err';
      // A triple-quoted string can span lines. Wrap each line separately so callers can split on newlines.
      out += cls ? tok.t.split('\n').map(function (piece) {
        return '<span class="' + cls.trim() + '">' + escapeHtml(piece) + '</span>';
      }).join('\n') : escapeHtml(tok.t);
      pos = tok.e;
    }
    return out + escapeHtml(src.slice(pos));
  }

  var api = {
    tokenize: tokenize, check: check, checkFile: checkFile, containsCode: containsCode, outputHas: outputHas, describeUnfinished: describeUnfinished,
    highlight: highlight, escapeHtml: escapeHtml, indented: true
  };
  // See the note at the end of checker.js: both checkers can be loaded on one page.
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.Checkers = root.Checkers || {};
    root.Checkers.indent = api;
    if (!root.Checker) root.Checker = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
