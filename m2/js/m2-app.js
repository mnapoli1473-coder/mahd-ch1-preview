/* Router, screen changes (300 ms out, then 300 ms in; Reduce Motion 150/150), × exit, return labels, places. */
(function () {
  var C = window.M2_CONFIG, MO = window.M2_MOTION, S = window.M2Store, M = window.M2, U = window.M2UI;
  var SCREENS = window.M2S = window.M2S || {};
  var root = document.getElementById('app');
  document.documentElement.setAttribute('data-build', C.build);   // m2-c: build stamp lives here (and in M2_CONFIG), not on screen
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cur = null, busy = false;
  var app = window.M2App = {
    reduce: reduce, ret: null, cur: function () { return cur; },
    lessonOf: function (id) { return id === 'M2-00' ? null : id.slice(0, 3); },
    nextOf: function (id) { var L = M.LESSONS[this.lessonOf(id)].screens; return L[L.indexOf(id) + 1]; },
    isOpen: function (lesson) {
      if (C.locks === 'open') return true;
      var order = ['2.1', '2.2', '2.3'], i = order.indexOf(lesson);
      return i === 0 || !!S.state.done[order[i - 1]];
    },
    // main forward button; honours a return trip (BACK TO RESULTS / RECAP / QUESTION)
    main: function (label, target, opt) {
      opt = opt || {};
      if (app.ret && app.ret.from !== cur && !opt.noReturn) return U.cta(app.ret.label, 'data-act="return"');
      return U.cta(label, (opt.disabled ? '' : 'data-go="' + target + '"') + (opt.attrs || ''), opt);
    },
    startLesson: function (lesson) {
      var place = S.place(lesson);
      if (place && place.screen) return app.go(place.screen);
      S.newRun(lesson);
      app.go(M.LESSONS[lesson].screens[0]);
    },
    go: function (id, opts) {
      opts = opts || {};
      if (!SCREENS[id]) { console.warn('no screen', id); id = 'M2-00'; }
      if (opts.ret) app.ret = opts.ret;
      var out = reduce ? MO.reducedScreen : MO.screenOut, inn = reduce ? MO.reducedScreen : MO.screenIn;
      if (opts.instant) out = inn = 0;
      var stage = root.firstElementChild;
      function swap() {
        if (cur && SCREENS[cur] && SCREENS[cur].leave) SCREENS[cur].leave();
        cur = id;
        if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
        var lesson = app.lessonOf(id), sc = SCREENS[id];
        if (lesson && !sc.complete) {
          S.setPlace(lesson, id);
          var rk = 'reach' + lesson.replace('.', ''), ix = M.LESSONS[lesson].screens.indexOf(id);
          if (!(S.state[rk] >= ix)) { S.state[rk] = ix; S.save(); }
        }
        app.render();
        var st = root.firstElementChild;
        if (inn) { st.style.opacity = '0'; st.offsetWidth; st.style.transition = 'opacity ' + inn + 'ms ease'; st.style.opacity = '1'; }
        setTimeout(function () { busy = false; if (sc.entered) sc.entered(st); }, inn);
      }
      busy = true;
      if (stage && out) { stage.style.transition = 'opacity ' + out + 'ms ease'; stage.style.opacity = '0'; setTimeout(swap, out); }
      else swap();
    },
    render: function () {
      var sc = SCREENS[cur];
      var keep = root.querySelector('.body'), top = keep ? keep.scrollTop : 0, same = root.getAttribute('data-id') === cur;
      // m2-b (Proof #3): on a re-render of the same screen, live 3D viewers (canvas + camera) are carried over, not rebuilt
      if (window.M2Media) window.M2Media.screen(cur);   // m2-d: a new screen clears the viewer stash
      var keep3d = same && window.M2Media ? window.M2Media.collect(root) : null;
      root.setAttribute('data-id', cur);
      root.innerHTML = '<div class="stage" data-screen="' + cur + '" style="display:flex;flex-direction:column;height:100%">' + sc.render() + '</div>';
      if (keep3d) window.M2Media.reuse(root, keep3d);
      if (same) { var b = root.querySelector('.body'); if (b) b.scrollTop = top; }
      if (sc.after) sc.after(root.firstElementChild);
      if (window.M2Media) window.M2Media.mountAll(root.firstElementChild);
      if (window.M2Arc) window.M2Arc.fitAll(root);   // m2-c: arc labels / tap boxes in rendered px
    },
    rerender: function () { app.render(); },
    exit: function () { var l = app.lessonOf(cur); if (l) S.save(); app.ret = null; app.go('M2-00'); }
  };
  root.addEventListener('click', function (e) {
    var el = e.target.closest('[data-go],[data-act]');
    if (!el || busy) return;
    if (el.getAttribute('aria-disabled') === 'true') return;
    var go = el.getAttribute('data-go'), act = el.getAttribute('data-act');
    if (go) {
      var r = el.getAttribute('data-ret');
      app.go(go, r ? { ret: { label: r, from: cur, to: cur } } : {});
      return;
    }
    if (act === 'exit') return app.exit();
    if (act === 'return') { var to = app.ret.to; app.ret = null; return app.go(to); }
    var sc = SCREENS[cur];
    if (sc.act && sc.act[act]) sc.act[act](el, e);
  });
  window.addEventListener('resize', function () { if (window.M2Arc) window.M2Arc.fitAll(root); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cur !== 'M2-00') app.exit(); });
  window.addEventListener('hashchange', function () { var id = location.hash.slice(1); if (id && id !== cur && SCREENS[id]) app.go(id, { instant: true }); });
  window.addEventListener('DOMContentLoaded', function () {});
  var first = location.hash.slice(1);
  app.go(SCREENS[first] ? first : 'M2-00', { instant: true });
})();
