// C#, Java and JavaScript line checker. Compares what a student typed against the expected code by
// tokens, so spacing, line breaks and comments never count as mistakes.
// Loaded in the browser as window.Checkers.cs, .java and .js, and by Node for the tests.
// window.Checkers.html only colors HTML samples. It checks nothing.
(function (root) {
  'use strict';

  // What differs between the languages. Everything below works from one of these.
  var CSHARP = {
    name: 'C#',
    operators: [
      '??=', '=>', '??', '?.', '?[', '::', '++', '--', '&&', '||', '==', '!=', '<=', '>=',
      '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '->', '..'
    ],
    stringPrefixes: true,    // $"..." and @"..."
    annotations: false,
    keywords: new Set(('abstract as async await base bool break byte case catch char checked class const ' +
    'continue decimal default delegate do double else enum event explicit extern false finally fixed float ' +
    'for foreach get goto if implicit in init int interface internal is lock long namespace new null object ' +
    'operator out override params partial private protected public readonly record ref return sbyte sealed ' +
    'set short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked ' +
    'unsafe ushort using value var virtual void volatile when where while yield').split(' '))
  };

  var JAVA = {
    name: 'Java',
    operators: [
      '...', '->', '::', '++', '--', '&&', '||', '==', '!=', '<=', '>=',
      '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^='
    ],
    stringPrefixes: false,
    annotations: true,       // @Override and the like
    keywords: new Set(('abstract assert boolean break byte case catch char class const continue ' +
      'default do double else enum extends final finally float for goto if implements import ' +
      'instanceof int interface long native new package private protected public record return ' +
      'short static strictfp super switch synchronized this throw throws transient try var void ' +
      'volatile while true false null').split(' '))
  };

  var JAVASCRIPT = {
    name: 'JavaScript',
    operators: [
      '>>>=', '===', '!==', '**=', '...', '&&=', '||=', '??=', '<<=', '>>=', '>>>',
      '=>', '??', '?.', '++', '--', '&&', '||', '==', '!=', '<=', '>=', '**',
      '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^='
    ],
    stringPrefixes: false,
    annotations: false,
    templates: true,         // `Hello ${name}`, which may span lines
    keywords: new Set(('async await break case catch class const continue debugger default delete do else ' +
      'export extends false finally for function if import in instanceof let new null of return static super ' +
      'switch this throw true try typeof undefined var void while yield').split(' '))
  };

  function checkerFor(LANG) {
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
        // C# string prefixes: $"..." (interpolated), @"..." (verbatim) and both together.
        var prefix = 0;
        if (LANG.stringPrefixes) {
          if ((c === '$' || c === '@') && src[i + 1] === '"') prefix = 1;
          else if ((c === '$' && src[i + 1] === '@' || c === '@' && src[i + 1] === '$') && src[i + 2] === '"') prefix = 2;
        }
        if (prefix && src.slice(i, i + prefix).indexOf('@') !== -1) {
          // Verbatim: backslashes are plain text, "" is a quote, and the string may span lines.
          i += prefix + 1;
          var ended = false;
          while (i < n) {
            if (src[i] === '"' && src[i + 1] === '"') { i += 2; continue; }
            if (src[i] === '"') { i++; ended = true; break; }
            i++;
          }
          tokens.push({ t: src.slice(start, i), s: start, e: i, k: 'str', open: !ended });
          continue;
        }
        if (prefix) { i += prefix; c = '"'; }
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
        if (LANG.templates && c === '`') {
          // A template string is one token, up to its closing backtick. Code inside ${ } may hold
          // strings and braces of its own.
          var depth = 0;
          var done = false;
          i++;
          while (i < n) {
            if (src[i] === '\\') { i += 2; continue; }
            if (depth === 0 && src[i] === '`') { i++; done = true; break; }
            if (depth === 0 && src[i] === '$' && src[i + 1] === '{') { depth = 1; i += 2; continue; }
            if (depth > 0 && src[i] === '{') depth++;
            if (depth > 0 && src[i] === '}') depth--;
            i++;
          }
          if (i > n) i = n;
          tokens.push({ t: src.slice(start, i), s: start, e: i, k: 'str', open: !done });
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
        for (var j = 0; j < LANG.operators.length; j++) {
          if (src.startsWith(LANG.operators[j], i)) { op = LANG.operators[j]; break; }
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
      if (LANG.templates && want.k === 'str' && (got.k === 'chr' || got.k === 'str') && want.t[0] !== got.t[0]) {
        return { kind: 'quotes', message: want.t[0] === '`' ? 'Use backticks here, the key to the left of the 1.' : 'Use double quotation marks here, to match the step.' };
      }
      if (want.t.toLowerCase() === got.t.toLowerCase()) {
        return { kind: 'case', message: LANG.name + ' is case-sensitive. Check the capital letters in ' + q + '.' };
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
        if (LANG.templates) return { kind: 'number', message: 'Check the number ' + q + '.' };
        return { kind: 'number', message: 'Check the number ' + q + '. In ' + LANG.name + ' `0` is an int and `0.0` is a double, so they are not the same.' };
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

    // Compares a whole pasted file against the expected code, for the "check your file" step.
    // Comments, spacing and line breaks never count. Returns:
    //   { status: 'match' }
    //   { status: 'empty' }
    //   { status: 'wrong', line, lineText, message }     the first piece that differs, by line in the paste
    //   { status: 'short', line, lineText, expectedLine } the paste is right so far but stops early
    //   { status: 'extra', line, lineText, message }     the paste carries on after the expected code ends
    // line is 1-based. expectedLine is the line of expected code that should come next.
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
          return result('extra', got.s, { message: 'The file should end before `' + got.t + '`. Remove the extra code.' });
        }
        if (got.t === expected[i].t && !got.open) continue;
        return result('wrong', got.s, { message: describeError(expected, typed, i).message });
      }
      if (typed.length === expected.length) return { status: 'match' };
      var next = expected[typed.length];
      return result('short', typed[typed.length - 1].s, { expectedLine: where(expectedSrc, next.s).lineText });
    }

    // True when the code contains the fragment, token for token, wherever it sits and however it is spaced.
    // Used for "your program must have this piece" checks on code the student designed.
    function containsCode(src, fragment) {
      var hay = tokenize(String(src));
      var need = tokenize(String(fragment));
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

    // Syntax-highlighted HTML for source code. errorAt optionally marks a bad range.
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
        else if (tok.k === 'id' && LANG.keywords.has(tok.t)) cls = 'tk-kw';
        else if (tok.k === 'id' && /^[A-Z]/.test(tok.t) && /[a-z]/.test(tok.t)) cls = 'tk-type';
        else if (LANG.annotations && tok.k === 'id' && tokens[i - 1] && tokens[i - 1].t === '@') cls = 'tk-ann';
        if (errorAt && tok.s === errorAt.s) cls += ' tk-err';
        // A block comment can span lines. Wrap each line separately so callers can split on newlines.
        out += cls ? tok.t.split('\n').map(function (piece) {
          return '<span class="' + cls.trim() + '">' + escapeHtml(piece) + '</span>';
        }).join('\n') : escapeHtml(tok.t);
        pos = tok.e;
      }
      return out + escapeHtml(src.slice(pos));
    }

    return {
      tokenize: tokenize, check: check, checkFile: checkFile, containsCode: containsCode, outputHas: outputHas, describeUnfinished: describeUnfinished,
      highlight: highlight, escapeHtml: escapeHtml
    };
  }

  var cs = checkerFor(CSHARP);
  var java = checkerFor(JAVA);
  var js = checkerFor(JAVASCRIPT);

  // HTML samples are only ever shown, so this colors them and nothing else.
  var html = Object.assign({}, cs, {
    highlight: function (src) {
      return src.split(/(<!--[\s\S]*?-->|<\/?[A-Za-z!][^>]*>)/).map(function (piece) {
        if (/^<!--/.test(piece)) {
          return piece.split('\n').map(function (line) { return '<span class="tk-com">' + cs.escapeHtml(line) + '</span>'; }).join('\n');
        }
        if (!/^<\/?[A-Za-z!]/.test(piece)) return cs.escapeHtml(piece);
        return piece.split(/("[^"]*")/).map(function (bit, index) {
          if (index % 2) return '<span class="tk-str">' + cs.escapeHtml(bit) + '</span>';
          return bit.split(/(<\/?!?[A-Za-z][A-Za-z0-9]*)/).map(function (part, k) {
            return k % 2 ? '<span class="tk-kw">' + cs.escapeHtml(part) + '</span>' : cs.escapeHtml(part);
          }).join('');
        }).join('');
      }).join('');
    }
  });
  // A page can load this checker and checker-indent.js together. Each lab then uses the one for its
  // language (window.Checkers), and the first one loaded is the course's default (window.Checker).
  if (typeof module !== 'undefined' && module.exports) module.exports = Object.assign({ java: java, js: js, html: html }, cs);
  else {
    root.Checkers = root.Checkers || {};
    root.Checkers.cs = cs;
    root.Checkers.java = java;
    root.Checkers.js = js;
    root.Checkers.html = html;
    if (!root.Checker) root.Checker = cs;
  }
})(typeof window !== 'undefined' ? window : globalThis);
