/* Lesson 2.2 · 9 Core Silhouettes (2.2·01 – 2.2·11). Words: canvas-text/2.1-2.2-wireframe.md. */
(function () {
  var X = window.M2Media;
  var S = window.M2S, M = window.M2, U = window.M2UI, St = window.M2Store, Q = window.M2Quiz, A = window.M2Arc;
  function app() { return window.M2App; }
  function rr() { app().rerender(); }

  S['2.2-01'] = {
    render: function () {
      return U.top('2.2-01') + '<main class="body">' + U.eyebrow('Observe · 2.2') + U.title('9 Core Silhouettes') +
        U.ph('[ Embed Kajabi video · 2:00 ] [ GLASS / THE DON: 2.2 lesson video (Kajabi lists 1:46) ]', 'media video') +
        '<div class="panel"><div class="eyebrow">The idea</div>Silhouettes are made up of 3 basic Shapes &amp; Elevation.</div></main>' +
        U.foot(app().main('Continue', '2.2-02'));
    }
  };

  /* 2.2·02 Elevation Arc: A1 sweep (3 passes, rests at 45°), A2 slider / presets / zones / bars */
  var ctl = null, restK = 'lines';
  function compare(p, k) { var T = M.TECH; return p === k ? 'Still ' + T[k].name + '. Move the elevation across 0° or 90° to see the result change.' : T[p].name + ': ' + T[p].summary.toLowerCase() + ' → ' + T[k].name + ': ' + T[k].summary.toLowerCase(); }
  S['2.2-02'] = {
    render: function () {
      var t = M.TECH.lines;
      return U.top('2.2-02') + '<main class="body">' + U.eyebrow('Explore · 1 of 5') + U.title('The Elevation Arc') +
        A.svg({ angle: 0, interactive: true }) +
        '<p class="p red" style="font-weight:700;margin:4px 0 0">Drag the elevation, or tap a zone.</p>' + A.slider(0) +
        '<div class="card"><div class="h2" id="sum">' + t.summary + '</div>' +
        '<div class="meter"><span class="lbl" style="margin:0">Weight</span><div class="track"><div class="fill" id="wb" style="width:100%"></div></div></div>' +
        '<div class="meter"><span class="lbl" style="margin:0">Movement</span><div class="track"><div class="fill dark" id="mb" style="width:0%"></div></div></div></div>' +
        '<div class="tog grid4" style="display:grid;grid-template-columns:repeat(4,1fr)">' + [0, 45, 90, 180].map(function (v) { return '<button class="btn" data-act="preset" data-v="' + v + '" aria-pressed="false">' + v + '°</button>'; }).join('') + '</div>' +
        '<div class="card white" id="tcard"><div class="row"><span class="h2" id="tn">Lines</span><span class="red" id="tr">0°</span></div><p class="p" id="td">' + U.esc(t.def) + '</p><p class="p" id="tw" style="margin:0">' + U.esc(t.where) + '</p></div>' +
        '<div class="callout"><b class="mk">!</b><p class="p" style="margin:0">' + U.esc(M.TILT) + '</p></div>' +
        '<div class="lbl">Compare · before / after</div><p class="p" id="cmp">' + U.esc(compare('lines', 'graduation')) + '</p></main>' +
        U.foot(app().main('Continue', '2.2-03'));
    },
    after: function (root) {
      if (ctl) ctl.stop(); restK = 'lines';
      ctl = A.mount(root, { angle: 0, autoplay: true, onDragEnd: function (a) { var k = A.kind(a); root.querySelector('#cmp').textContent = compare(restK, k); restK = k; }, onAngle: function (a, k, changed) {
        root.querySelector('#wb').style.width = Math.round(100 * Math.max(0, 1 - a / 135)) + '%';
        root.querySelector('#mb').style.width = Math.round(100 * Math.min(1, a / 135)) + '%';
        root.querySelectorAll('[data-act="preset"]').forEach(function (b) { var on = +b.getAttribute('data-v') === a; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
        if (!changed) return; var t = M.TECH[k];
        root.querySelector('#sum').textContent = t.summary; root.querySelector('#tn').textContent = t.name; root.querySelector('#tr').textContent = t.range;
        root.querySelector('#td').textContent = t.def; root.querySelector('#tw').textContent = t.where;
      } });
      var rng = root.querySelector('#rng');
      rng.addEventListener('change', function () { var k = A.kind(+rng.value); root.querySelector('#cmp').textContent = compare(restK, k); restK = k; });
    },
    entered: function () { if (ctl) ctl.start(); },
    leave: function () { if (ctl) ctl.stop(); ctl = null; },
    act: {
      preset: function (el, e) { var v = +el.getAttribute('data-v'); this.land(v); ctl.slideTo(v); },
      zone: function (el) { var v = { lines: 0, graduation: 45, layers: 135 }[el.getAttribute('data-v')]; this.land(v); ctl.slideTo(v); },
      land: function (v) { var k = A.kind(v); document.getElementById('cmp').textContent = compare(restK, k); restK = k; }
    }
  };
  S['2.2-02'].act.preset = S['2.2-02'].act.preset.bind(S['2.2-02'].act); S['2.2-02'].act.zone = S['2.2-02'].act.zone.bind(S['2.2-02'].act);

  /* 2.2·03 Nine-Silhouette Lab (A4: red outline, 80% dark layer; instant) */
  var lab = { s: 'square', e: 'lines', mode: 'all' };
  S['2.2-03'] = {
    render: function () {
      var L = M.LAB, ex = L.E[lab.e], Sn = { square: 'Square', round: 'Round', triangle: 'Triangle' };
      var grid = '<div class="lab" role="grid"><span></span>' + M.SHAPES.map(function (s) { var i = s[1].indexOf(' '); return '<span class="hd"><span class="g">' + s[1].slice(0, i) + '</span> <span class="w">' + s[1].slice(i + 1) + '</span></span>'; }).join('');   // m2-c: glyph and word can stack below 360 px
      [['lines', 'Lines', '0°'], ['graduation', 'Graduation', '< 90°'], ['layers', 'Layers', '90°+']].forEach(function (r) {
        grid += '<span class="rl">' + r[1] + '<br><span class="muted">' + r[2] + '</span></span>';
        M.SHAPES.forEach(function (s) {
          var on = lab.s === s[0] && lab.e === r[0], lit = lab.mode === 'all' || (lab.mode === 'row' && lab.e === r[0]) || (lab.mode === 'col' && lab.s === s[0]);
          grid += '<button class="cell' + (on ? ' on' : '') + (lit ? '' : ' dim') + '" aria-pressed="' + on + '" aria-label="' + Sn[s[0]] + ' · ' + r[1] + '" data-act="cell" data-s="' + s[0] + '" data-e="' + r[0] + '">' + X.sil(s[0] + ':' + r[0], 'd', '') + '</button>';
        });
      });
      grid += '</div>';
      return U.top('2.2-03') + '<main class="body">' + U.eyebrow('Explore · 2 of 5') + U.title('Nine-Silhouette Lab') +
        '<p class="p">Every silhouette is one shape and one elevation. Tap a cell. Then move along a row or a column and see which part changed.</p>' +
        U.toggles([['all', 'All 9'], ['row', 'Same Elevation with different Shapes'], ['col', 'Same Shape at different Elevations']], lab.mode, 'mode', 'labf') + grid +
        '<div class="card white"><div class="row"><span class="h2">' + Sn[lab.s] + ' · ' + ex.name + '</span><span class="red">' + ex.range + '</span></div>' +
        '<div class="pair" style="margin:8px 0">' + X.sil(lab.s + ':' + lab.e, 'd', Sn[lab.s] + ' · ' + ex.name + ' diagram') + X.sil(lab.s + ':' + lab.e, 'p', Sn[lab.s] + ' · ' + ex.name + ' photo', lab.e) + '</div>' +
        X.glb(X.SIL[lab.s + ':' + lab.e].m, Sn[lab.s] + ' · ' + ex.name, '[ GLASS / MICHAEL: no Triangle · Graduation 3D model in the book (reuse Sil_Sec_Dir_CONE, use DwnOutFromDiag, or keep this placeholder) ]', 'media') +
        '<p class="cap" style="margin:4px 0 0">Drag to rotate · pinch to zoom</p>' +
        '<dl class="p" style="margin:0"><dt class="lbl" style="margin:8px 0 0">Shape</dt><dd style="margin:0">' + Sn[lab.s] + '</dd><dt class="lbl" style="margin:8px 0 0">Elevation</dt><dd style="margin:0">' + ex.name + ' (' + ex.range + ')</dd>' +
        '<dt class="lbl" style="margin:8px 0 0">Weight</dt><dd style="margin:0">' + ex.weight + '</dd><dt class="lbl" style="margin:8px 0 0">Interior hair</dt><dd style="margin:0">' + U.esc(ex.interior) + '</dd></dl>' +
        '<p class="p" style="margin-top:12px">' + U.esc(L.WHERE[lab.e](lab.s)) + '</p>' +
        U.ph('[ INSTRUCTOR: 1–2 line note on how ' + Sn[lab.s] + ' · ' + ex.name + ' reads on the head ]') +
        '<p class="cap">Shape studied in depth in Lesson ' + L.STUDY[lab.s] + '</p></div></main>' +
        U.foot(app().main('Continue', '2.2-04'));
    },
    act: {
      cell: function (el) { lab.s = el.getAttribute('data-s'); lab.e = el.getAttribute('data-e'); rr(); },
      mode: function (el) { lab.mode = el.getAttribute('data-v'); rr(); }
    }
  };

  /* 2.2·04 – 2.2·06 Lines / Graduation / Layers (A5 swap, instant) */
  var shapeSel = { lines: 'square', graduation: 'square', layers: 'square' };
  function lgl(id, e, eyebrow, title, sub, range, next) {
    S[id] = {
      render: function () {
        var s = shapeSel[e], Sn = { square: 'Square', round: 'Round', triangle: 'Triangle' }[s], hex = M.TECH[e].hex;
        return U.top(id) + '<main class="body">' + U.eyebrow(eyebrow) + U.title(title) + '<p class="p">' + sub + '</p>' +
          U.toggles(M.SHAPES.map(function (x) { return [x[0], x[1]]; }), s, 'shape', 'grid3') +
          '<div class="pair">' + X.sil(s + ':' + e, 'd', Sn + ' · ' + title + ' head diagram') + X.sil(s + ':' + e, 'p', Sn + ' · ' + title + ' model photo', e) + '</div>' +
          '<div class="card"><div class="row"><span class="h2">' + Sn + ' · ' + title + '</span><span class="red">' + range + '</span></div>' +
          '<p class="p" style="margin:4px 0 0">' + U.esc(M.LAB.WHERE[e](s)) + '</p></div></main>' + U.foot(app().main('Continue', next));
      },
      act: { shape: function (el) { shapeSel[e] = el.getAttribute('data-v'); rr(); } }
    };
  }
  lgl('2.2-04', 'lines', 'Explore · 3 of 5', 'Lines', '3 basic Line Shapes', '0°', '2.2-05');
  lgl('2.2-05', 'graduation', 'Explore · 4 of 5', 'Graduation', '3 basic Graduation Shapes', 'Less than 90°', '2.2-06');
  lgl('2.2-06', 'layers', 'Explore · 5 of 5', 'Layers', '3 basic Layering Shapes', '90° or greater', '2.2-07');

  S['2.2-07'] = {
    render: function () {
      return U.top('2.2-07') + '<main class="body">' + U.eyebrow('Understand · 1 of 2') +
        '<img class="mimg grid9" src="assets/img/grid-3x3-ASSEMBLED-from-9-book-diagrams.png" alt="The 9 core silhouettes: rows Lines, Graduation, Layers; columns Square, Round, Triangle" decoding="async">' +
        '<div class="h2" style="text-align:center;font-size:22px;margin-top:16px">3 shapes × 3 elevations</div>' +
        '<div class="h2 red" style="text-align:center;font-size:26px">= 9 core silhouettes</div>' +
        '<div class="panel"><u>Not</u> nine haircuts. Nine design techniques you adapt to every individual client.</div></main>' +
        U.foot(app().main('Continue', '2.2-08'));
    }
  };

  var tab08 = 'lines';
  S['2.2-08'] = {
    render: function () {
      var t = M.TECH[tab08], dirs = tab08 === 'layers' ? [['■ Square', 'For a square, direct the hair up and out.'], ['● Round', 'For round, direct the hair straight out.'], ['▲ Triangle', 'For a triangle, direct the hair straight out to a diagonal line.']] : [];
      return U.top('2.2-08') + '<main class="body">' + U.eyebrow('Understand · 2 of 2') + U.title('Where each technique lives') +
        U.toggles([['lines', 'Lines'], ['graduation', 'Graduation'], ['layers', 'Layers']], tab08, 'tab', 'grid3') +
        A.svg({ lit: tab08 }) +
        '<div class="card"><div class="row"><span class="h2">' + t.name + '</span><span class="red">' + t.range + '</span></div><p class="p" style="margin:4px 0 0">' + U.esc(t.where) + '</p>' +
        dirs.map(function (d) { return '<p class="p" style="margin:8px 0 0"><b>' + d[0] + '</b> — ' + U.esc(d[1]) + '</p>'; }).join('') + '</div>' +
        '<div class="callout"><b class="mk">!</b><p class="p" style="margin:0">' + U.esc(M.TILT) + '</p></div></main>' +
        U.foot(app().main('Continue', '2.2-09'));
    },
    act: { tab: function (el) { tab08 = el.getAttribute('data-v'); rr(); } }
  };

  /* 2.2·09 Knowledge Check, 7 questions + results view */
  S['2.2-09'] = {
    render: function () {
      var kc = St.kc('2.2'), N = M.Q22.length, h = U.top('2.2-09') + '<main class="body">' + U.eyebrow('Review · 1 of 2') + U.title('Knowledge Check');
      var bars = '<div class="qbar" aria-hidden="true">' + M.Q22.map(function (x, k) { return '<i class="' + (kc.results || k < kc.idx ? 'done' : (k === kc.idx ? 'cur' : '')) + '"></i>'; }).join('') + '</div>';
      if (kc.results) {
        var sc = Q.score('2.2', N), areas = {};
        M.Q22.forEach(function (q, i) { if (kc.first[i] === false) areas[q.back] = q.backLabel; });
        h += bars + '<div class="big23" style="color:var(--charcoal)">' + sc + '/' + N + '</div>' + U.ph('[ INSTRUCTOR: results labels around the score (not in the wireframe) ]') +
          '<p class="p">' + U.esc(sc === N ? M.R22.all : M.R22.some) + '</p>' +
          Object.keys(areas).map(function (k) { return '<div class="res"><button class="link" data-go="' + k + '" data-ret="BACK TO RESULTS">' + U.esc(areas[k]) + '</button></div>'; }).join('') +
          // m2-b (Proof #7): the "retake the check" promise is real — same Retake control and rule as 2.3 (Streak s5: new attempt at Q1)
          (sc < N ? '<button class="cta ghost" style="margin-top:16px" data-act="retake">Retake ›</button>' : '') + '</main>' +
          U.foot(app().main('Continue', '2.2-10'));
        return h;
      }
      var q = M.Q22[kc.idx];
      return h + bars + Q.body('2.2', M.Q22, kc.idx, { counter: 'Question ' + (kc.idx + 1) + ' of ' + N + ' · ' + q.tag }) + '</main>' +
        U.foot(app().ret && app().ret.from !== '2.2-09' ? app().main('', '') : Q.button('2.2', kc.idx, 'data-act="qnext"'));
    },
    after: function (root) { Q.scrollFb(root); },
    act: {
      qpick: function (el) { Q.pick('2.2', St.kc('2.2').idx, +el.getAttribute('data-k')); rr(); },
      qcheck: function () { Q.check('2.2', M.Q22, St.kc('2.2').idx); rr(); },
      qretry: function () { Q.retry('2.2'); rr(); },
      qnext: function () { var kc = St.kc('2.2'); Q.reset('2.2'); if (kc.idx < M.Q22.length - 1) kc.idx++; else { kc.results = true; St.attemptDone('2.2', M.Q22.length); } St.save(); var b = document.querySelector('.body'); rr(); if (b) document.querySelector('.body').scrollTop = 0; },
      retake: function () { St.retake('2.2'); Q.reset('2.2'); rr(); var b = document.querySelector('.body'); if (b) b.scrollTop = 0; }
    }
  };

  /* 2.2·10 Recap: six ticks + check passed (A9, instant) */
  function ticks() { var t = St.state.ticks['2.2']; if (!t) t = St.state.ticks['2.2'] = [false, false, false, false, false, false]; return t; }
  S['2.2-10'] = {
    render: function () {
      var t = ticks(), all = t.every(Boolean), passed = !!St.kc('2.2').results;
      return U.top('2.2-10') + '<main class="body">' + U.eyebrow('Review · 2 of 2') + U.title('Tick what you can explain without looking.') +
        M.RECAP22.map(function (line, k) { return '<button class="tick' + (t[k] ? ' on' : '') + '" role="checkbox" aria-checked="' + t[k] + '" data-act="tick" data-k="' + k + '"><span class="bx">' + (t[k] ? '✓' : '') + '</span><span>' + U.esc(line) + '</span></button>'; }).join('') +
        '<p class="cap" style="text-align:center">' + (all && passed ? 'Ready.' : 'Tick all six — and pass the knowledge check — to complete.') + '</p></main>' +
        U.foot(U.cta('Mark lesson complete', all && passed ? 'data-act="complete"' : '', { disabled: !(all && passed) }));
    },
    act: {
      tick: function (el) { var t = ticks(), k = +el.getAttribute('data-k'); t[k] = !t[k]; St.save(); rr(); },
      complete: function () { St.complete('2.2', 7); app().go('2.2-11'); }
    }
  };

  window.M2Complete({ id: '2.2-11', lesson: '2.2', of: 7, eyebrow: 'Lesson 2.2 complete', head: 'You can read all nine silhouettes.', line: 'Every silhouette is one shape and one elevation.', nextLabel: 'Next', next: '2.3 · Introduction to Layers' });
})();
