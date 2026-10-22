/* Lesson 2.3 · Introduction to Layers (2.3·00 – 2.3·08). Words: canvas-text/2.3-wireframe.md. 3D and clips are Glass placeholders. */
(function () {
  var S = window.M2S, M = window.M2, U = window.M2UI, St = window.M2Store, Q = window.M2Quiz;
  function app() { return window.M2App; }
  function rr() { app().rerender(); }
  function reached(id) { var L = M.LESSONS['2.3'].screens; return St.state.done['2.3'] || (St.state.reach23 >= L.indexOf(id)); }

  S['2.3-00'] = {
    render: function () {
      var steps = [['01', 'Observe', 'Michael’s lesson video', '2.3-01'], ['02', 'Explore', 'Plane → silhouette animations', '2.3-02'], ['03', 'Understand', 'Round, Square, Triangle', '2.3-03'], ['04', 'Review', 'Knowledge check and recap', '2.3-06']];
      return U.top('2.3-00', true) + '<main class="body">' + U.eyebrow('Module 2 · 9 Core Silhouettes') + U.title('Introduction to Layers') + '<div class="big23">2.3</div>' +
        '<div class="card"><p class="p">In this lesson we will start to break down 3 primary layering techniques.</p>' +
        '<div class="tiles" style="margin:8px 0"><span class="tile">Round Layers</span><span class="tile">Square Layers</span><span class="tile">Triangle Layers</span></div>' +
        '<p class="p" style="margin:0">Once you understand how each technique works you will be able to combine techniques to create designer hair for your customers.</p></div>' +
        '<div class="lbl">In this lesson</div><div class="steps">' + steps.map(function (s) {
          var inner = '<span class="red" style="font-weight:700">' + s[0] + '</span><b style="min-width:96px">' + s[1] + '</b><span class="muted">' + s[2] + '</span>';
          return reached(s[3]) ? '<button data-go="' + s[3] + '">' + inner + '</button>' : '<div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid var(--g20);min-height:44px;align-items:center">' + inner + '</div>';
        }).join('') + '</div></main>' + U.foot(U.cta('Start lesson', 'data-go="2.3-01"'));
    }
  };

  function obs() { return St.state.obs23 || (St.state.obs23 = { ch: 0, playing: false, seen: { 0: true } }); }
  S['2.3-01'] = {
    render: function () {
      var o = obs(), C = M.CHAPTERS, cur = C[o.ch], n = Object.keys(o.seen).length;
      return U.top('2.3-01') + '<main class="body">' + U.eyebrow('Observe · 2.3') + U.title('Introduction to Layers') +
        '<div class="mediahead"><span class="cap">2.3 – Intro to Layers v2</span></div>' +
        U.ph('[ GLASS: lesson video "2.3-Intro to Layers v2" (167 MB, Kajabi / Wistia 7gf3ikIno7) ]', 'media video') +
        '<p class="cap">' + (o.playing ? 'Playing · ' : 'Paused · ') + cur.time + ' · ' + U.esc(cur.title) + '</p>' +
        '<div class="lbl">Chapters</div>' + C.map(function (c, i) {
          return '<button class="chap' + (i === o.ch ? ' on' : '') + '" data-act="chap" data-k="' + i + '"><span class="t">' + c.time + '</span><span>' + U.esc(c.title) + '</span><span class="ck">' + (o.seen[i] ? '✓' : '') + '</span></button>';
        }).join('') + U.ph('[ GLASS: chapter start times (0:__) ]') +
        '<div class="card"><div class="eyebrow">Lesson notes · ' + U.esc(cur.title) + '</div>' + cur.lines.map(function (l) { return '<p class="p" style="margin:0 0 8px">' + U.esc(l) + '</p>'; }).join('') + '</div></main>' +
        U.foot(app().main(n === C.length ? 'Continue' : 'Continue · ' + n + ' of ' + C.length + ' watched', '2.3-02'));
    },
    act: { chap: function (el) { var o = obs(), k = +el.getAttribute('data-k'); o.ch = k; o.playing = true; o.seen[k] = true; St.save(); rr(); } }
  };

  /* 2.3·02 Explore: one main button walks Reveal → Next … → Continue (Compass OQ 11) */
  function ex() { return St.state.exp23 || (St.state.exp23 = { tab: 'round', sub: { round: 0, square: 0, triangle: 0 }, lens: 0, seen: {} }); }
  var ORDER = ['round', 'square', 'triangle'];
  function seen(e, t, i) { return !!e.seen[t + ':' + i]; }
  function tabDone(e, t) { return [0, 1, 2].every(function (i) { return seen(e, t, i); }); }
  S['2.3-02'] = {
    render: function () {
      var e = ex(), D = M.EXPLORE23, cur = D[e.tab], si = e.sub[e.tab], L = cur.lenses(si), lens = L[e.lens], shown = seen(e, e.tab, e.lens);
      var allDone = ORDER.every(function (t) { return tabDone(e, t); }), main;
      if (!shown) main = U.cta('Reveal', 'data-act="reveal"');
      else if (allDone) main = app().main('Continue', '2.3-03');
      else {
        var nu = [0, 1, 2].filter(function (i) { return i !== e.lens && !seen(e, e.tab, i); })[0];
        var nt = ORDER.filter(function (t) { return t !== e.tab && !tabDone(e, t); })[0];
        main = nu !== undefined ? U.cta('Next: ' + L[nu].label + ' ›', 'data-act="adv" data-v="lens:' + nu + '"') : U.cta('Next technique: ' + D[nt].label + ' ›', 'data-act="adv" data-v="tab:' + nt + '"');
      }
      var nDone = ORDER.filter(function (t) { return tabDone(e, t); }).length;  // m2-b (Proof #9): finished techniques, top corner
      return U.top('2.3-02') + '<main class="body"><div class="eyerow">' + U.eyebrow('Explore · 2.3') + '<span class="ctr' + (nDone === 3 ? ' full' : '') + '" id="ctr23" role="status">' + nDone + '/3</span></div>' + U.title('Plane in. Silhouette out.') +
        U.toggles(ORDER.map(function (t) { return [t, D[t].label + (tabDone(e, t) ? ' ✓' : '')]; }), e.tab, 'tab', 'grid3') +
        '<div class="mediahead"><span class="cap">' + U.esc(cur.subs[si][1]) + '</span>' + (cur.subs.length > 1 ? U.seg(cur.subs.map(function (s, i) { return [String(i), s[0]]; }), String(si), 'sub') : '') + '</div>' +
        window.M2Media.clip(window.M2Media.EXP23[e.tab][si], cur.subs[si][1]) +
        '<div class="lens" role="tablist">' + L.map(function (l, i) { return '<button class="' + (i === e.lens ? 'on' : '') + '" role="tab" aria-selected="' + (i === e.lens) + '" data-act="lens" data-k="' + i + '">' + l.label + (seen(e, e.tab, i) ? ' ✓' : '') + '</button>'; }).join('') + '</div>' +
        '<div class="card"><div class="eyebrow">' + U.esc(cur.label + ' · ' + lens.label + ' · ' + (e.lens + 1) + ' of 3') + '</div><div class="h2">' + U.esc(lens.q) + '</div>' +
        '<p class="p muted">Watch the animation. Answer it in your head first.</p>' +
        '<div class="ans" style="min-height:76px;' + (shown ? '' : 'visibility:hidden') + '">' + U.esc(lens.a) + '</div></div></main>' + U.foot(main);
    },
    act: {
      tab: function (el) { var e = ex(); e.tab = el.getAttribute('data-v'); e.lens = 0; St.save(); rr(); },
      sub: function (el) { var e = ex(); e.sub[e.tab] = +el.getAttribute('data-v'); St.save(); rr(); },
      lens: function (el) { var e = ex(); e.lens = +el.getAttribute('data-k'); St.save(); rr(); },
      reveal: function () { var e = ex(); e.seen[e.tab + ':' + e.lens] = true; St.save(); rr(); },
      adv: function (el) { var e = ex(), v = el.getAttribute('data-v').split(':'); if (v[0] === 'lens') e.lens = +v[1]; else { e.tab = v[1]; e.lens = 0; } St.save(); rr(); }
    }
  };

  /* 2.3·03 – 2.3·05 Understand (R4 question-then-reveal on Round and Square; Triangle unchanged) */
  var und = {};
  function U3(id) { return und[id] || (und[id] = { mode: '3d', view: 0, rev: 0, open: false, pt: 'none' }); }
  function mediaBlock(u, views3d, viewsAn, cap3d, capAn) {
    var views = u.mode === '3d' ? views3d : viewsAn, caps = u.mode === '3d' ? cap3d : capAn, vi = Math.min(u.view, views.length - 1);
    // m2-d (Proof S1): 3D model and Animation keep the same footprint, so switching never moves the page: the clip sits in the same
    // 1:1 box, and a view switch / the drag hint that only one mode has keeps its space (hidden, not removed). No new words.
    var other = u.mode === '3d' ? viewsAn : views3d, segOf = function (vs) { return U.seg(vs.map(function (v, i) { return [String(i), v]; }), String(vi), 'view'); };
    return U.toggles([['3d', '3D model'], ['an', 'Animation']], u.mode, 'mode', 'grid2') +
      '<div class="mediahead"><span class="cap capstack">' + cap3d.concat(capAn).map(function (c, i) { var on = i === (u.mode === '3d' ? vi : cap3d.length + vi); return '<span' + (on ? ' class="on"' : ' aria-hidden="true"') + '>' + U.esc(c) + '</span>'; }).join('') + '</span>' + (views.length > 1 ? segOf(views) : (other.length > 1 ? '<div class="keep" aria-hidden="true">' + segOf(other) + '</div>' : '')) + '</div>' +
      (function () { var md = window.M2Media.U23[app().cur()] || { m: [], a: [] };
        return u.mode === '3d' ? window.M2Media.glb(md.m[vi], caps[vi], '[ MICHAEL: Chapter 1 a/b/c model · ' + caps[vi] + ' (squareModels = ch1, not copied in) ]')
          : (md.a[vi] ? window.M2Media.clip(md.a[vi], caps[vi], 'tall sq') : U.ph('[ GLASS: animation · ' + caps[vi] + ' ]', 'media tall')); })() +
      '<p class="cap"' + (u.mode === '3d' ? '' : ' aria-hidden="true" style="visibility:hidden"') + '>Drag to rotate · pinch to zoom</p>';
  }
  function revealRows(id, list) {
    var u = U3(id);
    return list.map(function (r, i) {
      return '<div class="card white"><div class="eyebrow">' + (i + 1) + ' of ' + list.length + '</div>' + U.ph(r.q) +
        '<div class="ans" style="min-height:52px;' + (u.rev > i ? '' : 'visibility:hidden') + '">' + U.esc(r.a) + '</div></div>';
    }).join('');
  }
  function revealBtn(id, n, nextLabel, next) { var u = U3(id); return u.rev < n ? U.cta('Reveal ' + (u.rev + 1) + ' of ' + n, 'data-act="rev"') : app().main(nextLabel, next); }
  var commonAct = {
    mode: function (el) { var u = U3(app().cur()); u.mode = el.getAttribute('data-v'); u.view = 0; rr(); },
    view: function (el) { U3(app().cur()).view = +el.getAttribute('data-v'); rr(); },
    rev: function () { U3(app().cur()).rev++; rr(); },   // m2-b (Proof #3): no auto-scroll; the answer's space is already reserved below
    toggle: function () { var u = U3(app().cur()); u.open = !u.open; rr(); },
    pt: function (el) { U3(app().cur()).pt = el.getAttribute('data-v'); rr(); }
  };
  S['2.3-03'] = {
    render: function () {
      var u = U3('2.3-03');
      return U.top('2.3-03') + '<main class="body">' + U.eyebrow('Understand · 1 of 3') + U.title('Round Layers') +
        mediaBlock(u, ['Direction', 'Silhouette'], ['Side', 'Back'], ['Out From The Head · 3.1', 'Round silhouette · 3.3'], ['Round Layers 2D · side', 'Round Layers 2D · back']) +
        '<p class="h2" style="font-size:18px">The hair is held out from where it lives 90° or greater.</p><div class="lbl">What it does</div>' + revealRows('2.3-03', M.REVEAL23.round) + '</main>' +
        U.foot(revealBtn('2.3-03', 2, 'Next: Square Layers', '2.3-04'));
    }, act: commonAct
  };
  S['2.3-04'] = {
    render: function () {
      var u = U3('2.3-04');
      return U.top('2.3-04') + '<main class="body">' + U.eyebrow('Understand · 2 of 3') + U.title('Square Layers') + '<p class="p">Square Layers are made up of Vertical Layers and Horizontal Layers.</p>' +
        mediaBlock(u, ['Vertical', 'Horizontal'], ['Vertical', 'Horizontal'], ['3D · Vertical Layers', '3D · Horizontal Layers'], ['Animation · Vertical Layers', 'Animation · Horizontal Layers']) +
        '<p class="h2" style="font-size:18px">The hair is directed out 90° from the Invisible Vertical Plane and the Invisible Horizontal Plane.</p><div class="lbl">When performed properly</div>' + revealRows('2.3-04', M.REVEAL23.square) +
        '<button class="reveal' + (u.open ? ' on' : '') + '" data-act="toggle" aria-expanded="' + u.open + '"><span>About corners</span><b>' + (u.open ? '−' : '+') + '</b></button>' +
        (u.open ? '<p class="p">' + U.esc(M.CORNERS) + '</p>' : '') + '</main>' +
        U.foot(revealBtn('2.3-04', 2, 'Next: Triangle Layers', '2.3-05'));
    }, act: commonAct
  };
  S['2.3-05'] = {
    render: function () {
      var u = U3('2.3-05'), P = M.TRI_PTS[u.pt];
      return U.top('2.3-05') + '<main class="body">' + U.eyebrow('Understand · 3 of 3') + U.title('Triangle Layers') +
        '<p class="p">Triangle are made up of Diagonal Shapes around the head. There are many angles you can use for a design, this is one example.</p>' +
        mediaBlock(u, ['Diagonal', 'Silhouette'], ['Side'], ['3D · Diagonal', '3D · Silhouette'], ['Prism Layers 2D · side']) +
        U.toggles([['interior', '1 · Interior'], ['exterior', '2 · Exterior']], u.pt, 'pt', 'grid2') +
        '<div class="card"><div class="h2">' + U.esc(P[0]) + '</div><p class="p" style="margin:0">' + U.esc(P[1]) + '</p></div>' +
        '<button class="reveal' + (u.open ? ' on' : '') + '" data-act="toggle" aria-expanded="' + u.open + '"><span>Designing triangles</span><b>' + (u.open ? '−' : '+') + '</b></button>' +
        (u.open ? '<p class="p">' + U.esc(M.TRI_NOTE) + '</p>' : '') + '</main>' +
        U.foot(app().main('Check your understanding', '2.3-06'));
    }, act: commonAct
  };

  /* 2.3·06 Knowledge check, 4 questions, watch again, results + retake */
  function retake() { St.retake('2.3'); Q.reset('2.3'); }
  S['2.3-06'] = {
    render: function () {
      var kc = St.kc('2.3'), N = M.Q23.length, h = U.top('2.3-06') + '<main class="body">' + U.eyebrow('Review · 1 of 2') + U.title('Knowledge check');
      if (kc.results) {
        var sc = Q.score('2.3', N);
        h += '<div class="big23" style="color:var(--charcoal)">' + sc + '/' + N + '</div>' + U.ph('[ INSTRUCTOR: results labels around the score (not in the wireframe) ]') +
          M.Q23.map(function (q, i) { var ok = kc.first[i] === true; return '<div class="res"><span>' + (i + 1) + ' · ' + q.topic + '</span><span class="' + (ok ? '' : 'red') + '" style="font-weight:700">' + (ok ? 'FIRST TRY' : 'NEEDED A RETRY') + '</span></div>' + (ok ? '' : '<button class="link" data-go="' + q.back + '" data-ret="BACK TO RESULTS">' + U.esc(q.backLabel) + '</button>'); }).join('') +
          (sc < N ? '<button class="cta ghost" style="margin-top:16px" data-act="retake">Retake ›</button>' : '') + '</main>' + U.foot(app().main('Continue', '2.3-07'));
        return h;
      }
      var q = M.Q23[kc.idx];
      return h + Q.body('2.3', M.Q23, kc.idx, { counter: 'Question ' + (kc.idx + 1) + ' of ' + N + ' · ' + q.tag, media: window.M2Media.KC23[kc.idx] ? window.M2Media.clip(window.M2Media.KC23[kc.idx], q.clip) : U.ph('[ GLASS: ' + q.clip + ' for this question ]', 'media video'),
        wrongExtra: '<button class="ph" style="width:100%;min-height:44px" data-go="2.3-01" data-ret="BACK TO QUESTION">[ INSTRUCTOR: watch-again button label ]</button>' }) + '</main>' +
        U.foot(app().ret && app().ret.from !== '2.3-06' ? app().main('', '') : Q.button('2.3', kc.idx, 'data-act="qnext"'));
    },
    after: function (root) { Q.scrollFb(root); },
    act: {
      qpick: function (el) { Q.pick('2.3', St.kc('2.3').idx, +el.getAttribute('data-k')); rr(); },
      qcheck: function () { Q.check('2.3', M.Q23, St.kc('2.3').idx); rr(); },
      qretry: function () { Q.retry('2.3'); rr(); },
      qnext: function () { var kc = St.kc('2.3'); Q.reset('2.3'); if (kc.idx < M.Q23.length - 1) kc.idx++; else { kc.results = true; St.attemptDone('2.3', M.Q23.length); } St.save(); rr(); var b = document.querySelector('.body'); if (b) b.scrollTop = 0; },
      retake: function () { retake(); rr(); }
    }
  };

  var sel07 = null;
  S['2.3-07'] = {
    render: function () {
      var kc = St.kc('2.3'), passed = !!kc.results, cur = sel07 === null ? null : M.RECALL23[sel07];
      return U.top('2.3-07') + '<main class="body">' + U.eyebrow('Review · 2 of 2') + U.title('Introduction to Layers') +
        '<div class="tiles">' + M.RECALL23.map(function (t, i) { return '<button class="tile' + (sel07 === i ? ' on' : '') + '" aria-pressed="' + (sel07 === i) + '" data-act="tech" data-k="' + i + '"><span>' + t.glyph + '</span><span>' + t.label + '</span></button>'; }).join('') + '</div>' +
        '<div class="card topline" style="border-top-color:var(--scarlet)"><div class="eyebrow dark">' + (cur ? U.esc(cur.title) : '3 primary layering techniques') + '</div><p class="p" style="margin:0">' +
        U.esc(cur ? cur.text : 'Tap a technique to recall it. Once you understand how each technique works you will be able to combine techniques to create designer hair for your customers.') + '</p>' +
        (cur ? '<button class="link" data-go="' + cur.to + '" data-ret="BACK TO RECAP">See ' + U.esc(cur.title) + ' again ›</button>' : '') + '</div>' +
        '<div class="panel">This is a Technique, NOT A HAIRCUT.</div>' +
        '<div class="kcrow"><span>Knowledge check' + (passed ? ' · ' + Q.score('2.3', 4) + '/4' : '') + '</span><button class="link" data-act="retake">Retake ›</button></div></main>' +
        U.foot(U.cta('Mark lesson complete', passed ? 'data-act="complete"' : '', { disabled: !passed }));
    },
    act: {
      tech: function (el) { var k = +el.getAttribute('data-k'); sel07 = sel07 === k ? null : k; rr(); },
      retake: function () { retake(); app().go('2.3-06'); },
      complete: function () { St.complete('2.3', 4); sel07 = null; app().go('2.3-08'); }
    }
  };

  window.M2Complete({ id: '2.3-08', lesson: '2.3', of: 4, eyebrow: 'Lesson 2.3 complete', head: '3 primary layering techniques.', line: 'Once you understand how each technique works you will be able to combine techniques to create designer hair for your customers.', nextLabel: 'Up next · Module 3 · Layers 101', next: '3.1 · Layering Techniques' });
})();
