/* M2·00 path, Lesson 2.1 (2.1·01 – 2.1·06), and the shared Lesson complete screen. */
(function () {
  var S = window.M2S = window.M2S || {}, M = window.M2, U = window.M2UI, St = window.M2Store, C = window.M2_CONFIG, MO = window.M2_MOTION, Q = window.M2Quiz, A = window.M2Arc;
  function app() { return window.M2App; }
  function rr() { app().rerender(); }

  /* ---------- M2·00 Module 2 path ---------- */
  S['M2-00'] = {
    render: function () {
      var P = M.PATH, n = St.doneCount(), pd = St.practiceCount(), nextUp = null;
      ['2.1', '2.2', '2.3'].forEach(function (l) { if (!nextUp && !St.state.done[l] && app().isOpen(l)) nextUp = l; });
      var rows = P.rows.map(function (r) {
        var done = !!St.state.done[r.id], open = app().isOpen(r.id), place = St.place(r.id), num = 'num', sub = U.text(r.sub), act = '';
        if (done) { num += ' done'; sub = 'Completed'; act = '<button class="act out" data-act="open" data-v="' + r.id + '">Review</button>'; }
        else if (!open) { sub = 'Locked'; }
        else if (place) { num += ' next'; act = '<button class="act fill" data-act="open" data-v="' + r.id + '">Resume</button>'; }
        else if (r.id === nextUp) { num += ' next'; act = '<button class="act fill" data-act="open" data-v="' + r.id + '">Start</button>'; }
        else { act = '<button class="act outred" data-act="open" data-v="' + r.id + '">Start</button>'; }
        return '<div class="prow" data-row="' + r.id + '"><span class="' + num + '">' + r.id + '</span><div class="meta"><div class="h2">' + U.esc(r.title) + '</div><div class="muted">' + sub + '</div>' + act + '</div></div>';
      }).join('');
      return '<header class="phead"><span class="brand">' + P.brand + '</span><span class="muted">Practice days · ' + pd + '</span></header>' +
        '<main class="body">' + U.eyebrow(P.eyebrow) + U.title(P.title) + '<p class="p">' + U.esc(P.line) + '</p>' +
        '<div class="pline" aria-hidden="true"><i style="width:' + Math.round(n / 3 * 100) + '%"></i></div><div class="muted">' + n + ' of 3 lessons</div>' + rows +
        '</main>' +   // m2-c: no test-build line on the path; the stamp is html[data-build] + M2_CONFIG.build
        '<nav class="tabs" aria-label="Sections">' + P.tabs.map(function (t, i) { return '<span class="' + (i === 0 ? 'on' : '') + '"' + (i ? ' aria-disabled="true"' : ' aria-current="page"') + '>' + t + '</span>'; }).join('') + '</nav>';
    },
    act: { open: function (el) { app().startLesson(el.getAttribute('data-v')); } }
  };

  /* ---------- 2.1·01 Observe · Interior & Exterior (A3) ---------- */
  var obs = { lit: null, seen: {}, timer: 0 };
  // m2-d (Proof S3): after an area tap, scroll the answer panel into view above the footer if it starts under it
  // (smooth; instant under Reduce Motion). Layout does not change; only the page scrolls, and never past the panel's top.
  function showPanel() {
    var pn = document.getElementById('panel'), bd = document.querySelector('.body'), ft = document.querySelector('.foot');
    if (!pn || !bd) return;
    var r = pn.getBoundingClientRect(), b = bd.getBoundingClientRect(), fTop = ft ? ft.getBoundingClientRect().top : b.bottom;
    var d = Math.min(r.bottom + 8 - fTop, r.top - b.top - 8);
    if (d <= 0) return;
    var rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    bd.scrollTo({ top: bd.scrollTop + d, behavior: rm ? 'auto' : 'smooth' });
  }
  function areaBox() {
    var X = window.M2Media, lit = obs.lit;
    // Glass bob drawing: a colour-separated RECONSTRUCTION of the flat book PNG (not original layers). No Interior colour in the book.
    // m2-b (Proof #6): the note's space is always reserved (visibility only), so the buttons never move
    // m2-c (Proof N6): the Interior note now sits inside the panel card BELOW the buttons (Proof m2-a #6 option), so nothing above or at the buttons moves
    // and no empty slot pushes the buttons under the footer on short screens
    return '<div style="margin:8px 0 4px">' + X.bob(lit === 'interior' ? 'none' : lit) + '</div>';
  }
  S['2.1-01'] = {
    render: function () {
      var p = M.PANEL[obs.lit || 'none'];
      return U.top('2.1-01') + '<main class="body">' + U.eyebrow('Observe · 2.1') + U.title('Interior & Exterior Silhouettes') + areaBox() +
        '<p class="p" style="margin:12px 0 0">Tap each box below:</p>' +
        U.toggles(M.AREAS.map(function (a) { return [a.k, a.label]; }), obs.lit, 'area', 'grid2') +
        '<div class="card" id="panel"><div class="eyebrow">' + U.esc(p.tag) + '</div><p class="p" style="margin:0">' + U.esc(p.text) + '</p>' +
        (obs.lit === 'interior' ? U.ph('[ GLASS / MICHAEL: the book drawing has no Interior colour — Interior wash not drawn ]', 'int-note', 'margin:12px 0 0') : '') + '</div></main>' +
        U.foot(app().main('Continue', '2.1-02'));
    },
    enter: function () { obs.lit = null; obs.seen = {}; },
    leave: function () { clearTimeout(obs.timer); obs.lit = null; obs.seen = {}; },
    act: { area: function (el) {
      var k = el.getAttribute('data-v'); obs.lit = k; obs.seen[k] = true; clearTimeout(obs.timer);
      if (Object.keys(obs.seen).length === 4) obs.timer = setTimeout(function () { obs.lit = null; if (app().cur() === '2.1-01') rr(); }, MO.a3Return);
      rr(); showPanel();
    } }
  };

  /* ---------- 2.1·02 Explore · Layers, Graduation & Lines (restored; A1 sweep, A2) ---------- */
  var ctl21 = null;
  S['2.1-02'] = {
    render: function () {
      var a = 0, k = A.kind(a), c = M.LGL[k];
      return U.top('2.1-02') + '<main class="body">' + U.eyebrow('Explore · 2.1') + U.title('Layers, Graduation & Lines') +
        A.svg({ angle: a, interactive: true }) +
        '<p class="p red" style="font-weight:700;margin:4px 0 0">Drag the elevation, or tap a zone.</p>' + A.slider(a) +
        '<div class="card" id="lglcard"><div class="h2" id="lglname">' + c.name + '</div><p class="p" id="lgltext" style="margin:0">' + U.esc(c.text) + '</p></div></main>' +
        U.foot(app().main('Continue', '2.1-03'));
    },
    after: function (root) {
      if (ctl21) ctl21.stop();
      ctl21 = A.mount(root, { angle: 0, autoplay: true, onAngle: function (a, k, changed) {
        if (!changed) return; var c = M.LGL[k];
        root.querySelector('#lglname').textContent = c.name; root.querySelector('#lgltext').textContent = c.text;
      } });
    },
    entered: function () { if (ctl21) ctl21.start(); },
    leave: function () { if (ctl21) ctl21.stop(); ctl21 = null; },
    act: { zone: function (el) { ctl21.slideTo({ lines: 0, graduation: 45, layers: 135 }[el.getAttribute('data-v')]); } }
  };

  /* ---------- 2.1·03 Understand · Where the design lives ---------- */
  S['2.1-03'] = {
    render: function () {
      return U.top('2.1-03') + '<main class="body">' + U.eyebrow('Understand · 2.1') + U.title('Where the design lives') +
        '<div class="panel">When designing a haircut, we must consider the interior and the exterior silhouettes.</div>' +
        '<div class="card white"><div class="row"><span class="h2">Interior</span><span class="eyebrow" style="margin:0">Layers · Graduation</span></div><p class="p" style="margin:4px 0 0">When designing for layers and graduation, the majority of the design is in the interior.</p></div>' +
        '<div class="card white"><div class="row"><span class="h2">Exterior</span><span class="eyebrow" style="margin:0">Lines</span></div><p class="p" style="margin:4px 0 0">When designing for lines, the majority of the design is in the exterior. It has three main areas:</p>' +
        '<div class="chips" aria-label="Exterior areas"><span class="chip">Fringe</span><span class="chip">Face Frame</span><span class="chip">Length</span></div></div></main>' +
        U.foot(app().main('Continue', '2.1-04'));
    }
  };

  /* ---------- 2.1·04 / 2.1·05 Review questions ---------- */
  function q21(id, qi, eyebrow, next) {
    S[id] = {
      render: function () {
        var q = M.Q21[qi], media = '';
        if (q.diagram) media = A.svg({ lit: 'layers' }) + A.legend('layers');
        var extra = q.rightDrawing ? '<div style="margin:8px 0">' + window.M2Media.bob(null, true) + '</div>' : '';
        return U.top(id) + '<main class="body">' + U.eyebrow(eyebrow) + Q.body('2.1', M.Q21, qi, { media: media, rightExtra: extra }) + '</main>' +
          U.foot(app().ret && app().ret.from !== id ? app().main('', '') : Q.button('2.1', qi, 'data-act="qnext"'));
      },
      after: function (root) { Q.scrollFb(root); },
      act: {
        qpick: function (el) { Q.pick('2.1', qi, +el.getAttribute('data-k')); rr(); },
        qcheck: function () { Q.check('2.1', M.Q21, qi); rr(); },
        qretry: function () { Q.retry('2.1'); rr(); },
        qnext: function () { Q.reset('2.1'); if (next === '2.1-06') St.complete('2.1', 2); app().go(next); }
      }
    };
  }
  q21('2.1-04', 0, 'Review · Question 1 of 2', '2.1-05');
  q21('2.1-05', 1, 'Review · Question 2 of 2', '2.1-06');

  /* ---------- Lesson complete (shared; A6 confetti once, 2,400 ms) ---------- */
  var PIECES = [[8, 22, 14, 6, 0, -25, 'p'], [24, 12, 10, 10, 75, 30, 'c'], [41, 28, 12, 5, 150, 15, 'p'], [58, 10, 8, 8, 225, 45, 'c'], [72, 24, 14, 6, 300, -35, 'p'], [86, 14, 10, 10, 375, 20, 'c'], [16, 40, 8, 8, 450, 40, 'p'], [64, 42, 12, 5, 525, -20, 'c'], [92, 36, 6, 12, 600, 25, 'p']];
  window.M2Complete = function (cfg) {
    S[cfg.id] = {
      complete: true,
      render: function () {
        var sc = St.state.scores[cfg.lesson] || { of: cfg.of, last: 0 }, pd = St.practiceCount(), n = St.doneCount();
        var conf = PIECES.map(function (p) {
          return '<i style="left:' + p[0] + '%;top:' + p[1] + '%;width:' + p[2] + 'px;height:' + p[3] + 'px;background:' + (p[6] === 'p' ? 'var(--paper)' : 'var(--charcoal)') + ';--r:' + p[5] + 'deg;animation-delay:' + p[4] + 'ms;transform:rotate(' + p[5] + 'deg)"></i>';
        }).join('');
        return '<header class="top" style="position:absolute;z-index:2;left:0;right:0"><button class="x" data-act="exit" aria-label="Back to the Module 2 path" style="color:var(--paper)">×</button></header>' +
          '<main class="body" style="padding:0">' +
          '<section class="done-top"><div class="confetti" aria-hidden="true">' + conf + '</div>' + U.eyebrow(cfg.eyebrow) + '<h1>' + U.esc(cfg.head) + '</h1><p>' + U.esc(cfg.line) + '</p></section>' +
          '<div style="padding:0 var(--gut)"><div class="stats"><div><b>' + sc.last + '/' + sc.of + '</b><span>Correct</span></div><div><b>' + pd + '</b><span>' + (pd === 1 ? 'Practice day' : 'Practice days') + '</span></div><div><b>' + n + '/3</b><span>Module 2</span></div></div>' +
          '<div class="eyebrow dark" style="margin-top:16px">' + U.esc(cfg.nextLabel) + '</div><div class="h2">' + U.esc(cfg.next) + '</div></div></main>' +
          U.foot(U.cta('Continue', 'data-act="done"', { cls: 'dark' }));
      },
      act: { done: function () { var t = C.completeGoesTo[cfg.lesson]; app().go(t === 'path' ? 'M2-00' : t); } }
    };
  };
  window.M2Complete({ id: '2.1-06', lesson: '2.1', of: 2, eyebrow: 'Lesson 2.1 complete', head: 'You can see both silhouettes.', line: 'Interior for layers and graduation. Exterior for lines.', nextLabel: 'Next', next: '2.2 · 9 Core Silhouettes' });
})();
