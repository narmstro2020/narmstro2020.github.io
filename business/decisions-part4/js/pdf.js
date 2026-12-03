/* Decisions, Decisions, Decisions — the turn-in sheet as a downloaded PDF.
   app.js hands this a plain description of the finished activity and it draws the pages.
   The two libraries in js/vendor/ (jsPDF and its table plugin) load the first time a
   student presses the button, so the activity itself stays light. */
(function () {
  'use strict';

  var LIBS = ['js/vendor/jspdf.umd.min.js', 'js/vendor/jspdf.plugin.autotable.min.js'];
  var INK = [20, 35, 59];
  var GREY = [95, 102, 115];
  var RULE = [200, 204, 212];
  var POS = [26, 127, 75];
  var NEG = [179, 38, 30];
  var MARGIN = 43;   // 0.6 inch

  var loading = null;
  function loadLibraries() {
    if (window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API.autoTable) return Promise.resolve();
    if (!loading) {
      loading = LIBS.reduce(function (chain, src) {
        return chain.then(function () {
          return new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = function () { reject(new Error('Could not load ' + src)); };
            document.head.appendChild(s);
          });
        });
      }, Promise.resolve()).catch(function (err) { loading = null; throw err; });
    }
    return loading;
  }

  // The built-in PDF fonts only cover Western European characters. Swap the common
  // look-alikes, drop emoji, and mark anything else with "?" so nothing prints as garbage.
  var KEEP = '‘’“”–—•…€';
  function clean(text) {
    return String(text == null ? '' : text)
      .replace(/−/g, '-')
      .replace(/\r\n?/g, '\n')
      .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uFE00-\uFE0F\u200D]/g, '')
      .replace(/[^\n\x20-\x7E\xA0-\xFF]/g, function (ch) { return KEEP.indexOf(ch) >= 0 ? ch : '?'; });
  }
  function money(n) {
    return (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US');
  }
  function signed(n) {
    return (n > 0 ? '+' : '') + money(n);
  }
  function toneColor(n) {
    return n > 0 ? POS : n < 0 ? NEG : INK;
  }

  function build(model) {
    var doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'letter' });
    var pageW = doc.internal.pageSize.getWidth();
    var pageH = doc.internal.pageSize.getHeight();
    var width = pageW - MARGIN * 2;
    var y = MARGIN;

    function room(needed) {
      if (y + needed > pageH - MARGIN - 18) { doc.addPage(); y = MARGIN; }
    }
    function heading(text, size) {
      room(60);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(size || 13);
      doc.setTextColor(INK[0], INK[1], INK[2]);
      doc.text(clean(text), MARGIN, y + (size || 13));
      y += (size || 13) + 8;
    }
    function paragraph(text) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(GREY[0], GREY[1], GREY[2]);
      var lines = doc.splitTextToSize(clean(text), width);
      room(lines.length * 13 + 4);
      doc.text(lines, MARGIN, y + 10);
      y += lines.length * 13 + 4;
    }
    function table(options) {
      options.startY = y;
      options.margin = { left: MARGIN, right: MARGIN, top: MARGIN, bottom: MARGIN + 14 };
      options.theme = 'grid';
      options.styles = Object.assign({
        font: 'helvetica', fontSize: 9, cellPadding: 4, overflow: 'linebreak',
        textColor: INK, lineColor: RULE, lineWidth: 0.5, valign: 'top'
      }, options.styles);
      options.headStyles = { fillColor: INK, textColor: 255, fontStyle: 'bold' };
      options.rowPageBreak = 'avoid';
      doc.autoTable(options);
      y = doc.lastAutoTable.finalY + 16;
    }

    /* ----- who and when ----- */
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(GREY[0], GREY[1], GREY[2]);
    doc.text(clean(model.title + (model.course ? '  |  ' + model.course : '')), MARGIN, y + 8);
    y += 22;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(clean(model.name || '(no name)') + (model.period ? ', period ' + clean(model.period) : ''), MARGIN, y + 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(GREY[0], GREY[1], GREY[2]);
    doc.text(clean('Finished ' + model.when + '  |  Attempt ' + model.attempts), pageW - MARGIN, y + 14, { align: 'right' });
    y += 24;
    doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
    doc.setLineWidth(1);
    doc.line(MARGIN, y, pageW - MARGIN, y);
    y += 14;

    /* ----- final balance ----- */
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(clean(model.partTitle + ' final balance'), MARGIN, y + 10);
    y += 18;
    var color = toneColor(model.finalBalance);
    doc.setFontSize(32);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(money(model.finalBalance), MARGIN, y + 28);
    y += 40;
    var change = model.finalBalance - model.startBalance;
    paragraph('You started with ' + money(model.startBalance) + ' and ended ' +
      (change === 0 ? 'exactly where you began.' : money(Math.abs(change)) + (change > 0 ? ' ahead.' : ' behind.')));
    y += 6;

    /* ----- chart of the balance ----- */
    var values = [model.startBalance].concat(model.rows.map(function (r) { return r.balance; }));
    var low = Math.min.apply(null, values.concat([0]));
    var high = Math.max.apply(null, values.concat([0]));
    if (high === low) high = low + 1;
    var chartH = 110, labelW = 58;
    var left = MARGIN + labelW, right = pageW - MARGIN - 6, top = y + 6, bottom = y + chartH;
    function px(i) { return left + (right - left) * i / (values.length - 1 || 1); }
    function py(v) { return bottom - (bottom - top) * (v - low) / (high - low); }
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(GREY[0], GREY[1], GREY[2]);
    doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
    doc.setLineWidth(0.5);
    // Label the top, the bottom and $0, skipping a label that would sit on top of another.
    var labelled = [];
    [high, low, 0].forEach(function (v) {
      if (labelled.indexOf(v) >= 0) return;
      doc.line(left, py(v), right, py(v));
      var clear = labelled.every(function (other) { return Math.abs(py(other) - py(v)) >= 10; });
      if (clear) doc.text(money(v), left - 6, py(v) + 3, { align: 'right' });
      labelled.push(v);
    });
    doc.setDrawColor(INK[0], INK[1], INK[2]);
    doc.setLineWidth(1.4);
    for (var i = 1; i < values.length; i++) doc.line(px(i - 1), py(values[i - 1]), px(i), py(values[i]));
    doc.setFillColor(INK[0], INK[1], INK[2]);
    values.forEach(function (v, index) { doc.circle(px(index), py(v), 1.8, 'F'); });
    doc.text('Start', left, bottom + 12);
    doc.text('Situation ' + model.rows.length, right, bottom + 12, { align: 'right' });
    doc.text('Your balance after each situation', (left + right) / 2, bottom + 12, { align: 'center' });
    y = bottom + 28;

    /* ----- score sheet ----- */
    heading('Score sheet');
    table({
      head: [['No.', 'Situation', 'Choice', 'Amount', 'Balance']],
      body: [['', clean(model.startLabel), '', '', money(model.startBalance)]].concat(model.rows.map(function (r) {
        return [String(r.n), clean(r.type + ': ' + r.topic), clean(r.mark), signed(r.amount), money(r.balance)];
      })),
      styles: { fontSize: 8.5, cellPadding: 3 },
      columnStyles: {
        0: { cellWidth: 30, halign: 'right' }, 2: { cellWidth: 56 },
        3: { cellWidth: 68, halign: 'right' }, 4: { cellWidth: 72, halign: 'right', fontStyle: 'bold' }
      },
      didParseCell: function (data) {
        if (data.section === 'head' && data.column.index >= 3) data.cell.styles.halign = 'right';
        if (data.section !== 'body' || data.row.index === 0) return;
        var row = model.rows[data.row.index - 1];
        if (data.column.index === 3) data.cell.styles.textColor = toneColor(row.amount);
        if (data.column.index === 4) data.cell.styles.textColor = toneColor(row.balance);
      }
    });

    /* ----- decisions and reasons ----- */
    heading('Your decisions and reasons');
    table({
      head: [['Decision', 'Choice', 'Why']],
      body: model.reasons.map(function (r) { return [clean(r.decision), clean(r.choice), clean(r.why)]; }),
      columnStyles: { 0: { cellWidth: 130, fontStyle: 'bold' }, 1: { cellWidth: 150 } }
    });

    /* ----- reflection ----- */
    if (model.reflection) {
      heading('Reflection');
      heading('Which decisions might you have made differently?', 11);
      table({
        head: [['Decision', 'Why would you change it?']],
        body: model.reflection.change.map(function (r) { return [clean(r.decision), clean(r.why)]; }),
        bodyStyles: { minCellHeight: 30 },
        columnStyles: { 0: { cellWidth: 160, fontStyle: 'bold' } }
      });
      heading('What did you not know or not think about?', 11);
      table({
        head: [['Decision', 'A factor you missed']],
        body: model.reflection.factors.map(function (r) { return [clean(r.decision), clean(r.text)]; }),
        bodyStyles: { minCellHeight: 30 },
        columnStyles: { 0: { cellWidth: 160, fontStyle: 'bold' } }
      });
    }

    /* ----- page footers ----- */
    var pages = doc.internal.getNumberOfPages();
    for (var p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(GREY[0], GREY[1], GREY[2]);
      doc.text(clean((model.name || '') + '  |  ' + model.partTitle + '  |  Attempt ' + model.attempts), MARGIN, pageH - 24);
      doc.text('Page ' + p + ' of ' + pages, pageW - MARGIN, pageH - 24, { align: 'right' });
    }
    return doc;
  }

  function fileName(model) {
    var who = clean(model.name || 'student').replace(/[^A-Za-z0-9]+/g, ' ').trim().replace(/ /g, '-') || 'student';
    var what = clean(model.title).replace(/[^A-Za-z0-9]+/g, ' ').trim().replace(/ /g, '-');
    return what + '-' + who + '.pdf';
  }

  window.DecisionsPDF = {
    // Builds the PDF and saves it to the student's Downloads. Rejects if the libraries cannot load.
    download: function (model) {
      return loadLibraries().then(function () {
        build(model).save(fileName(model));
      });
    }
  };
})();
