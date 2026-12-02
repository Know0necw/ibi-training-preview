/* IBI Security Transport offline training app. Plain JavaScript, no server, no internet. */
(function () {
  "use strict";
  var CFG = window.IBI_CONFIG || {};
  var MODULES = window.IBI_MODULES || [];
  var SECTIONS = window.IBI_SECTIONS || [];
  var QUIZZES = window.IBI_QUIZZES || {};
  var KEY = "ibiTraining.v1";
  var app = document.getElementById("app");

  /* ---------- storage ---------- */
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || { trainees: {}, current: null }; }
    catch (e) { return { trainees: {}, current: null }; }
  }
  function save(db) { localStorage.setItem(KEY, JSON.stringify(db)); }
  var db = load();
  function me() { return db.current ? db.trainees[db.current] : null; }
  function rec(id) {
    var t = me(); if (!t) return null;
    t.modules = t.modules || {};
    if (!t.modules[id]) t.modules[id] = { attempts: [] };
    return t.modules[id];
  }
  function unlocked() { return sessionStorage.getItem("ibiUnlocked") === "1"; }

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function fmtDate(iso) { if (!iso) return ""; var d = new Date(iso); return pad(d.getMonth() + 1) + "/" + pad(d.getDate()) + "/" + d.getFullYear(); }
  function todayISO() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function byId(id) { for (var i = 0; i < MODULES.length; i++) if (MODULES[i].id === id) return MODULES[i]; return null; }
  function quizFor(m) { var q = QUIZZES[m.id]; return q && q.questions && q.questions.length ? q : null; }
  function isDone(m) { var t = me(); return !!(t && t.modules && t.modules[m.id] && t.modules[m.id].completedAt); }
  function best(m) { var t = me(); var r = t && t.modules && t.modules[m.id]; return r && r.bestScore != null ? r.bestScore : null; }
  function quizModules() { return MODULES.filter(function (m) { return !m.external && !!quizFor(m); }); }
  function minutesText(m) { return m.minutes == null ? "" : String(m.minutes); }
  function sectionName(sid) { for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === sid) return SECTIONS[i].title; return ""; }
  function sectionMods(sid) { return MODULES.filter(function (m) { return m.section === sid; }); }
  function setNav(hash) {
    var links = document.querySelectorAll("#topnav a");
    for (var i = 0; i < links.length; i++) links[i].classList.toggle("active", hash.indexOf(links[i].getAttribute("href")) === 0);
  }
  function chip() {
    var t = me(), el = document.getElementById("trainee-chip");
    el.innerHTML = t ? "Trainee: <b>" + esc(t.name) + "</b> (" + esc(t.empId) + ") &middot; <a href='#/start' style='color:#ddd'>switch</a>" : "";
  }
  function modal(html) {
    var root = document.getElementById("modal-root");
    root.innerHTML = "<div class='modal-back'><div class='modal' role='dialog' aria-modal='true'>" + html + "</div></div>";
    return root.firstChild;
  }
  function closeModal() { document.getElementById("modal-root").innerHTML = ""; }
  function tags(m) {
    var h = "";
    if (isDone(m)) h += "<span class='tag done'>Completed</span>";
    if (m.restricted) h += "<span class='tag lock'>Restricted</span>";
    if (m.external) h += "<span class='tag ext'>Outside course</span>";
    if (m.video) h += "<span class='tag video'>Video</span>";
    else if (m.videoPending) h += "<span class='tag coming'>Video coming</span>";
    if (quizFor(m)) h += "<span class='tag quiz'>Quiz" + (QUIZZES[m.id].draft ? " (draft)" : "") + "</span>";
    if (m.status === "coming") h += "<span class='tag coming'>Content coming</span>";
    return "<div class='tags'>" + h + "</div>";
  }

  /* ---------- views ---------- */
  function viewWelcome() {
    var t = me();
    var nq = quizModules().length, nd = quizModules().filter(isDone).length;
    var pct = nq ? Math.round(nd / nq * 100) : 0;
    app.innerHTML =
      "<section class='hero'><img class='hero-logo' src='img/brand/logo-shield-white.svg' alt='IBI'>" +
      "<div class='hero-copy'><h1>Welcome to IBI Security Transport training</h1>" +
      "<p>This program follows the IBI Training Log. Work through each module: read the objective and summary, watch the video when there is one, and pass the quiz. Your results fill in the Training Log automatically, ready to print, sign, and send to the Safety Manager and your Branch Manager.</p>" +
      "<div class='btn-row'>" + (t ? "<a class='btn gold' href='#/modules'>Continue training</a><a class='btn ghost' href='#/log'>View my Training Log</a>" : "<a class='btn gold' href='#/start'>Start training</a>") + "</div></div></section>" +
      (CFG.preview ? "<div class='notice warn'><b>Preview copy.</b> Restricted company content, policies, and their videos are not included here. They are available only in the offline IBI copy.</div>" : "") +
      (t ? "<div class='grid cols-3'><div class='stat'><div class='num'>" + nd + " / " + nq + "</div><div class='lbl'>Quizzes passed</div><div class='progress' style='margin-top:8px'><span style='width:" + pct + "%'></span></div></div>" +
        "<div class='stat'><div class='num'>" + CFG.passMark + "%</div><div class='lbl'>Pass mark for each quiz (retakes allowed)</div></div>" +
        "<div class='stat'><div class='num'>49.6 h</div><div class='lbl'>Total program hours on the Training Log</div></div></div>" : "") +
      "<div class='grid cols-2'><div class='card'><h2>How it works</h2><ol><li>Enter your name and employee ID.</li><li>Open each module in order.</li><li>Pass each quiz with " + CFG.passMark + "% or better. You can retake a quiz.</li><li>Open the Training Log, print it to sign by hand, or sign on screen and save a PDF.</li><li>Email the PDF to " + esc(CFG.emailToNames) + ".</li></ol></div>" +
      "<div class='card'><h2>About IBI</h2><p><img src='img/brand/logo-shield-black.svg' alt='IBI' style='height:48px;width:auto;display:block;margin-bottom:10px'><b>IBI Security Transport, Inc.</b> is a division of IBI Armored Services, Inc. The Utah branch is in West Valley City.</p><p class='small muted'>Optional: IBI's YouTube channel has driver interviews and recruiting videos. It needs an internet connection and opens in your browser: <a href='" + esc(CFG.youtubeChannel) + "' target='_blank' rel='noopener'>youtube.com/@ibisecuritytransport</a>.</p></div></div>";
  }

  function viewStart() {
    var t = me();
    var others = Object.keys(db.trainees).map(function (k) { return db.trainees[k]; });
    app.innerHTML = "<div class='card' style='max-width:620px'><h1>Trainee sign-in</h1><p class='muted'>Your progress is saved on this computer under your employee ID.</p>" +
      "<form id='start-form'><label for='nm'>Full name</label><input id='nm' type='text' autocomplete='name' required value='" + esc(t ? t.name : "") + "'>" +
      "<label for='eid'>Employee ID</label><input id='eid' type='text' required value='" + esc(t ? t.empId : "") + "'>" +
      "<div class='btn-row'><button class='btn gold' type='submit'>Continue</button></div></form>" +
      (others.length ? "<h3 style='margin-top:22px'>Trainees on this computer</h3><div class='module-list'>" + others.map(function (o) {
        return "<a class='module-item' href='#/switch/" + encodeURIComponent(o.empId) + "'><span class='module-num'>" + esc((o.name || "?").charAt(0).toUpperCase()) + "</span><span class='module-main'><b>" + esc(o.name) + "</b><span>Employee ID " + esc(o.empId) + "</span></span></a>";
      }).join("") + "</div>" : "") + "</div>";
    document.getElementById("start-form").onsubmit = function (e) {
      e.preventDefault();
      var name = document.getElementById("nm").value.trim(), id = document.getElementById("eid").value.trim();
      if (!name || !id) return;
      if (!db.trainees[id]) db.trainees[id] = { name: name, empId: id, startedAt: new Date().toISOString(), modules: {} };
      db.trainees[id].name = name; db.current = id; save(db); chip(); location.hash = "#/modules";
    };
  }

  function viewModules() {
    var h = "<h1>Training modules</h1><p class='muted'>Modules follow the order of the IBI Training Log. Restricted modules need the supervisor PIN.</p>";
    SECTIONS.forEach(function (s) {
      var list = sectionMods(s.id);
      h += "<div class='section-title'><h2>" + esc(s.title) + "</h2><small>" + esc(s.hoursLabel || "") + "</small></div><div class='module-list'>";
      list.forEach(function (m) {
        h += "<a class='module-item" + (isDone(m) ? " done" : "") + "' href='#/module/" + m.id + "'><span class='module-num'>" + esc(m.num) + "</span><span class='module-main'><b>" + esc(m.title) + "</b><span>" + (m.logLabel && m.logLabel !== m.title ? "Log: " + esc(m.logLabel) : esc(sectionName(m.section))) + (m.minutes != null ? " &middot; " + m.minutes + " min" : "") + (best(m) != null ? " &middot; best score " + best(m) + "%" : "") + "</span></span>" + tags(m) + "</a>";
      });
      h += "</div>";
    });
    app.innerHTML = h;
  }

  function pinGate(m) {
    app.innerHTML = "<div class='card' style='max-width:560px'><span class='tag lock'>Restricted</span><h1 style='margin-top:8px'>" + esc(m.title) + "</h1>" +
      "<p>This module covers company procedures that are for IBI employees only. Ask your trainer or Branch Manager to enter the PIN.</p>" +
      "<form id='pin-form'><label for='pin'>Supervisor PIN</label><input id='pin' type='password' autocomplete='off'>" +
      "<div id='pin-msg'></div><div class='btn-row'><button class='btn gold' type='submit'>Unlock</button><a class='btn ghost' href='#/modules'>Back to modules</a></div></form></div>";
    document.getElementById("pin-form").onsubmit = function (e) {
      e.preventDefault();
      if (document.getElementById("pin").value === String(CFG.restrictedPin)) { sessionStorage.setItem("ibiUnlocked", "1"); route(); }
      else document.getElementById("pin-msg").innerHTML = "<div class='notice bad'>That PIN is not correct.</div>";
    };
  }

  function viewModule(id) {
    var m = byId(id); if (!m) { location.hash = "#/modules"; return; }
    if (m.restricted && !CFG.preview && !unlocked()) { pinGate(m); return; }
    var q = quizFor(m), r = me() ? rec(m.id) : null;
    var idx = MODULES.indexOf(m), next = MODULES[idx + 1], prev = MODULES[idx - 1];
    var h = "<p class='small'><a href='#/modules'>&larr; All modules</a></p><div class='card'>" + tags(m) +
      "<h1 style='margin-top:6px'>" + (m.external ? "" : esc(m.num) + ". ") + esc(m.title) + "</h1>" +
      (m.external ? "<p class='muted small'>Outside course. Not on the IBI Training Log and not counted in the 49.6 hours." + (m.source ? " &middot; Source: " + esc(m.source) : "") + "</p>" :
        "<p class='muted small'>Training Log line: " + esc(m.logLabel || m.title) + (m.minutes != null ? " &middot; " + m.minutes + " minutes" : "") + (m.source ? " &middot; Source: " + esc(m.source) : "") + "</p>");
    if (m.previewRemoved) {
      h += "<div class='placeholder'><b>Available in the offline IBI copy</b>" + esc(m.previewNote || "This module contains restricted company material. It is not included in the online preview.") + "</div>";
    } else {
      if (m.objective) h += "<h3>Objective</h3><p>" + esc(m.objective) + "</p>";
      if (m.externalUrl) h += "<div class='btn-row'><a class='btn gold' id='open-ext' href='" + esc(m.externalUrl) + "' target='_blank' rel='noopener'>Open the J. J. Keller course (new tab)</a></div>" +
        "<p class='small muted'>This is J. J. Keller's licensed Hours of Service Training, shown exactly as J. J. Keller published it. Copyright 2020 J. J. Keller &amp; Associates, Inc. All rights reserved. It is not an IBI product. Its videos need to be present in the course folder (see the Help page).</p>";
      if (m.video) h += "<div class='video-wrap'><video id='vid' controls preload='metadata' src='" + esc(m.video) + "'" + (m.poster ? " poster='" + esc(m.poster) + "'" : "") + "></video></div>" + (m.videoLength ? "<p class='small muted'>Video length: " + esc(m.videoLength) + "</p>" : "");
      else if (m.poster) h += "<div class='video-wrap'><img src='" + esc(m.poster) + "' alt='Video still' style='width:100%;display:block'></div><p class='small muted'>The video plays in the offline IBI copy.</p>";
      else if (m.videoPending) h += "<div class='placeholder'><b>Video coming</b>" + esc(m.videoPending) + "</div>";
      if (m.summary && m.summary.length) h += "<h3>Key points</h3><ul class='points'>" + m.summary.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul>";
      if (m.note) h += "<div class='notice info'>" + esc(m.note) + "</div>";
      if (m.links && m.links.length) h += "<h3>Optional online resources</h3><ul class='points'>" + m.links.map(function (l) { return "<li><a href='" + esc(l.url) + "' target='_blank' rel='noopener'>" + esc(l.label) + "</a>" + (l.note ? " <span class='muted small'>(" + esc(l.note) + ")</span>" : "") + "</li>"; }).join("") + "</ul><p class='small muted'>These links need an internet connection.</p>";
    }
    if (m.status === "coming" && !q) h += "<div class='placeholder' style='margin-top:12px'><b>Content coming</b>" + esc(m.comingNote || "IBI's material for this topic has not been loaded yet. Complete it in the classroom, then mark it complete here or sign the printed Training Log.") + "</div>";
    if (!q && me()) {
      var recm = rec(m.id);
      h += "<div class='notice " + (recm.completedAt ? "ok" : "info") + "' style='margin-top:16px'>" +
        (recm.completedAt ? "Marked complete on " + fmtDate(recm.completedAt) + "." : "This topic has no quiz in the app yet. When you finish it in class (or on the range), mark it complete so it appears on your Training Log.") +
        "</div><div class='btn-row'><button class='btn " + (recm.completedAt ? "ghost" : "gold") + "' id='mark-complete' type='button'>" + (recm.completedAt ? "Undo completion" : "Mark complete") + "</button></div>";
    }
    if (q) {
      h += "<div class='notice " + (r && r.completedAt ? "ok" : "info") + "' style='margin-top:16px'>" +
        (r && r.completedAt ? "Quiz passed on " + fmtDate(r.completedAt) + " with " + r.bestScore + "%. You may retake it to improve your score." : "Quiz: " + q.questions.length + " questions. Pass mark " + CFG.passMark + "%.") +
        (q.sampleOnly ? " <b>Preview:</b> sample questions only." : q.draft ? " <b>Draft quiz:</b> written from IBI's own material; it will be replaced by IBI's official quiz." : "") + "</div>" +
        "<div class='btn-row'>" + (me() ? "<a class='btn gold' href='#/quiz/" + m.id + "'>" + (r && r.attempts.length ? "Retake quiz" : "Take quiz") + "</a>" : "<a class='btn gold' href='#/start'>Sign in to take the quiz</a>") +
        (me() && r && (r.attempts.length || r.completedAt) ? "<a class='btn' href='#/record/" + m.id + "'>Print completion record</a>" : "") + "</div>";
      if (r && r.attempts.length) h += "<h3 style='margin-top:16px'>Your attempts</h3><table class='attempts'><tr><th>Date and time (MT)</th><th>Score</th><th>Result</th></tr>" + r.attempts.map(function (a) { return "<tr><td>" + (window.IBI_APP.fmtDateTime ? window.IBI_APP.fmtDateTime(a.date) : fmtDate(a.date)) + "</td><td>" + a.score + "% (" + a.correct + "/" + a.total + ")</td><td>" + (a.passed ? "Passed" : "Not passed") + "</td></tr>"; }).join("") + "</table>";
    } else if (me() && r && r.completedAt) {
      h += "<div class='btn-row'><a class='btn' href='#/record/" + m.id + "'>Print completion record</a></div>";
    }
    h += "</div><div class='btn-row'>" + (prev ? "<a class='btn ghost' href='#/module/" + prev.id + "'>&larr; " + esc(prev.title) + "</a>" : "") + (next ? "<a class='btn ghost' href='#/module/" + next.id + "'>" + esc(next.title) + " &rarr;</a>" : "<a class='btn' href='#/log'>Go to Training Log</a>") + "</div>";
    app.innerHTML = h;
    var v = document.getElementById("vid");
    if (v && r) v.addEventListener("ended", function () { r.videoWatched = new Date().toISOString(); save(db); });
    var mc = document.getElementById("mark-complete");
    if (mc) mc.onclick = function () {
      var recm = rec(m.id);
      if (recm.completedAt) { recm.completedAt = null; }
      else recm.completedAt = new Date().toISOString();
      save(db); viewModule(m.id);
    };
  }

  function viewQuiz(id) {
    var m = byId(id), q = m && quizFor(m);
    if (!m || !q) { location.hash = "#/modules"; return; }
    if (!me()) { location.hash = "#/start"; return; }
    if (m.restricted && !CFG.preview && !unlocked()) { pinGate(m); return; }
    var h = "<p class='small'><a href='#/module/" + m.id + "'>&larr; Back to module</a></p><div class='card'><span class='tag quiz'>Quiz" + (q.draft ? " (draft)" : "") + "</span><h1 style='margin-top:6px'>" + esc(m.title) + "</h1><p class='muted'>Choose the best answer for each question. Pass mark " + CFG.passMark + "%.</p>" +
      (q.sampleOnly ? "<div class='notice warn'>Preview: sample questions only. The real questions are in the offline IBI copy.</div>" : "") + "<form id='quiz-form'>";
    q.questions.forEach(function (qq, i) {
      h += "<div class='q' id='q" + i + "'><h3>" + (i + 1) + ". " + esc(qq.q) + "</h3>";
      var order = qq.options.map(function (o, j) { return j; });
      if (!q.noShuffle) for (var k = order.length - 1; k > 0; k--) { var r2 = Math.floor(Math.random() * (k + 1)), tmp = order[k]; order[k] = order[r2]; order[r2] = tmp; }
      order.forEach(function (j) { h += "<label class='opt' data-j='" + j + "'><input type='radio' name='q" + i + "' value='" + j + "'> <span>" + esc(qq.options[j]) + "</span></label>"; });
      h += "<div class='explain' hidden></div></div>";
    });
    h += "<div id='quiz-msg'></div><div class='btn-row'><button class='btn gold' type='submit'>Submit answers</button></div></form></div>";
    app.innerHTML = h;
    document.getElementById("quiz-form").onsubmit = function (e) {
      e.preventDefault();
      var correct = 0, missing = 0;
      q.questions.forEach(function (qq, i) { if (!document.querySelector("input[name=q" + i + "]:checked")) missing++; });
      if (missing) { document.getElementById("quiz-msg").innerHTML = "<div class='notice warn'>Please answer every question (" + missing + " left).</div>"; return; }
      var selected = [];
      q.questions.forEach(function (qq, i) {
        var sel = +document.querySelector("input[name=q" + i + "]:checked").value, box = document.getElementById("q" + i);
        selected[i] = sel;
        box.querySelector(".opt[data-j='" + qq.answer + "']").classList.add("correct");
        if (sel === qq.answer) correct++; else box.querySelector(".opt[data-j='" + sel + "']").classList.add("wrong");
        var ex = box.querySelector(".explain"); if (qq.explain) { ex.hidden = false; ex.textContent = qq.explain; }
        box.querySelectorAll("input").forEach(function (inp) { inp.disabled = true; });
      });
      var total = q.questions.length, score = Math.round(correct / total * 100), passed = score >= CFG.passMark;
      var r = rec(m.id), now = new Date().toISOString();
      var answers = (window.IBI_APP && window.IBI_APP.snapshotAttempt) ? window.IBI_APP.snapshotAttempt(q, selected) : null;
      var attempt = { date: now, score: score, correct: correct, total: total, passed: passed, draft: !!q.draft };
      if (answers) attempt.answers = answers;
      r.attempts.push(attempt);
      if (window.IBI_APP && window.IBI_APP.finishAttempt) window.IBI_APP.finishAttempt(me(), m, attempt);
      if (r.bestScore == null || score > r.bestScore) r.bestScore = score;
      if (passed && !r.completedAt) r.completedAt = now;
      save(db);
      var btn = e.target.querySelector("button[type=submit]"); btn.remove();
      var idx = MODULES.indexOf(m), next = MODULES[idx + 1];
      document.getElementById("quiz-msg").innerHTML = "<div class='card' style='text-align:center'><img src='img/brand/logo-shield-black.svg' alt='IBI' style='height:40px;width:auto;display:block;margin:0 auto 8px'><div class='score-big " + (passed ? "pass" : "fail") + "'>" + score + "%</div><p>" + correct + " of " + total + " correct. " + (passed ? "You passed." : "You need " + CFG.passMark + "% to pass. Review the module and try again.") + "</p><div class='btn-row' style='justify-content:center'>" +
        (passed ? (next ? "<a class='btn gold' href='#/module/" + next.id + "'>Next module</a>" : "<a class='btn gold' href='#/log'>Training Log</a>") : "<a class='btn gold' href='#/quiz/" + m.id + "' onclick='location.reload()'>Retake quiz</a>") +
        "<a class='btn' href='#/record/" + m.id + "'>Print completion record</a>" +
        "<a class='btn ghost' href='#/module/" + m.id + "'>Back to module</a></div></div>";
      document.getElementById("quiz-msg").scrollIntoView({ behavior: "smooth" });
    };
  }

  /* ---------- Training Log ---------- */
  function officialSections() { return SECTIONS.filter(function (s) { return s.page === 1 || s.page === 2; }); }
  function officialMods() { return MODULES.filter(function (m) { return m.section !== "additional" && !m.external; }); }
  function sectionMinutes(sid) {
    return sectionMods(sid).reduce(function (n, m) { return n + (m.minutes || 0); }, 0);
  }
  function hoursOf(min) { return Math.round(min / 6) / 10; } /* one decimal */
  function statusOf(m) {
    var t = me(), r = t && t.modules && t.modules[m.id];
    if (r && r.completedAt) return "passed";
    if (r && ((r.attempts && r.attempts.length) || r.videoWatched)) return "progress";
    return "none";
  }
  function statusLabel(st) { return st === "passed" ? "Passed" : st === "progress" ? "In progress" : "Not started"; }
  function logRows(sid, opts) {
    var t = opts.blank ? null : me(), sig = t && t.signature && !opts.blank ? t.signature : null;
    return sectionMods(sid).map(function (m) {
      var r = t && t.modules && t.modules[m.id], done = r && r.completedAt;
      return "<tr><td>" + esc(m.logLabel || m.title) + (m.logVideoMark ? "<span class='vid-mark'>(video)</span>" : "") + "</td><td class='c'>" + esc(minutesText(m)) + "</td><td class='c'>" + (done ? fmtDate(r.completedAt) : "") + "</td><td class='c'>" + (done && r.bestScore != null ? r.bestScore + "%" : "") + "</td><td class='c sig'>" + (done && sig ? "<img src='" + sig + "' alt='signature'>" : "") + "</td></tr>";
    }).join("");
  }
  function sheetHead(t, page, opts, pages) {
    pages = pages || 2;
    var co = CFG.logCompany || "IBI Secured Transport, Inc.";
    var title = CFG.logTitle || "Training Log";
    return "<div class='log-head'><img class='log-logo' src='img/brand/logo-shield-black.svg' alt='IBI'><div class='co'>" + esc(co) + "</div><div class='ttl'>" + esc(title) + "</div><div class='addr'>" + page + " of " + pages + "</div></div>" +
      "<div class='log-meta'><div>Employee name: <span>" + (opts.blank || !t ? "&nbsp;" : esc(t.name)) + "</span></div><div>Employee ID: <span style='min-width:120px'>" + (opts.blank || !t ? "&nbsp;" : esc(t.empId)) + "</span></div></div>";
  }
  function totalRow(r) {
    return "<tr class='total'><td>" + esc(r.label) + "</td><td class='c'>" + esc(r.value) + "</td><td colspan='3'></td></tr>";
  }
  function thead(s) {
    var min = (s && s.colMinutes) || "Time Minutes";
    var dt = (s && s.colDate) || "Date Completed";
    var topic = (s && s.title) ? esc(s.title) : "Training Subject";
    return "<tr><th style='width:46%'>" + topic + "</th><th>" + esc(min) + "</th><th>" + esc(dt) + "</th><th>Quiz Score</th><th style='width:20%'>Employee Signature</th></tr>";
  }
  function sectionBody(s, opts) {
    var h = "";
    if (s.title && !s.continued && s.id !== "basics" && s.id !== "electives" && s.id !== "firearms") {
      h += "<tr class='grp'><td colspan='5'>" + esc(s.title) + "</td></tr>";
    }
    if (s.id === "ops-p1") h += "<tr class='grp'><td colspan='5'>" + esc(s.title) + "</td></tr>";
    h += logRows(s.id, opts);
    (s.afterTotals || []).forEach(function (r) { h += totalRow(r); });
    return h;
  }
  function signBlock(t, opts) {
    var sig = t && t.signature && !opts.blank ? t.signature : null, sd = t && t.signedDate && !opts.blank ? t.signedDate : "";
    return "<div class='log-sign'><div>Employee signature<div class='line'>" + (sig ? "<img src='" + sig + "' alt='signature'>" : "") + "</div></div><div style='max-width:180px'>Date<div class='line'>" + esc(sd ? fmtDate(sd + "T12:00:00") : "") + "</div></div></div>" +
      "<div class='log-sign'><div>Trainer / Branch Manager signature<div class='line'></div></div><div style='max-width:180px'>Date<div class='line'></div></div></div>" +
      "<div class='log-sign'><div>Manager of Safety and Administration<div class='line'></div></div><div style='max-width:180px'>Date<div class='line'></div></div></div>";
  }
  function addendumHTML(opts) {
    var t = me();
    return "<div class='log-sheet addendum' id='sheet3'>" + sheetHead(t, 3, opts, 3) +
      "<p class='small' style='text-align:center;margin:0 0 8px'><b>Additional IBI Training</b> &mdash; not counted in the official 49.6-hour totals.</p>" +
      "<table class='log-table'>" + thead({ title: "Additional IBI Training", colMinutes: "Time Minutes", colDate: "Date Completed" }) + logRows("additional", opts) + "</table></div>";
  }
  function logHTML(opts) {
    var t = me();
    var p1 = SECTIONS.filter(function (s) { return s.page === 1; });
    var p2 = SECTIONS.filter(function (s) { return s.page === 2; });
    var h = "<div class='log-sheet' id='sheet1'>" + sheetHead(t, 1, opts, 2) + "<table class='log-table'>" + thead({ title: "Training Subject- Basics" });
    p1.forEach(function (s) { h += sectionBody(s, opts); });
    h += "</table></div>";
    h += "<div class='log-sheet' id='sheet2'>" + sheetHead(t, 2, opts, 2) + "<table class='log-table'>" + thead({ title: "Training Subject- Basics" });
    p2.forEach(function (s) {
      if (s.id === "electives" || s.id === "firearms") h += thead(s);
      h += sectionBody(s, opts);
    });
    h += "</table>" + signBlock(t, opts) + "</div>";
    if (!opts.officialOnly) h += addendumHTML(opts);
    return h;
  }
  function summaryText() {
    var t = me(); if (!t) return "";
    var qs = quizModules(), done = qs.filter(isDone);
    var lines = ["IBI Secured Transport, Inc. Training Log", "Trainee: " + t.name, "Employee ID: " + t.empId, "Quizzes passed: " + done.length + " of " + qs.length + " (pass mark " + CFG.passMark + "%)", ""];
    officialMods().concat(sectionMods("additional")).forEach(function (m) {
      var r = t.modules && t.modules[m.id];
      var line = "- " + (m.logLabel || m.title) + ": ";
      if (r && r.completedAt) line += "completed " + fmtDate(r.completedAt) + (r.bestScore != null ? ", best " + r.bestScore + "%" : "") + (r.attempts && r.attempts.length ? ", " + r.attempts.length + " attempt(s)" : "");
      else if (r && r.attempts && r.attempts.length) line += "not yet passed, best " + r.bestScore + "%";
      else line += "not started";
      lines.push(line);
    });
    var jj = sectionMods("jjk").filter(function (m) { return !!quizFor(m); });
    if (jj.length) {
      lines.push("", "J. J. Keller: Hours of Service Training (outside course, not counted in the 49.6 hours)");
      jj.forEach(function (m) {
        var r = t.modules && t.modules[m.id];
        lines.push("- " + m.title + ": " + (r && r.completedAt ? "completed " + fmtDate(r.completedAt) + (r.bestScore != null ? ", best " + r.bestScore + "%" : "") : r && r.attempts && r.attempts.length ? "not yet passed, best " + r.bestScore + "%" : "not started"));
      });
    }
    lines.push("", "Signed on screen: " + (t.signature ? "yes, " + fmtDate(t.signedDate + "T12:00:00") : "not yet"), "Generated " + fmtDate(new Date().toISOString()) + " by the IBI offline training app, version " + CFG.version + ".");
    return lines.join("\n");
  }

  /* ---------- My Training Log (modern progress) ---------- */
  function groups() {
    return [
      { id: "basics", title: "Basics", hours: 10.8, minutes: sectionMinutes("basics"), sids: ["basics"], officialNote: "" },
      { id: "ops", title: "Operational Policies", hours: 7.2, minutes: sectionMinutes("ops-p1") + sectionMinutes("ops-p2"), sids: ["ops-p1", "ops-p2"], officialNote: "Together, Basics and Operational Policies are the official Basic classroom total of 18.0 hours." },
      { id: "electives", title: "Electives", hours: 7.58, minutes: sectionMinutes("electives"), sids: ["electives"] },
      { id: "firearms", title: "Firearms", hours: 24, minutes: sectionMinutes("firearms"), sids: ["firearms"] }
    ];
  }
  function completedMinutes(sids) {
    return MODULES.filter(function (m) { return sids.indexOf(m.section) >= 0 && isDone(m); }).reduce(function (n, m) { return n + (m.minutes || 0); }, 0);
  }
  function nextUp() {
    var list = officialMods();
    for (var i = 0; i < list.length; i++) if (statusOf(list[i]) !== "passed") return list[i];
    var add = sectionMods("additional");
    for (var j = 0; j < add.length; j++) if (statusOf(add[j]) !== "passed") return add[j];
    return null;
  }
  function ringSVG(pct, label, sub) {
    var r = 52, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, pct / 100)));
    return "<svg class='ring' viewBox='0 0 120 120' aria-hidden='true'><circle class='ring-bg' cx='60' cy='60' r='52'></circle>" +
      "<circle class='ring-fg' cx='60' cy='60' r='52' stroke-dasharray='" + c.toFixed(2) + "' stroke-dashoffset='" + off.toFixed(2) + "'></circle></svg>" +
      "<div class='ring-label'><b>" + esc(label) + "</b><span>" + esc(sub) + "</span></div>";
  }
  function progressView() {
    var t = me(), totalMin = 1080 + 455 + 1440, doneMin = completedMinutes(["basics", "ops-p1", "ops-p2", "electives", "firearms"]);
    var pct = totalMin ? Math.round(doneMin / totalMin * 100) : 0;
    var doneH = hoursOf(doneMin), allOfficial = officialMods(), passedN = allOfficial.filter(isDone).length;
    var next = nextUp(), complete = passedN === allOfficial.length && allOfficial.length > 0;
    var h = "<div class='progress-view no-print'>";
    if (complete) h += "<div class='badge-done' role='status'><span class='badge-star' aria-hidden='true'>&#9733;</span> Training complete. All 49.6 official hours are recorded. Sign your Training Log and send the PDF to Tom and Chad.</div>";
    h += "<div class='prog-hero'><img class='hero-logo' src='img/brand/logo-shield-white.svg' alt='IBI' style='height:72px'>" +
      "<div class='ring-wrap'>" + ringSVG(pct, pct + "%", doneH.toFixed(1) + " of 49.6 h") + "</div>" +
      "<div class='prog-copy'><h1>My Training Log</h1>" +
      (t ? "<p>Welcome back, <b>" + esc(t.name) + "</b>. " + passedN + " of " + allOfficial.length + " official topics are complete.</p>" : "<p>Sign in to track your hours and scores.</p>") +
      "<p class='small muted'>Official program: 49.6 hours (Basics 18.0, including Operational Policies; Electives 7.58; Firearms 24). Additional IBI Training is tracked separately and is not part of that total.</p>";
    if (next) h += "<div class='next-up'><span class='muted small'>Next up</span><a href='#/module/" + next.id + "'>" + esc(next.title) + "</a><span class='muted small'>" + (next.minutes != null ? next.minutes + " min" : "Additional") + (next.restricted ? " · Restricted" : "") + "</span></div>";
    h += "</div></div>";
    h += "<div class='section-bars'>";
    groups().forEach(function (g, idx) {
      var got = completedMinutes(g.sids), p = g.minutes ? Math.round(got / g.minutes * 100) : 0;
      h += "<div class='sbar'><div class='sbar-top'><b>" + esc(g.title) + "</b><span>" + hoursOf(got).toFixed(1) + " of " + g.hours + " h</span></div>" +
        "<div class='progress'><span style='width:" + p + "%'></span></div></div>";
    });
    h += "</div><p class='small muted'>Basics 10.8 hours plus Operational Policies 7.2 hours equal the official Basic classroom total of 18.0 hours.</p>";
    groups().concat([{ id: "additional", title: "Additional IBI Training", sids: ["additional"], hours: null, minutes: 0 }, { id: "jjk", title: "J. J. Keller: Hours of Service Training", sids: ["jjk"], hours: null, minutes: 0 }]).forEach(function (g) {
      h += "<div class='section-title'><h2>" + esc(g.title) + "</h2>" + (g.id === "additional" ? "<small>Not counted in the 49.6-hour total</small>" : g.id === "jjk" ? "<small>Licensed outside course. Not counted in the 49.6-hour total</small>" : "<small>" + g.hours + " h</small>") + "</div><div class='check-list'>";
      var rows = g.sids.reduce(function (a, sid) { return a.concat(sectionMods(sid)); }, []);
      rows.forEach(function (m) {
        var st = t ? statusOf(m) : "none", r = t && t.modules && t.modules[m.id];
        var meta = [];
        if (m.minutes != null) meta.push(m.minutes + " min");
        if (st === "passed") {
          if (r && r.bestScore != null) meta.push("Score " + r.bestScore + "%");
          if (r && r.completedAt) meta.push(fmtDate(r.completedAt));
        } else if (st === "progress" && r && r.bestScore != null) meta.push("Best " + r.bestScore + "%");
        h += "<a class='check-row " + st + "' href='#/module/" + m.id + "'>" +
          "<span class='check-mark' aria-hidden='true'></span>" +
          "<span class='check-main'><b>" + esc(m.title) + (m.restricted ? " <span class='lock-ico' title='Restricted'>🔒</span>" : "") + "</b><span>" + esc(meta.join(" · ")) + "</span></span>" +
          "<span class='status-pill " + st + "'>" + statusLabel(st) + "</span></a>";
      });
      h += "</div>";
    });
    h += "</div>";
    return h;
  }
  function logToolbar(t, formMode) {
    return "<div class='log-toolbar no-print'>" +
      (formMode ? "<a class='btn gold' href='#/log'>My Training Log</a>" : "<a class='btn ghost' href='#/log/form'>Official form</a>") +
      "<button class='btn' id='print-filled'" + (t ? "" : " disabled") + ">Print official form</button>" +
      "<button class='btn ghost' id='print-blank'>Print blank form</button>" +
      (t ? "<button class='btn gold' id='sign-btn'>" + (t.signature ? "Re-sign on screen" : "Sign on screen") + "</button><button class='btn' id='pdf-btn'>Save official form as PDF</button><button class='btn' id='mail-btn'>Email to Tom and Chad</button><button class='btn ghost' id='copy-btn'>Copy summary</button>" +
        "<button class='btn' id='print-all-records'>Print all my records</button><button class='btn' id='pdf-all-records'>Save all my records as PDF</button><button class='btn ghost' id='print-selected'>Print selected</button>" : "") +
      "</div>";
  }
  function bindLogActions(t) {
    function printWith(blank) {
      var host = document.getElementById("sheets");
      host.innerHTML = logHTML({ blank: blank, officialOnly: true });
      setTimeout(function () { window.print(); host.innerHTML = logHTML({ blank: false, officialOnly: false }); }, 50);
    }
    document.getElementById("print-blank").onclick = function () { printWith(true); };
    var pf = document.getElementById("print-filled"); if (pf) pf.onclick = function () { printWith(false); };
    if (!t) return;
    document.getElementById("sign-btn").onclick = openSign;
    document.getElementById("pdf-btn").onclick = function () { makePDF(true); };
    document.getElementById("mail-btn").onclick = function () {
      var subj = "Training Log: " + t.name + " (Employee ID " + t.empId + ")";
      var body = summaryText() + "\n\nThe signed Training Log PDF is attached.\n\n(Trainee: attach the PDF you saved before sending. Email links cannot attach files.)";
      location.href = "mailto:" + CFG.emailTo.join(",") + "?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(body);
      msg("Your email program should open with a draft. Remember to attach the saved PDF.", "info");
    };
    document.getElementById("copy-btn").onclick = function () { copyText(summaryText()); };
    document.getElementById("print-all-records").onclick = function () { window.IBI_APP.printAllRecords(t); };
    document.getElementById("pdf-all-records").onclick = function () { window.IBI_APP.pdfAllRecords(t); };
    document.getElementById("print-selected").onclick = function () { window.IBI_APP.openSelectRecords(t, false); };
  }
  function viewLog(formMode) {
    var t = me();
    var h = logToolbar(t, formMode);
    if (!t) h += "<div class='notice warn no-print'>Sign in first to fill the log with your results. You can still print a blank official form.</div>";
    if (t) h += "<div class='notice info no-print'><b>How to send it:</b> 1) Sign on screen. 2) Click <b>Save as PDF</b>; the file goes to your Downloads folder (the official 2-page form, plus a third page for Additional IBI Training). 3) Click <b>Email to Tom and Chad</b> and attach that PDF yourself. Email links cannot attach files.</div>";
    h += "<div id='log-msg'></div>";
    if (!formMode) h += progressView();
    h += "<div id='sheets'" + (formMode ? "" : " class='print-only-sheets'") + ">" + logHTML({ blank: false }) + "</div>";
    app.innerHTML = h;
    bindLogActions(t);
  }
  function msg(text, kind) { var el = document.getElementById("log-msg"); if (el) el.innerHTML = "<div class='notice " + (kind || "info") + "'>" + esc(text) + "</div>"; }
  function copyText(s) {
    function fallback() { var ta = document.createElement("textarea"); ta.value = s; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); msg("Summary copied. Paste it into an email or message.", "ok"); } catch (e) { msg("Copy failed. Select the text manually.", "bad"); } ta.remove(); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(s).then(function () { msg("Summary copied. Paste it into an email or message.", "ok"); }, fallback); else fallback();
  }
  function openSign() {
    var t = me();
    var el = modal("<h2>Sign your Training Log</h2><p class='small muted'>Sign with your mouse, finger, or stylus. By signing you confirm the training listed as completed was completed by you.</p><div class='sig-pad-wrap'><canvas id='sigc'></canvas></div><label for='sdate'>Date</label><input id='sdate' type='date' value='" + (t.signedDate || todayISO()) + "'><div class='btn-row'><button class='btn gold' id='sig-ok'>Save signature</button><button class='btn ghost' id='sig-clear'>Clear</button><button class='btn ghost' id='sig-cancel'>Cancel</button></div>");
    var c = el.querySelector("#sigc"), ratio = Math.max(window.devicePixelRatio || 1, 1);
    c.width = c.offsetWidth * ratio; c.height = c.offsetHeight * ratio; c.getContext("2d").scale(ratio, ratio);
    var pad = new window.SignaturePad(c, { penColor: "#0b1f3a", backgroundColor: "rgba(255,255,255,0)" });
    el.querySelector("#sig-clear").onclick = function () { pad.clear(); };
    el.querySelector("#sig-cancel").onclick = closeModal;
    el.querySelector("#sig-ok").onclick = function () {
      if (pad.isEmpty()) { alert("Please sign first."); return; }
      var d = el.querySelector("#sdate").value || todayISO();
      t.signature = pad.toDataURL("image/png"); t.signedDate = d; save(db); closeModal(); route(); msg("Signature saved. Now click Save as PDF.", "ok");
    };
    window.__sigPad = pad;
  }

  /* ---------- PDF (jsPDF, drawn by hand so it works offline) ---------- */
  function makePDF(download) {
    var t = me(); if (!t) return null;
    var J = window.jspdf && window.jspdf.jsPDF; if (!J) { msg("The PDF library did not load.", "bad"); return null; }
    var doc = new J({ unit: "pt", format: "letter" });
    var W = 612, L = 36, R = W - 36, cols = [L, L + 250, L + 308, L + 378, L + 444, R];
    var sig = t.signature, y, rowH = 13.2;
    var co = CFG.logCompany || "IBI Secured Transport, Inc.";
    var title = CFG.logTitle || "Training Log";
    function head(page, pages, headerSpec) {
      var logoY = 22;
      if (window.IBI_LOGO_PNG) {
        try {
          var lw = 52, lh = 52 * ((window.IBI_LOGO_H || 55) / (window.IBI_LOGO_W || 82));
          doc.addImage(window.IBI_LOGO_PNG, "PNG", (W - lw) / 2, 14, lw, lh);
          logoY = 14 + lh + 8;
        } catch (e) { logoY = 28; }
      }
      doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text(co, W / 2, logoY, { align: "center" });
      doc.setFontSize(16); doc.text(title, W / 2, logoY + 16, { align: "center" });
      doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.text(page + " of " + pages, W / 2, logoY + 28, { align: "center" });
      doc.setFontSize(9); doc.text("Employee name: " + t.name, L, logoY + 42); doc.text("Employee ID: " + t.empId, L + 300, logoY + 42);
      y = logoY + 50;
      row([headerSpec.title || "Training Subject- Basics", headerSpec.colMinutes || "Time Minutes", headerSpec.colDate || "Date Completed", "Quiz Score", "Employee Signature"], { bold: true, fill: [233, 237, 242], h: 16 });
    }
    function row(cells, o) {
      o = o || {};
      var wrap = [];
      if (!o.span && cells[0]) wrap = doc.splitTextToSize(String(cells[0]), cols[1] - cols[0] - 6);
      var h = o.h || Math.max(rowH, 4 + wrap.length * 9);
      if (o.fill) { doc.setFillColor(o.fill[0], o.fill[1], o.fill[2]); doc.rect(L, y, R - L, h, "F"); }
      doc.setDrawColor(0); doc.setLineWidth(0.5);
      if (o.span) doc.rect(L, y, R - L, h);
      else for (var i = 0; i < 5; i++) doc.rect(cols[i], y, cols[i + 1] - cols[i], h);
      doc.setFont("helvetica", o.bold ? "bold" : "normal"); doc.setFontSize(o.size || 7.4);
      var ty = y + (wrap.length > 1 ? 10 : h - 4);
      if (o.span) doc.text(String(cells[0]), L + 4, y + h - 4);
      else for (var j = 0; j < 5; j++) {
        if (cells[j] == null || cells[j] === "") continue;
        if (j === 0) doc.text(wrap, cols[0] + 3, y + 9);
        else doc.text(String(cells[j]), (cols[j] + cols[j + 1]) / 2, y + h - 4, { align: "center" });
      }
      if (o.sigImg) { try { doc.addImage(o.sigImg, "PNG", cols[4] + 10, y + 1, cols[5] - cols[4] - 20, Math.max(10, h - 2)); } catch (e) {} }
      y += h;
    }
    function total(r) {
      doc.setFillColor(251, 246, 227); doc.rect(L, y, R - L, rowH, "F");
      for (var i = 0; i < 5; i++) doc.rect(cols[i], y, cols[i + 1] - cols[i], rowH);
      doc.setFont("helvetica", "bold"); doc.setFontSize(7.6);
      doc.text(r.label, L + 3, y + rowH - 4);
      doc.text(String(r.value), (cols[1] + cols[2]) / 2, y + rowH - 4, { align: "center" });
      y += rowH;
    }
    function writeSection(s, withGroup) {
      if (withGroup) row([s.title], { span: true, bold: true, fill: [243, 245, 248], h: 14 });
      sectionMods(s.id).forEach(function (m) {
        var r = t.modules && t.modules[m.id], done = r && r.completedAt;
        row([(m.logLabel || m.title) + (m.logVideoMark ? " (video)" : ""), minutesText(m), done ? fmtDate(r.completedAt) : "", done && r.bestScore != null ? r.bestScore + "%" : "", ""], { sigImg: done && sig ? sig : null });
      });
      (s.afterTotals || []).forEach(total);
    }
    var p1 = SECTIONS.filter(function (s) { return s.page === 1; });
    var p2 = SECTIONS.filter(function (s) { return s.page === 2; });
    head(1, 2, { title: "Training Subject- Basics" });
    p1.forEach(function (s) { writeSection(s, s.id === "ops-p1"); });
    doc.addPage();
    rowH = 12.6;
    head(2, 2, { title: "Training Subject- Basics" });
    p2.forEach(function (s) {
      if (s.id === "electives" || s.id === "firearms") {
        row([s.title, s.colMinutes || "Minutes", s.colDate || "Completed", "Quiz Score", "Employee Signature"], { bold: true, fill: [233, 237, 242], h: 16 });
        writeSection(s, false);
      } else writeSection(s, false);
    });
    y += 22;
    if (y > 700) { doc.addPage(); y = 60; }
    function sigBox(x1, x2, label, img, date) {
      doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setLineWidth(0.5);
      doc.line(x1, y, x2 - 62, y); doc.line(x2 - 54, y, x2, y);
      if (img) { try { doc.addImage(img, "PNG", x1 + 20, y - 22, 130, 21); } catch (e) {} }
      if (date) doc.text(date, x2 - 52, y - 3);
      doc.text(label, x1, y + 9); doc.text("Date", x2 - 54, y + 9);
    }
    var mid = (L + R) / 2;
    sigBox(L, mid - 10, "Employee signature" + (sig ? " (signed electronically)" : ""), sig, sig ? fmtDate(t.signedDate + "T12:00:00") : "");
    sigBox(mid + 10, R, "Trainer / Branch Manager signature", null, "");
    y += 32;
    sigBox(L, mid - 10, "Manager of Safety and Administration", null, "");
    doc.setFontSize(7); doc.setFont("helvetica", "italic");
    doc.text("Generated " + new Date().toLocaleString() + " by the IBI offline training app, version " + CFG.version + ".", L, 782);

    /* Page 3: Additional IBI Training (not official totals) */
    doc.addPage();
    rowH = 16;
    head(3, 3, { title: "Additional IBI Training" });
    doc.setFont("helvetica", "italic"); doc.setFontSize(8);
    doc.text("These lessons are from IBI's materials but are not rows on the official 49.6-hour Training Log. They are not counted in the totals.", L, y + 2);
    y += 14;
    writeSection({ id: "additional", afterTotals: [] }, false);

    var name = "IBI-Training-Log-" + t.name.replace(/[^A-Za-z0-9]+/g, "-") + "-" + todayISO() + ".pdf";
    if (download) { doc.save(name); msg("Saved " + name + " to your Downloads folder. The official form is pages 1 and 2. Page 3 is Additional IBI Training. Next: click Email to Tom and Chad, then attach this file.", "ok"); }
    window.__lastPdf = { name: name, size: doc.output("arraybuffer").byteLength, pages: 3 };
    return doc;
  }

  function viewHelp() {
    app.innerHTML = "<div class='card'><h1>Help</h1><h3>Saving your progress</h3><p>Progress is saved in this browser on this computer, under your employee ID. Use the same computer and browser to continue. Clearing the browser's data erases it.</p>" +
      "<h3>Videos</h3><p>Videos play from the <span class='kbd'>videos</span> folder next to this page. Use the full-screen button for a larger picture.</p>" +
      (CFG.preview ? "" : "<h3>J. J. Keller course</h3><p>The J. J. Keller Hours of Service Training is a licensed outside course. It opens in a new tab from the J. J. Keller modules and runs from the <span class='kbd'>external/jjkeller-hos</span> folder. Its video files must be in <span class='kbd'>external/jjkeller-hos/jjk/pep</span>. If a video does not play, ask your administrator.</p>") +
      "<h3>Restricted modules</h3><p>Some modules cover company procedures and need a PIN from your trainer or Branch Manager.</p>" +
      "<h3>Sending your log</h3><p>Sign on screen, save the official Training Log PDF, then use the email button and attach the PDF. Or print the log and sign it by hand.</p>" +
      "<h3>Audit records (print and PDF)</h3><p>Each module has a <b>Print completion record</b> button after you take its quiz or mark it complete. The record shows your name and employee ID, the module, video or reading date, quiz score, pass or fail, every attempt, and the questions with your answers and the correct answers. It also has a unique Record ID and signature lines. From the Training Log you can <b>Print all my records</b> or <b>Print selected</b>, and save the same pages as a PDF. On a phone, use Print and choose Save as PDF or Share.</p>" +
      "<p>Progress is stored only in this browser on this computer (local storage). It is not stored on a company server. If the browser data is cleared, or if you use a different computer or browser, the on-screen history is gone. <b>The printed page or saved PDF is the audit record.</b> Email that PDF to " + esc(CFG.emailToNames) + " and keep a copy in the employee's personnel file. Use Export on this page or on Trainer Records to keep a JSON backup.</p>" +
      "<h3>Questions</h3><p>Branch Manager: Robert \"Chad\" Smith, (801) 972-5764, rsmith@ibiarmored.com<br>Manager of Safety and Administration: Tom Kyrk, (609) 883-1100, tkyrk@ibiarmored.com</p>" +
      "<h3>Trainer records</h3><p class='small'>Trainee records on this computer: " + Object.keys(db.trainees).length + ". A trainer can look up a trainee stored here and print or save their completion records." + (CFG.preview ? "" : " The supervisor PIN is required.") + "</p>" +
      "<div class='btn-row'><a class='btn' href='#/admin'>Open trainer records</a> <button class='btn small ghost' id='export-btn' type='button'>Export all records (JSON)</button></div></div>";
    document.getElementById("export-btn").onclick = function () {
      if (window.IBI_APP.exportAllRecords) window.IBI_APP.exportAllRecords();
      else {
        var blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" }), a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = "ibi-training-records-" + todayISO() + ".json"; a.click();
      }
    };
  }

  function viewRecordRoute(id) {
    if (window.IBI_APP && window.IBI_APP.viewRecord) window.IBI_APP.viewRecord(id);
    else location.hash = "#/module/" + id;
  }
  function viewAdminRoute(which) {
    if (window.IBI_APP && window.IBI_APP.viewAdmin) window.IBI_APP.viewAdmin(which ? decodeURIComponent(which) : "");
    else location.hash = "#/help";
  }

  /* ---------- router ---------- */
  function route() {
    closeModal();
    var hsh = location.hash || "#/", parts = hsh.replace(/^#\//, "").split("/");
    setNav(hsh); chip();
    if (parts[0] === "start") viewStart();
    else if (parts[0] === "switch") { var id = decodeURIComponent(parts[1] || ""); if (db.trainees[id]) { db.current = id; save(db); } location.hash = "#/modules"; return; }
    else if (parts[0] === "modules") viewModules();
    else if (parts[0] === "module") viewModule(parts[1]);
    else if (parts[0] === "quiz") viewQuiz(parts[1]);
    else if (parts[0] === "log") viewLog(parts[1] === "form");
    else if (parts[0] === "record") viewRecordRoute(parts[1]);
    else if (parts[0] === "admin") viewAdminRoute(parts[1]);
    else if (parts[0] === "help") viewHelp();
    else viewWelcome();
    window.scrollTo(0, 0);
  }
  if (CFG.preview) document.getElementById("preview-banner").hidden = false;
  document.getElementById("footer-version").textContent = "Version " + CFG.version + (CFG.preview ? " (online preview)" : " (offline)");
  window.addEventListener("hashchange", route);
  window.IBI_APP = {
    makePDF: makePDF,
    summaryText: summaryText,
    esc: esc,
    fmtDate: fmtDate,
    todayISO: todayISO,
    byId: byId,
    quizFor: quizFor,
    me: me,
    unlocked: unlocked,
    msg: msg,
    modal: modal,
    closeModal: closeModal,
    getDb: function () { return db; },
    setDb: function (next) { db = next; save(db); },
    rec: rec
  };
  if (window.IBI_AUDIT_BOOT) window.IBI_AUDIT_BOOT();
  route();
})();
