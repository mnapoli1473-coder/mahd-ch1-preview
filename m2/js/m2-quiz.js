/* Shared quiz (Streak s6 retry rules, Compass R2 look, Glide A8 press-in, no shake).
   Select -> CHECK -> right: CONTINUE / 1st wrong: hint + TRY AGAIN / 2nd wrong: right answer shown + CONTINUE (Compass A04). Struck answers stay struck. First-try marks are kept for the score. */
(function () {
  var U = window.M2UI, S = window.M2Store, C = window.M2_CONFIG;
  var ui = {}; // transient: selected option and open panel, per lesson
  function T(lesson) { return ui[lesson] || (ui[lesson] = { sel: null, panel: null }); }
  var Q = window.M2Quiz = {
    reset: function (lesson) { ui[lesson] = { sel: null, panel: null }; },
    state: function (lesson, qi) {
      var kc = S.kc(lesson), struck = kc.struck[qi] || [], t = T(lesson);
      return { kc: kc, struck: struck, right: !!kc.right[qi], shown: !!(kc.shown && kc.shown[qi]), t: t };
    },
    // Compass A04 (default, pending Michael): 1st miss = struck + hint only, never the right answer; 2nd miss = right answer shown, CONTINUE; no 3rd try.
    done: function (lesson, qi) { var st = Q.state(lesson, qi); return st.right || st.shown; },
    body: function (lesson, qs, qi, opts) {
      opts = opts || {};
      var q = qs[qi], st = Q.state(lesson, qi), t = st.t, fin = st.right || st.shown;
      var h = '<div class="qframe">' + U.ph({ text: '[ INSTRUCTOR: draft quiz copy from the wireframe, not final. Michael approves it. ]' });
      if (opts.counter) h += '<div class="lbl">' + U.esc(opts.counter) + '</div>';
      h += '<h2 class="h2 qprompt">' + U.esc(q.prompt) + '</h2>';
      if (opts.media) h += opts.media;
      h += '<div class="opts' + (q.row ? ' row2' : '') + '" role="radiogroup">';
      q.opts.forEach(function (o, k) {
        var cls = 'opt', tag = '', dis = false;
        if (fin && k === q.a) { cls += ' right'; tag = '✓ CORRECT'; dis = true; }
        else if (st.struck.indexOf(k) >= 0) { cls += ' wrong'; tag = '✕ NOT THIS'; dis = true; }
        else if (fin) { cls += ' off'; dis = true; }
        else if (t.sel === k) cls += ' sel';
        h += '<button class="' + cls + '" role="radio" aria-checked="' + (t.sel === k || (fin && k === q.a)) + '"' + (dis ? ' aria-disabled="true"' : '') +
          ' data-act="qpick" data-k="' + k + '"><span class="mkr" aria-hidden="true"></span><span class="olab">' + U.esc(o) + '</span>' + (tag ? '<span class="tag">' + tag + '</span>' : '') + '</button>';
      });
      h += '</div></div>';
      if (st.right) {
        h += '<div class="fb yes" id="fb" role="status"><div class="h2">✓ ' + U.esc(q.right) + '</div>' + (q.rightWhy ? '<p class="p">' + U.esc(q.rightWhy) + '</p>' : '') + (opts.rightExtra || '') + '</div>';
      } else if (st.shown) {
        // 2nd miss: say which answer is right and why (existing right-answer copy, or a placeholder)
        h += '<div class="fb no" id="fb" role="status" data-miss="2"><div class="h2">✕ ' + U.esc(C.wrongHint) + '</div>' +
          '<p class="p"><b>✓ ' + U.esc(q.opts[q.a]) + '</b></p>' +
          (q.rightWhy ? '<p class="p">' + U.esc(q.rightWhy) + '</p>' : U.ph('[ INSTRUCTOR: why “' + q.opts[q.a] + '” is right ]')) + (opts.rightExtra || '') +
          (q.back ? '<button class="link" data-go="' + q.back + '" data-ret="BACK TO QUESTION">' + U.esc(q.backLabel) + '</button>' : '') + '</div>';
      } else if (t.panel !== null) {
        // 1st miss: hint line + dashed INSTRUCTOR hint. Never names or ticks the right option.
        // m2-d (Proof N2): no heading line unless the canvas has one (C.firstMissLine; '' = none, the struck option already says ✕ NOT THIS)
        h += '<div class="fb no" id="fb" role="status" data-miss="1">' + (C.firstMissLine ? '<div class="h2">✕ ' + U.esc(C.firstMissLine) + '</div>' : '') +
          U.ph('[ INSTRUCTOR: hint for this question (must not name the answer) ]') + (opts.wrongExtra || '') +
          (q.back ? '<button class="link" data-go="' + q.back + '" data-ret="BACK TO QUESTION">' + U.esc(q.backLabel) + '</button>' : '') + '</div>';
      }
      return h;
    },
    // main button for the question: CHECK (locked until a pick) / TRY AGAIN / CONTINUE
    button: function (lesson, qi, contAttrs) {
      var st = Q.state(lesson, qi);
      if (st.right || st.shown) return U.cta('Continue', contAttrs);
      if (st.t.panel !== null) return U.cta('Try again', 'data-act="qretry"');
      return U.cta('Check', st.t.sel === null ? '' : 'data-act="qcheck"', { disabled: st.t.sel === null });
    },
    pick: function (lesson, qi, k) {
      var st = Q.state(lesson, qi); if (st.right || st.shown || st.struck.indexOf(k) >= 0) return;
      st.t.sel = k; st.t.panel = null;
    },
    check: function (lesson, qs, qi) {
      var st = Q.state(lesson, qi), q = qs[qi], k = st.t.sel; if (k === null) return;
      var kc = st.kc;
      if (kc.first[qi] === undefined) kc.first[qi] = (k === q.a);   // score = first-try right only (Streak s5)
      if (k === q.a) { kc.right[qi] = true; st.t.panel = null; }
      else {
        (kc.struck[qi] = kc.struck[qi] || []).push(k); st.t.panel = k;
        if (kc.struck[qi].length >= C.missesBeforeAnswer || !C.allowRetry) { kc.shown = kc.shown || {}; kc.shown[qi] = true; }
      }
      st.t.sel = null;
      S.save();
    },
    retry: function (lesson) { var t = T(lesson); t.panel = null; t.sel = null; },
    score: function (lesson, n) { var kc = S.kc(lesson), x = 0; for (var i = 0; i < n; i++) if (kc.first[i] === true) x++; return x; },
    scrollFb: function (root) { var fb = root.querySelector('#fb'); if (fb && fb.scrollIntoView) fb.scrollIntoView({ block: 'nearest' }); }
  };
})();
