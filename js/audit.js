/* IBI Security Transport: module completion records for audit (print and PDF). */
(function () {
  "use strict";
  var ready = false;
  function boot() {
    var A = window.IBI_APP;
    if (!A || ready) return;
    ready = true;
    var CFG = window.IBI_CONFIG || {};
    var MODULES = window.IBI_MODULES || [];
    var SECTIONS = window.IBI_SECTIONS || [];
    var QUIZZES = window.IBI_QUIZZES || {};

    function esc(s) { return A.esc(s); }
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function todayISO() { return A.todayISO(); }
    function fmtDate(iso) { return A.fmtDate(iso); }
    function byId(id) { return A.byId(id); }
    function quizFor(m) { return A.quizFor(m); }
    function sectionName(sid) {
      for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === sid) return SECTIONS[i].title;
      return "";
    }
    function fmtDateTime(iso) {
      if (!iso) return "";
      var d = new Date(iso);
      if (isNaN(d.getTime())) return String(iso);
      var s = d.toLocaleString("en-US", {
        timeZone: "America/Denver",
        month: "2-digit", day: "2-digit", year: "numeric",
        hour: "numeric", minute: "2-digit"
      });
      return s + " MT";
    }
    function hashHex(s) {
      var h1 = 0x811c9dc5, h2 = 0x01000193;
      s = String(s);
      for (var i = 0; i < s.length; i++) {
        h1 ^= s.charCodeAt(i);
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= s.charCodeAt(i) + ((i + 1) * 131);
        h2 = Math.imul(h2, 16777619);
      }
      function hx(n) { return ("00000000" + (n >>> 0).toString(16)).slice(-8).toUpperCase(); }
      return hx(h1) + hx(h2);
    }
    function makeRecordId(t, m, attempt) {
      if (attempt && attempt.recordId) return attempt.recordId;
      var s = (t && t.name || "") + "|" + (t && t.empId || "") + "|" + (m && m.id || "") + "|" + (attempt && attempt.date || "");
      return "IBI-" + hashHex(s);
    }
    function recOf(t, id) {
      if (!t) return null;
      t.modules = t.modules || {};
      if (!t.modules[id]) t.modules[id] = { attempts: [] };
      if (!t.modules[id].attempts) t.modules[id].attempts = [];
      return t.modules[id];
    }
    function primaryAttempt(r) {
      if (!r || !r.attempts || !r.attempts.length) return null;
      var pass = null;
      for (var i = 0; i < r.attempts.length; i++) if (r.attempts[i].passed) pass = r.attempts[i];
      return pass || r.attempts[r.attempts.length - 1];
    }
    function hasActivity(r) {
      return !!(r && (r.completedAt || r.videoWatched || (r.attempts && r.attempts.length)));
    }
    function quizTitle(m) {
      var q = quizFor(m);
      if (!q) return "No quiz in the app for this module";
      return (m.title || "Module") + " Quiz" + (q.draft ? " (draft)" : "") + (q.sampleOnly ? " (preview sample)" : "");
    }
    function videoReadingLine(m, r) {
      var bits = [];
      if (m.video || m.videoPending) {
        if (r && r.videoWatched) bits.push("Video completed on " + fmtDateTime(r.videoWatched) + ".");
        else if (r && r.completedAt) bits.push("Video or reading completed on " + fmtDateTime(r.completedAt) + " (play-to-end was not recorded).");
        else bits.push("Video not yet recorded as completed.");
      } else if (r && r.completedAt) {
        bits.push("Reading or classroom topic marked complete on " + fmtDateTime(r.completedAt) + ".");
      } else {
        bits.push("No video in the app. Completion of the reading or classroom session has not been recorded.");
      }
      return bits.join(" ");
    }
    function resultWord(r, att) {
      if (att) return att.passed ? "PASS" : "FAIL";
      if (r && r.completedAt && !(r.attempts && r.attempts.length)) return "COMPLETE";
      return "NOT STARTED";
    }

    function attemptAnswersHTML(att) {
      if (!att) return "<p class='small muted'>No quiz attempt is on file for this module.</p>";
      if (!att.answers || !att.answers.length) {
        return "<p class='small muted'>Question-level answers were not stored for this attempt (it was taken before version 1.4). The score, date, and pass or fail result are still on file.</p>";
      }
      var h = "<ol class='audit-qs'>";
      att.answers.forEach(function (a, i) {
        var ok = !!a.correct;
        h += "<li class='" + (ok ? "ok" : "bad") + "'><div class='aq-q'>" + esc(a.q) + "</div>";
        h += "<div class='aq-a'>Trainee's answer: <span class='" + (ok ? "ok" : "bad") + "'>" + esc(a.selectedText == null || a.selectedText === "" ? "(no answer recorded)" : a.selectedText) + "</span> " +
          "<span class='aq-mark " + (ok ? "ok" : "bad") + "'>" + (ok ? "Correct" : "Incorrect") + "</span></div>";
        if (!ok) h += "<div class='aq-c'>Correct answer: " + esc(a.correctText == null ? "" : a.correctText) + "</div>";
        h += "</li>";
      });
      return h + "</ol>";
    }

    function recordHTML(t, m, opts) {
      opts = opts || {};
      var r = t && t.modules && t.modules[m.id];
      var att = primaryAttempt(r);
      var rid = makeRecordId(t, m, att || { date: (r && (r.completedAt || r.videoWatched)) || "" });
      if (att && !att.recordId) att.recordId = rid;
      var q = quizFor(m);
      var result = resultWord(r, att);
      var scoreTxt = att ? att.score + "%" : (r && r.bestScore != null ? r.bestScore + "%" : "—");
      var attempts = (r && r.attempts) ? r.attempts : [];
      var h = "<article class='audit-sheet' data-module='" + esc(m.id) + "' data-record='" + esc(rid) + "'>";
      h += "<header class='audit-head'><img src='img/brand/logo-shield-black.svg' alt='IBI' class='audit-logo'>" +
        "<div><p class='co'>" + esc(CFG.company) + "</p><p class='div'>" + esc(CFG.companyLine2) + "</p>" +
        "<h1>Module Completion Record</h1><p class='sub'>" + esc(CFG.branch) + "</p></div></header>";
      h += "<div class='audit-banner " + result.toLowerCase().replace(" ", "-") + "'>" + result + "</div>";
      h += "<table class='audit-meta'><tbody>" +
        "<tr><th>Trainee name</th><td>" + esc(t && t.name ? t.name : "(not signed in)") + "</td><th>Employee ID</th><td>" + esc(t && t.empId ? t.empId : "—") + "</td></tr>" +
        "<tr><th>Module</th><td colspan='3'>" + esc(m.title) + (m.logLabel && m.logLabel !== m.title ? " <span class='muted'>(Training Log: " + esc(m.logLabel) + ")</span>" : "") + "</td></tr>" +
        "<tr><th>Section</th><td>" + esc(sectionName(m.section) || m.section || "—") + "</td><th>Scheduled time</th><td>" + (m.minutes != null ? esc(String(m.minutes)) + " minutes" : "Not on the official hour totals") + "</td></tr>" +
        "<tr><th>Record ID</th><td colspan='3'><code>" + esc(rid) + "</code></td></tr>" +
        "<tr><th>Record issued</th><td colspan='3'>" + esc(fmtDateTime(new Date().toISOString())) + "</td></tr>" +
        "</tbody></table>";
      h += "<h2>Video or reading</h2><p>" + esc(videoReadingLine(m, r)) + "</p>";
      h += "<h2>Quiz or test</h2>";
      h += "<p><b>" + esc(quizTitle(m)) + "</b>. Pass mark: " + esc(String(CFG.passMark)) + "%.</p>";
      if (att) {
        h += "<p>Result on file: <b>" + result + "</b> with a score of <b>" + esc(String(scoreTxt)) + "</b> (" + att.correct + " of " + att.total + " correct) on " + esc(fmtDateTime(att.date)) + ". " +
          attempts.length + " attempt" + (attempts.length === 1 ? "" : "s") + " on record. Best score: " + (r.bestScore != null ? r.bestScore + "%" : "—") + ".</p>";
      } else if (r && r.completedAt) {
        h += "<p>This topic was marked complete on " + esc(fmtDateTime(r.completedAt)) + ". There is no scored quiz in the app for this module.</p>";
      } else {
        h += "<p>No quiz attempt is on file yet.</p>";
      }
      if (attempts.length) {
        h += "<table class='audit-attempts'><thead><tr><th>#</th><th>Date and time (MT)</th><th>Score</th><th>Result</th><th>Record ID</th></tr></thead><tbody>";
        attempts.forEach(function (a, i) {
          var id = makeRecordId(t, m, a);
          h += "<tr><td>" + (i + 1) + "</td><td>" + esc(fmtDateTime(a.date)) + "</td><td>" + a.score + "% (" + a.correct + "/" + a.total + ")</td><td>" + (a.passed ? "PASS" : "FAIL") + "</td><td><code>" + esc(id) + "</code></td></tr>";
        });
        h += "</tbody></table>";
      }
      if (att) {
        h += "<h2>Questions and answers</h2><p class='small muted'>The questions below are from the " + (att.passed ? "passing" : "most recent") + " attempt (attempt " + (attempts.indexOf(att) + 1) + " of " + attempts.length + ").</p>";
        h += attemptAnswersHTML(att);
        attempts.forEach(function (a, i) {
          if (a === att) return;
          h += "<h3 class='audit-sub'>Attempt " + (i + 1) + " (" + (a.passed ? "PASS" : "FAIL") + ", " + a.score + "% on " + esc(fmtDateTime(a.date)) + ")</h3>";
          h += attemptAnswersHTML(a);
        });
      }
      h += "<div class='audit-signs'><div class='sig'><div class='line'>";
      if (t && t.signature) h += "<img src='" + t.signature + "' alt='Trainee signature'>";
      h += "</div><p>Trainee signature" + (t && t.signature ? " (signed electronically)" : "") + "</p><p>Date: " + (t && t.signedDate ? esc(fmtDate(t.signedDate + "T12:00:00")) : "______________") + "</p></div>";
      h += "<div class='sig'><div class='line'></div><p>Trainer or Branch Manager signature</p><p>Date: ______________</p></div></div>";
      h += "<p class='audit-foot'>This printed page or saved PDF is the audit record. On-screen history lives only in this browser on this computer and is not a backup. Email the PDF to " + esc(CFG.emailToNames) + " and keep a copy in the employee's personnel file. Generated by the IBI training app, version " + esc(CFG.version) + ". Record ID " + esc(rid) + ".</p>";
      h += "</article>";
      return h;
    }

    function coverHTML(t, ids) {
      var h = "<article class='audit-sheet audit-cover'>";
      h += "<header class='audit-head'><img src='img/brand/logo-shield-black.svg' alt='IBI' class='audit-logo'>" +
        "<div><p class='co'>" + esc(CFG.company) + "</p><p class='div'>" + esc(CFG.companyLine2) + "</p>" +
        "<h1>Training Completion Records</h1><p class='sub'>" + esc(CFG.branch) + "</p></div></header>";
      h += "<table class='audit-meta'><tbody>" +
        "<tr><th>Trainee name</th><td>" + esc(t && t.name ? t.name : "—") + "</td><th>Employee ID</th><td>" + esc(t && t.empId ? t.empId : "—") + "</td></tr>" +
        "<tr><th>Issued</th><td colspan='3'>" + esc(fmtDateTime(new Date().toISOString())) + "</td></tr>" +
        "</tbody></table>";
      h += "<p>This packet is a cover summary followed by a completion record for each selected module. Pass mark for each quiz is " + esc(String(CFG.passMark)) + "%.</p>";
      h += "<table class='audit-attempts'><thead><tr><th>Module</th><th>Date</th><th>Score</th><th>Result</th><th>Attempts</th><th>Record ID</th></tr></thead><tbody>";
      (ids || []).forEach(function (id) {
        var m = byId(id); if (!m) return;
        var r = t && t.modules && t.modules[id];
        var att = primaryAttempt(r);
        var rid = hasActivity(r) ? makeRecordId(t, m, att || { date: r.completedAt || r.videoWatched || "" }) : "—";
        var date = att ? fmtDateTime(att.date) : (r && r.completedAt ? fmtDateTime(r.completedAt) : "—");
        var score = att ? att.score + "%" : (r && r.bestScore != null ? r.bestScore + "%" : "—");
        h += "<tr><td>" + esc(m.title) + "</td><td>" + esc(date) + "</td><td>" + esc(score) + "</td><td>" + resultWord(r, att) + "</td><td>" + ((r && r.attempts && r.attempts.length) || 0) + "</td><td><code>" + esc(rid) + "</code></td></tr>";
      });
      h += "</tbody></table>";
      h += "<p class='audit-foot'>This printed packet or saved PDF is the audit record. On-screen history lives only in this browser on this computer. Email the PDF to " + esc(CFG.emailToNames) + " and keep a copy in the employee's personnel file. Generated by the IBI training app, version " + esc(CFG.version) + ".</p>";
      h += "</article>";
      return h;
    }

    function packetHTML(t, ids) {
      var h = "";
      if (ids && ids.length > 1) h += coverHTML(t, ids);
      (ids || []).forEach(function (id) {
        var m = byId(id);
        if (m) h += recordHTML(t, m);
      });
      return h;
    }

    function auditRoot() {
      var el = document.getElementById("audit-print-root");
      if (!el) {
        el = document.createElement("div");
        el.id = "audit-print-root";
        document.body.appendChild(el);
      }
      return el;
    }
    function printAudit(html) {
      var root = auditRoot();
      root.innerHTML = html;
      document.body.classList.add("audit-printing");
      var done = function () {
        document.body.classList.remove("audit-printing");
        window.removeEventListener("afterprint", done);
      };
      window.addEventListener("afterprint", done);
      setTimeout(function () { window.print(); }, 50);
    }

    function safeName(s) { return String(s || "trainee").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "trainee"; }

    function makeAuditPDF(t, ids, download) {
      var J = window.jspdf && window.jspdf.jsPDF;
      if (!J) { if (A.msg) A.msg("The PDF library did not load.", "bad"); return null; }
      if (!t) return null;
      ids = ids || [];
      var doc = new J({ unit: "pt", format: "letter" });
      var W = 612, H = 792, L = 40, R = W - 40, y;
      var pages = 0;
      function newPage() {
        if (pages) doc.addPage();
        pages++;
        y = 36;
      }
      function need(h) {
        if (y + h > H - 42) {
          footer();
          newPage();
        }
      }
      function footer(rid) {
        doc.setFont("helvetica", "italic"); doc.setFontSize(7); doc.setTextColor(80);
        var line = "IBI Security Transport training, version " + CFG.version + "  ·  Page " + pages + (rid ? "  ·  Record ID " + rid : "");
        doc.text(line, L, H - 24);
        doc.setTextColor(0);
      }
      function wrap(text, width, size) {
        doc.setFontSize(size || 9);
        return doc.splitTextToSize(String(text == null ? "" : text), width);
      }
      function lines(text, width, size, leading) {
        var arr = wrap(text, width, size);
        need(arr.length * (leading || 12) + 2);
        doc.setFontSize(size || 9);
        doc.text(arr, L, y);
        y += arr.length * (leading || 12);
      }
      function headBlock(title, tRef) {
        newPage();
        if (window.IBI_LOGO_PNG) {
          try {
            var lw = 48, lh = 48 * ((window.IBI_LOGO_H || 55) / (window.IBI_LOGO_W || 82));
            doc.addImage(window.IBI_LOGO_PNG, "PNG", L, y, lw, lh);
          } catch (e) {}
        }
        doc.setFont("helvetica", "bold"); doc.setFontSize(11);
        doc.text(CFG.company || "IBI Security Transport, Inc.", L + 58, y + 14);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8);
        doc.text(CFG.companyLine2 || "", L + 58, y + 26);
        doc.setFont("helvetica", "bold"); doc.setFontSize(16);
        doc.text(title, L, y + 52);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8);
        doc.text(CFG.branch || "", L, y + 64);
        y += 76;
        doc.setFontSize(9);
        doc.text("Trainee: " + (tRef.name || "—") + "      Employee ID: " + (tRef.empId || "—"), L, y);
        y += 14;
        doc.text("Issued: " + fmtDateTime(new Date().toISOString()), L, y);
        y += 16;
      }
      function drawCover() {
        headBlock("Training Completion Records", t);
        lines("This packet is a cover summary followed by a completion record for each selected module. Pass mark for each quiz is " + CFG.passMark + "%.", R - L, 9, 12);
        y += 6;
        var cols = [L, L + 210, L + 300, L + 348, L + 400, R];
        var labels = ["Module", "Date", "Score", "Result", "Attempts", "Record ID"];
        var rh = 16;
        need(rh);
        doc.setFillColor(233, 237, 242); doc.rect(L, y, R - L, rh, "F");
        doc.setFont("helvetica", "bold"); doc.setFontSize(7);
        for (var i = 0; i < labels.length; i++) doc.text(labels[i], cols[i] + 3, y + 11);
        y += rh;
        doc.setFont("helvetica", "normal");
        ids.forEach(function (id) {
          var m = byId(id); if (!m) return;
          var r = t.modules && t.modules[id];
          var att = primaryAttempt(r);
          var rid = hasActivity(r) ? makeRecordId(t, m, att || { date: (r && (r.completedAt || r.videoWatched)) || "" }) : "—";
          var date = att ? fmtDateTime(att.date) : (r && r.completedAt ? fmtDateTime(r.completedAt) : "—");
          var score = att ? att.score + "%" : (r && r.bestScore != null ? r.bestScore + "%" : "—");
          var titleLines = wrap(m.title, cols[1] - cols[0] - 6, 7);
          var h = Math.max(rh, 4 + titleLines.length * 9);
          need(h);
          doc.setDrawColor(180); doc.setLineWidth(0.4);
          doc.rect(L, y, R - L, h);
          doc.setFontSize(7);
          doc.text(titleLines, cols[0] + 3, y + 10);
          doc.text(String(date), cols[1] + 3, y + 10);
          doc.text(String(score), cols[2] + 3, y + 10);
          doc.text(resultWord(r, att), cols[3] + 3, y + 10);
          doc.text(String((r && r.attempts && r.attempts.length) || 0), cols[4] + 3, y + 10);
          doc.text(rid, cols[5] + 3, y + 10);
          y += h;
        });
        y += 14;
        doc.setFont("helvetica", "italic"); doc.setFontSize(8);
        lines("This printed packet or saved PDF is the audit record. On-screen history lives only in this browser on this computer. Email the PDF to " + CFG.emailToNames + " and keep a copy in the employee's personnel file.", R - L, 8, 11);
        footer();
      }
      function drawRecord(m) {
        var r = t.modules && t.modules[m.id];
        var att = primaryAttempt(r);
        var rid = makeRecordId(t, m, att || { date: (r && (r.completedAt || r.videoWatched)) || "" });
        headBlock("Module Completion Record", t);
        var result = resultWord(r, att);
        doc.setFont("helvetica", "bold"); doc.setFontSize(14);
        if (result === "PASS" || result === "COMPLETE") doc.setTextColor(20, 110, 50);
        else if (result === "FAIL") doc.setTextColor(160, 20, 20);
        doc.text(result, R, y - 16, { align: "right" });
        doc.setTextColor(0);
        doc.setFont("helvetica", "normal"); doc.setFontSize(9);
        lines("Module: " + m.title, R - L, 10, 13);
        if (m.logLabel && m.logLabel !== m.title) lines("Training Log line: " + m.logLabel, R - L, 9, 12);
        lines("Section: " + (sectionName(m.section) || m.section || "—") + (m.minutes != null ? "   ·   Scheduled time: " + m.minutes + " minutes" : "   ·   Not on the official hour totals"), R - L, 9, 12);
        lines("Record ID: " + rid, R - L, 9, 12);
        y += 4;
        doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text("Video or reading", L, y); y += 14;
        doc.setFont("helvetica", "normal");
        lines(videoReadingLine(m, r), R - L, 9, 12);
        y += 4;
        doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text("Quiz or test", L, y); y += 14;
        doc.setFont("helvetica", "normal");
        lines(quizTitle(m) + ". Pass mark: " + CFG.passMark + "%.", R - L, 9, 12);
        if (att) {
          var attempts = r.attempts || [];
          lines("Result on file: " + result + " with a score of " + att.score + "% (" + att.correct + " of " + att.total + " correct) on " + fmtDateTime(att.date) + ". " + attempts.length + " attempt" + (attempts.length === 1 ? "" : "s") + " on record. Best score: " + (r.bestScore != null ? r.bestScore + "%" : "—") + ".", R - L, 9, 12);
          y += 6;
          doc.setFont("helvetica", "bold"); doc.setFontSize(8);
          need(16);
          doc.text("#    Date and time (MT)                      Score              Result     Record ID", L, y); y += 12;
          doc.setFont("helvetica", "normal");
          attempts.forEach(function (a, i) {
            need(12);
            doc.text((i + 1) + "     " + fmtDateTime(a.date) + "     " + a.score + "% (" + a.correct + "/" + a.total + ")     " + (a.passed ? "PASS" : "FAIL") + "     " + makeRecordId(t, m, a), L, y);
            y += 12;
          });
        } else if (r && r.completedAt) {
          lines("This topic was marked complete on " + fmtDateTime(r.completedAt) + ". There is no scored quiz in the app for this module.", R - L, 9, 12);
        } else {
          lines("No quiz attempt is on file yet.", R - L, 9, 12);
        }
        if (att) {
          y += 6;
          doc.setFont("helvetica", "bold"); doc.setFontSize(11); need(16);
          doc.text("Questions and answers", L, y); y += 14;
          doc.setFont("helvetica", "italic"); doc.setFontSize(8);
          lines("The questions below are from the " + (att.passed ? "passing" : "most recent") + " attempt. Earlier attempts are listed in the table above.", R - L, 8, 11);
          doc.setFont("helvetica", "normal");
          if (!att.answers || !att.answers.length) {
            lines("Question-level answers were not stored for this attempt (it was taken before version 1.4). The score, date, and pass or fail result are still on file.", R - L, 9, 12);
          } else {
            att.answers.forEach(function (a, i) {
              var block = "Question " + (i + 1) + ". " + a.q + "\nTrainee's answer: " + (a.selectedText == null || a.selectedText === "" ? "(no answer recorded)" : a.selectedText) + "  [" + (a.correct ? "Correct" : "Incorrect") + "]";
              if (!a.correct) block += "\nCorrect answer: " + (a.correctText == null ? "" : a.correctText);
              var arr = wrap(block, R - L - 8, 8);
              var h = arr.length * 11 + 10;
              need(h);
              if (a.correct) doc.setFillColor(232, 245, 233); else doc.setFillColor(252, 235, 235);
              doc.rect(L, y - 8, R - L, h, "F");
              doc.setFontSize(8);
              doc.text(arr, L + 4, y);
              y += h;
            });
          }
        }
        var attempts = (r && r.attempts) || [];
        attempts.forEach(function (other, oi) {
          if (other === att) return;
          y += 8;
          doc.setFont("helvetica", "bold"); doc.setFontSize(10); need(16);
          doc.text("Attempt " + (oi + 1) + " (" + (other.passed ? "PASS" : "FAIL") + ", " + other.score + "% on " + fmtDateTime(other.date) + ")", L, y); y += 14;
          if (!other.answers || !other.answers.length) {
            doc.setFont("helvetica", "normal");
            lines("Question-level answers were not stored for this attempt (it was taken before version 1.4).", R - L, 8, 11);
          } else {
            other.answers.forEach(function (a, i) {
              var block = "Question " + (i + 1) + ". " + a.q + "\nTrainee's answer: " + (a.selectedText == null || a.selectedText === "" ? "(no answer recorded)" : a.selectedText) + "  [" + (a.correct ? "Correct" : "Incorrect") + "]";
              if (!a.correct) block += "\nCorrect answer: " + (a.correctText == null ? "" : a.correctText);
              var arr = wrap(block, R - L - 8, 8);
              var h = arr.length * 11 + 10;
              need(h);
              if (a.correct) doc.setFillColor(232, 245, 233); else doc.setFillColor(252, 235, 235);
              doc.rect(L, y - 8, R - L, h, "F");
              doc.setFont("helvetica", "normal"); doc.setFontSize(8);
              doc.text(arr, L + 4, y);
              y += h;
            });
          }
        });
        y += 16;
        need(70);
        var mid = (L + R) / 2;
        function sigLine(x1, x2, label, img, date) {
          doc.setLineWidth(0.6); doc.setDrawColor(0);
          doc.line(x1, y, x2 - 70, y);
          doc.line(x2 - 62, y, x2, y);
          if (img) { try { doc.addImage(img, "PNG", x1 + 16, y - 22, 120, 20); } catch (e) {} }
          if (date) { doc.setFontSize(8); doc.text(date, x2 - 60, y - 3); }
          doc.setFont("helvetica", "normal"); doc.setFontSize(8);
          doc.text(label, x1, y + 11);
          doc.text("Date", x2 - 62, y + 11);
        }
        sigLine(L, mid - 8, "Trainee signature" + (t.signature ? " (signed electronically)" : ""), t.signature, t.signedDate ? fmtDate(t.signedDate + "T12:00:00") : "");
        sigLine(mid + 8, R, "Trainer or Branch Manager signature", null, "");
        y += 28;
        doc.setFont("helvetica", "italic"); doc.setFontSize(8);
        lines("This printed page or saved PDF is the audit record. On-screen history lives only in this browser on this computer and is not a backup. Email the PDF to " + CFG.emailToNames + " and keep a copy in the employee's personnel file.", R - L, 8, 11);
        footer(rid);
      }
      if (ids.length > 1) drawCover();
      ids.forEach(function (id) { var m = byId(id); if (m) drawRecord(m); });
      if (!pages) { newPage(); doc.text("No modules selected.", L, 60); footer(); }
      var name = (ids.length === 1 && byId(ids[0]))
        ? "IBI-Completion-Record-" + safeName(t.name) + "-" + safeName(byId(ids[0]).title) + "-" + todayISO() + ".pdf"
        : "IBI-Completion-Records-" + safeName(t.name) + "-" + todayISO() + ".pdf";
      if (download) doc.save(name);
      window.__lastAuditPdf = { name: name, size: doc.output("arraybuffer").byteLength, pages: pages, ids: ids.slice() };
      return doc;
    }

    function viewRecord(id, trainee) {
      var t = trainee || A.me();
      var m = byId(id);
      if (!m) { location.hash = "#/modules"; return; }
      if (!t) { location.hash = "#/start"; return; }
      var host = document.getElementById("app");
      var h = "<div class='no-print'><p class='small'><a href='#/module/" + m.id + "'>&larr; Back to module</a></p>" +
        "<div class='btn-row'><button class='btn gold' id='ar-print' type='button'>Print completion record</button>" +
        "<button class='btn' id='ar-pdf' type='button'>Save as PDF</button></div>" +
        "<p class='small muted'>On a phone, use Print and choose Save as PDF or Share. The printed page or saved PDF is the audit record.</p>" +
        "<div id='log-msg'></div></div>";
      h += recordHTML(t, m);
      host.innerHTML = h;
      document.getElementById("ar-print").onclick = function () { printAudit(recordHTML(t, m)); };
      document.getElementById("ar-pdf").onclick = function () {
        makeAuditPDF(t, [m.id], true);
        if (A.msg) A.msg("Saved " + window.__lastAuditPdf.name + " to your Downloads folder. Email it to Tom and Chad and keep a copy in the personnel file.", "ok");
      };
    }

    function activeIds(t) {
      return MODULES.filter(function (m) { return hasActivity(t && t.modules && t.modules[m.id]); }).map(function (m) { return m.id; });
    }
    function printAll(t) {
      var ids = activeIds(t);
      if (!ids.length) { if (A.msg) A.msg("No completion records are on file yet. Take a quiz or mark a topic complete first.", "warn"); return; }
      printAudit(packetHTML(t, ids));
    }
    function pdfAll(t) {
      var ids = activeIds(t);
      if (!ids.length) { if (A.msg) A.msg("No completion records are on file yet.", "warn"); return; }
      makeAuditPDF(t, ids, true);
      if (A.msg) A.msg("Saved " + window.__lastAuditPdf.name + " to your Downloads folder. Email it to Tom and Chad and keep a copy in the personnel file.", "ok");
    }
    function openSelect(t, asPdf) {
      var rows = MODULES.map(function (m) {
        var r = t && t.modules && t.modules[m.id];
        var on = hasActivity(r) ? " checked" : "";
        return "<label class='sel-row'><input type='checkbox' name='mid' value='" + esc(m.id) + "'" + on + "> <span><b>" + esc(m.title) + "</b> <span class='muted small'>" + resultWord(r, primaryAttempt(r)) + "</span></span></label>";
      }).join("");
      var el = A.modal("<h2>" + (asPdf ? "Save selected records as PDF" : "Print selected records") + "</h2>" +
        "<p class='small muted'>A cover summary is included when more than one module is selected. Modules with no activity will still print a blank record with signature lines.</p>" +
        "<div class='sel-list'>" + rows + "</div>" +
        "<div class='btn-row'><button class='btn gold' id='sel-go' type='button'>" + (asPdf ? "Save as PDF" : "Print selected") + "</button>" +
        "<button class='btn ghost' id='sel-all' type='button'>Select all</button>" +
        "<button class='btn ghost' id='sel-none' type='button'>Select none</button>" +
        "<button class='btn ghost' id='sel-cancel' type='button'>Cancel</button></div>");
      el.querySelector("#sel-cancel").onclick = A.closeModal;
      el.querySelector("#sel-all").onclick = function () {
        el.querySelectorAll("input[name=mid]").forEach(function (c) { c.checked = true; });
      };
      el.querySelector("#sel-none").onclick = function () {
        el.querySelectorAll("input[name=mid]").forEach(function (c) { c.checked = false; });
      };
      el.querySelector("#sel-go").onclick = function () {
        var ids = [];
        el.querySelectorAll("input[name=mid]:checked").forEach(function (c) { ids.push(c.value); });
        if (!ids.length) { alert("Select at least one module."); return; }
        A.closeModal();
        if (asPdf) {
          makeAuditPDF(t, ids, true);
          if (A.msg) A.msg("Saved " + window.__lastAuditPdf.name + " to your Downloads folder.", "ok");
        } else printAudit(packetHTML(t, ids));
      };
    }

    function downloadJSON(obj, name) {
      var blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = name; a.click();
    }
    function exportTrainee(t) {
      if (!t) return;
      downloadJSON({
        format: "ibi-training-trainee-v1",
        exportedAt: new Date().toISOString(),
        appVersion: CFG.version,
        trainee: t
      }, "IBI-Training-Records-" + safeName(t.empId || t.name) + "-" + todayISO() + ".json");
    }
    function exportAll() {
      var db = A.getDb();
      downloadJSON({
        format: "ibi-training-db-v1",
        exportedAt: new Date().toISOString(),
        appVersion: CFG.version,
        trainees: db.trainees
      }, "IBI-Training-Records-all-" + todayISO() + ".json");
    }
    function mergeAttempts(dest, src) {
      dest.attempts = dest.attempts || [];
      (src.attempts || []).forEach(function (a) {
        var exists = dest.attempts.some(function (b) {
          return (a.recordId && b.recordId && a.recordId === b.recordId) || (a.date && a.date === b.date && a.score === b.score);
        });
        if (!exists) dest.attempts.push(a);
      });
      dest.attempts.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
      if (src.bestScore != null && (dest.bestScore == null || src.bestScore > dest.bestScore)) dest.bestScore = src.bestScore;
      if (src.completedAt && (!dest.completedAt || src.completedAt < dest.completedAt)) dest.completedAt = src.completedAt;
      if (src.videoWatched && !dest.videoWatched) dest.videoWatched = src.videoWatched;
    }
    function importPayload(obj) {
      var db = A.getDb();
      var list = [];
      if (obj && obj.trainees) {
        Object.keys(obj.trainees).forEach(function (k) { list.push(obj.trainees[k]); });
      } else if (obj && obj.trainee) list.push(obj.trainee);
      else if (obj && obj.empId) list.push(obj);
      else throw new Error("That file is not an IBI training records export.");
      var added = 0, merged = 0;
      list.forEach(function (src) {
        if (!src || !src.empId) return;
        var key = src.empId;
        if (!db.trainees[key]) {
          db.trainees[key] = { name: src.name || "", empId: src.empId, modules: {}, signature: src.signature || null, signedDate: src.signedDate || null };
          added++;
        } else merged++;
        var dest = db.trainees[key];
        if (src.name && !dest.name) dest.name = src.name;
        if (src.signature && !dest.signature) { dest.signature = src.signature; dest.signedDate = src.signedDate || dest.signedDate; }
        var mods = src.modules || {};
        Object.keys(mods).forEach(function (id) {
          recOf(dest, id);
          mergeAttempts(dest.modules[id], mods[id] || {});
        });
      });
      A.setDb(db);
      return { added: added, merged: merged, total: list.length };
    }

    function viewAdmin(which) {
      if (!CFG.preview && !A.unlocked()) {
        var app = document.getElementById("app");
        app.innerHTML = "<div class='card' style='max-width:560px'><span class='tag lock'>Trainer</span><h1 style='margin-top:8px'>Trainer records</h1>" +
          "<p>Enter the supervisor PIN to look up trainees stored on this computer and print their completion records.</p>" +
          "<form id='pin-form'><label for='pin'>Supervisor PIN</label><input id='pin' type='password' autocomplete='off'>" +
          "<div id='pin-msg'></div><div class='btn-row'><button class='btn gold' type='submit'>Unlock</button><a class='btn ghost' href='#/help'>Back</a></div></form></div>";
        document.getElementById("pin-form").onsubmit = function (e) {
          e.preventDefault();
          if (document.getElementById("pin").value === String(CFG.restrictedPin)) { sessionStorage.setItem("ibiUnlocked", "1"); viewAdmin(which); }
          else document.getElementById("pin-msg").innerHTML = "<div class='notice bad'>That PIN is not correct.</div>";
        };
        return;
      }
      var db = A.getDb();
      var t = which ? db.trainees[which] : null;
      var app = document.getElementById("app");
      var h = "<div class='card'><p class='small'><a href='#/help'>&larr; Help</a></p><h1>Trainer records</h1>" +
        "<div class='notice info'>Records live only in this browser on this computer. They are not stored on a company server. The printed page or saved PDF is the audit record. Email PDFs to " + esc(CFG.emailToNames) + " and keep a copy in the employee's personnel file. Use Export to keep a JSON backup.</div>" +
        "<div class='btn-row no-print'><button class='btn' id='ad-export-all' type='button'>Export all records (JSON)</button>" +
        "<label class='btn ghost' for='ad-import'>Import records (JSON)</label><input id='ad-import' type='file' accept='application/json,.json' hidden>" +
        "</div><div id='log-msg'></div>";
      if (!t) {
        var keys = Object.keys(db.trainees);
        if (!keys.length) h += "<p>No trainees are stored on this computer yet.</p>";
        else {
          h += "<table class='attempts'><thead><tr><th>Name</th><th>Employee ID</th><th>Modules with activity</th><th></th></tr></thead><tbody>";
          keys.forEach(function (k) {
            var p = db.trainees[k];
            var n = 0;
            Object.keys(p.modules || {}).forEach(function (id) { if (hasActivity(p.modules[id])) n++; });
            h += "<tr><td>" + esc(p.name) + "</td><td>" + esc(p.empId) + "</td><td>" + n + "</td><td><a href='#/admin/" + encodeURIComponent(p.empId) + "'>Open</a></td></tr>";
          });
          h += "</tbody></table>";
        }
        h += "</div>";
        app.innerHTML = h;
      } else {
        h += "<h2>" + esc(t.name) + " <span class='muted'>(" + esc(t.empId) + ")</span></h2>" +
          "<div class='btn-row no-print'>" +
          "<button class='btn gold' id='ad-print-all' type='button'>Print all records</button>" +
          "<button class='btn' id='ad-pdf-all' type='button'>Save all as PDF</button>" +
          "<button class='btn ghost' id='ad-print-sel' type='button'>Print selected</button>" +
          "<button class='btn ghost' id='ad-pdf-sel' type='button'>Save selected as PDF</button>" +
          "<button class='btn ghost' id='ad-export' type='button'>Export this trainee (JSON)</button>" +
          "<a class='btn ghost' href='#/admin'>All trainees</a></div>";
        h += "<table class='attempts'><thead><tr><th>Module</th><th>Date</th><th>Score</th><th>Result</th><th>Attempts</th><th></th></tr></thead><tbody>";
        MODULES.forEach(function (m) {
          var r = t.modules && t.modules[m.id];
          if (!hasActivity(r) && !quizFor(m) && m.status === "coming") return;
          var att = primaryAttempt(r);
          h += "<tr><td>" + esc(m.title) + "</td><td>" + esc(att ? fmtDateTime(att.date) : (r && r.completedAt ? fmtDateTime(r.completedAt) : "—")) + "</td><td>" + (att ? att.score + "%" : "—") + "</td><td>" + resultWord(r, att) + "</td><td>" + ((r && r.attempts && r.attempts.length) || 0) + "</td><td>" +
            (hasActivity(r) ? "<button class='btn small ghost ad-one' type='button' data-id='" + esc(m.id) + "'>View / print</button>" : "") + "</td></tr>";
        });
        h += "</tbody></table></div>";
        h += "<div id='ad-record'></div>";
        app.innerHTML = h;
        document.getElementById("ad-print-all").onclick = function () { printAll(t); };
        document.getElementById("ad-pdf-all").onclick = function () { pdfAll(t); };
        document.getElementById("ad-print-sel").onclick = function () { openSelect(t, false); };
        document.getElementById("ad-pdf-sel").onclick = function () { openSelect(t, true); };
        document.getElementById("ad-export").onclick = function () { exportTrainee(t); if (A.msg) A.msg("Exported a JSON backup for " + t.name + ".", "ok"); };
        app.querySelectorAll(".ad-one").forEach(function (btn) {
          btn.onclick = function () {
            var m = byId(btn.getAttribute("data-id"));
            var box = document.getElementById("ad-record");
            box.innerHTML = "<div class='no-print btn-row'><button class='btn gold' id='ad-one-print' type='button'>Print completion record</button><button class='btn' id='ad-one-pdf' type='button'>Save as PDF</button></div>" + recordHTML(t, m);
            document.getElementById("ad-one-print").onclick = function () { printAudit(recordHTML(t, m)); };
            document.getElementById("ad-one-pdf").onclick = function () { makeAuditPDF(t, [m.id], true); if (A.msg) A.msg("Saved " + window.__lastAuditPdf.name + ".", "ok"); };
            box.scrollIntoView({ behavior: "smooth" });
          };
        });
      }
      var exp = document.getElementById("ad-export-all");
      if (exp) exp.onclick = function () { exportAll(); if (A.msg) A.msg("Exported all trainee records on this computer.", "ok"); };
      var inp = document.getElementById("ad-import");
      if (inp) inp.onchange = function () {
        var file = inp.files && inp.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var res = importPayload(JSON.parse(reader.result));
            if (A.msg) A.msg("Imported " + res.total + " trainee record" + (res.total === 1 ? "" : "s") + " (" + res.added + " new, " + res.merged + " merged). Existing attempts were kept.", "ok");
            viewAdmin(which);
          } catch (err) {
            if (A.msg) A.msg("Could not import that file. " + err.message, "bad");
          }
        };
        reader.readAsText(file);
      };
    }

    A.fmtDateTime = fmtDateTime;
    A.makeRecordId = makeRecordId;
    A.recordHTML = recordHTML;
    A.packetHTML = packetHTML;
    A.printAudit = printAudit;
    A.makeAuditPDF = makeAuditPDF;
    A.viewRecord = viewRecord;
    A.viewAdmin = viewAdmin;
    A.printAllRecords = printAll;
    A.pdfAllRecords = pdfAll;
    A.openSelectRecords = openSelect;
    A.exportTrainee = exportTrainee;
    A.exportAllRecords = exportAll;
    A.importRecords = importPayload;
    A.activeRecordIds = activeIds;
    A.primaryAttempt = primaryAttempt;
    A.snapshotAttempt = function (q, selected) {
      /* selected is an array of chosen option indexes, same order as q.questions. */
      return (q.questions || []).map(function (qq, i) {
        var sel = selected[i];
        var ok = sel === qq.answer;
        return {
          q: qq.q,
          options: qq.options.slice(),
          selected: sel,
          answer: qq.answer,
          selectedText: sel != null && qq.options[sel] != null ? qq.options[sel] : "",
          correctText: qq.options[qq.answer] != null ? qq.options[qq.answer] : "",
          correct: ok
        };
      });
    };
    A.finishAttempt = function (t, m, attempt) {
      attempt.recordId = makeRecordId(t, m, attempt);
      return attempt;
    };
  }
  if (window.IBI_APP) boot();
  else document.addEventListener("DOMContentLoaded", function () { if (window.IBI_APP) boot(); });
  window.IBI_AUDIT_BOOT = boot;
})();
