/* MAhD learning app: Haircut by Design Fundamentals, Chapter 1. Build ch1-i.
 * Screens, lesson steps, Chapter 1 test (100% to pass, retry only the missed ones), saved progress.
 * No game parts (no streaks, points, rewards), no sounds, no confetti.
 */
/* MAhD Book port: same code as ch1-k (build 21-b), started by the Ch1Head artboard on its own root.
 * Changes for the Book only: elements are found inside ROOT, room sizes are read in layout px (canvas zoom safe),
 * no global keydown handler, and Lesson 2.1 opens the Book's "Mapping the Head" lesson (opts.open21). */
/* Book restyle (book-1, Dec 2026, Michael): same lessons, words and 3D; the book's look and rewards:
 * stars (+5 right warm-up tap or test question on the first try, +1 per zone and per finished lesson), a tada with
 * confetti and sound on every right answer, mint/red answer tiles, a reward card after the test, progress in the wallet.
 * Lesson 2.1 is no longer part of this chapter. */
window.MahdCh1Boot = function (ROOT, opts) {
  'use strict';
  opts = opts || {};
  var BUILD = 'book-40';
  document.documentElement.setAttribute('data-build', BUILD);
  console.info('[mahd] build ' + BUILD);

  var C = window.MAHD_CONTENT, S = window.MahdStage, U = C.ui;
  var STORE = 'mahd.ch1.v1';
  var ORDER = ['1.1', '1.2', '1.3', 'test'];
  var PROFILE = { yaw: -Math.PI / 2, pitch: 0 };            // +X side to camera: face left, occipital right (as 1.3y)
  // (ch1-e: the 1.2 side-slide framing is replaced by one fitted frame for every 1.2 3D step, see frame12)
  // 1.3 (ch1-d): back view turned a little so the blue plane is close to edge-on and the line runs out across
  // the green plane (as in Michael's Lesson 1 video, 04:19-04:30).
  var VIEW_13 = { yaw: -Math.PI + 0.22, pitch: 0.12 };
  var FRONT_3Q = { yaw: 0.45, pitch: 0.1 };
  // 1.1 warm-up (ch1-d): one fixed straight-back view, a little closer, for every warm-up tap, so Crown, Occipital and
  // Nape are all in sight at their largest and the view gives no hint about which zone is asked.
  var WARM_VIEW = { yaw: Math.PI, pitch: -0.06 }, WARM_PUSH = 0.9;
  var MIN_STAGE_PX = 120;   // below this the 3D is hidden for that question (short screens only)
  // ch1-e (Michael round 1): 1.2 vertical-line screens and last screen turn by themselves and answer touch like the
  // 1.1 head. ch1-f (Glass): same behaviour and code path as the 1.1 head (spinUntilTouch): a gentle auto-spin, and
  // the first touch or drag stops it for good on that screen. Framing covers every yaw the head can reach (spin and
  // drag, pitch +-0.7), so the pole, the head and the yellow dotted line never leave the frame.
  // 1.1 and 1.2: the head turns slowly by itself; the first touch stops the spin for good and gives control
  // Dec 2026 (Michael): every Chapter 1 head turns at a medium speed and stays interactive: a drag turns it by hand,
  // and the turning picks up again 2 s after the finger lifts (no longer stops for good at the first touch)
  function spinOn() { S.setSpin(true, { resumeMs: 2000, ramp: true, speed: 0.9 }); }
  function spinUntilTouch() {
    S.setInteraction({ mode: 'yawpitch' });
    spinOn();
  }
  // every yaw the head can turn to (spin), with the drag's pitch range, so the framing holds at any angle
  function spinYaws(pitches, poses) {
    var v = [];
    for (var k = 0; k < 12; k++) pitches.forEach(function (pt) { var o = { yaw: -Math.PI + k * Math.PI / 6, pitch: pt }; if (poses) o.poses = poses; v.push(o); });
    return v;
  }

  /* Dec 2026 (Michael): 1.1 intro card: the head turns at a medium speed with a name tag on each zone,
   * and the caption reads black on white (the blue edge stays). Tags follow the zones and hide on the far side. */
  var tagLayer = null, tagEls = {}, tagModel = null, tagRaf = 0;
  // both sides of the head carry a Parietal Ridge tag (Dec 2026)
  function TAG_ZONES() { var p = L11.zones.filter(function (z) { return z.zone === 'parietal'; })[0]; return L11.zones.concat(p ? [{ zone: 'parietal-other', name: p.name }] : []); }
  function zoneTagsOn(m) {
    zoneTagsOff();
    if (!m || !m.screenPos) return;
    if (!tagLayer) {
      tagLayer = document.createElement('div');
      tagLayer.className = 'zone-tags';
      tagLayer.setAttribute('aria-hidden', 'true');
      stageEl.appendChild(tagLayer);
    }
    tagLayer.innerHTML = ''; tagEls = {};
    TAG_ZONES().forEach(function (z) {
      var el = document.createElement('span');
      el.className = 'zone-tag';
      el.textContent = z.name;
      tagLayer.appendChild(el); tagEls[z.zone] = el;
    });
    tagModel = m;
    tagLayer.classList.add('on');
    var loop = function () {
      if (!tagModel) return;
      tagRaf = requestAnimationFrame(loop);
      var r = tagLayer.getBoundingClientRect(), k = r.width ? tagLayer.offsetWidth / r.width : 1;
      TAG_ZONES().forEach(function (z) {
        var el = tagEls[z.zone], p = tagModel.screenPos(z.zone);
        if (!el) return;
        if (!p) { el.style.opacity = 0; return; }
        var f = Math.max(0, Math.min(1, (p.facing - 0.12) / 0.25));
        el.style.opacity = f.toFixed(2);
        el.style.transform = 'translate(' + ((p.x - r.left) * k).toFixed(1) + 'px,' + ((p.y - r.top) * k).toFixed(1) + 'px) translate(-50%,-50%)';
      });
    };
    tagRaf = requestAnimationFrame(loop);
  }
  function zoneTagsOff() {
    tagModel = null;
    if (tagRaf) cancelAnimationFrame(tagRaf); tagRaf = 0;
    if (tagLayer) tagLayer.classList.remove('on');
  }

  /* Dec 2026 (Michael): a cartoon finger slides side to side over the head and the head follows it
   * (flex screens: Down / Up, turn screens: left / right), so students see they can move it. It plays
   * on every Chapter 1 card the student can drag, repeats now and then, and stops for good on that card
   * at the first touch. Not on tap questions, spinning heads or cards with no touch. */
  if (!S.__hintWrap) {
    var origSetInteraction = S.setInteraction;
    S.setInteraction = function (o) { S.__lastInter = o || null; if (S.__hintStop) S.__hintStop(); return origSetInteraction.apply(S, arguments); };
    S.__hintWrap = true;
  }
  var hint = { tok: 0, raf: 0, el: null, t: 0, touched: -1 };
  var HINT_PX = 60, HINT_T = 1400, HINT_CYCLES = 2, HINT_REST = 3500, HINT_DELAY = 700;
  var FINGER_SVG = '<svg viewBox="0 0 56 72" width="56" height="72" aria-hidden="true"><path d="M22 6c0-3.3 2.7-6 6-6s6 2.7 6 6v24l3.1-1.1c3-1.1 6.3.6 7.2 3.7l.3 1 2.3-.6c3.2-.8 6.4 1.2 7 4.4l1.8 9.6c.9 5 .1 10.1-2.3 14.5L49 68c-1.6 2.5-4.4 4-7.4 4H24.6c-3.3 0-6.3-1.8-7.8-4.7L6.2 48.4c-1.6-3-.5-6.7 2.5-8.3 2.6-1.4 5.9-.8 7.8 1.5L22 48V6z" fill="#FFFFFF" stroke="#14162A" stroke-width="3" stroke-linejoin="round"/><path d="M34 30v14M44.6 34.6v10M53 38v8" stroke="#14162A" stroke-width="2.6" stroke-linecap="round" fill="none"/><ellipse cx="28" cy="6.5" rx="3.2" ry="2.2" fill="#DDE3F0"/></svg>';
  function hintStop() {
    hint.tok++;
    if (hint.raf) cancelAnimationFrame(hint.raf); hint.raf = 0;
    if (hint.el) hint.el.classList.remove('on');
  }
  S.__hintStop = hintStop;
  function hintStart(x, stepTok) {
    hintStop();
    if (current.kind !== 'lesson' || !S.ok() || !x.m) return;
    var o = S.__lastInter;
    if (!o || o.onTap || (o.mode !== 'flex' && o.mode !== 'yawpitch')) return;
    if (S.isSpinning && S.isSpinning()) return;
    if (hint.touched === stepTok) return;
    var mode = o.mode, m = x.m, my = ++hint.tok;
    if (mode === 'flex' && !(m.flexSet && m.flexValue)) return;
    if (!hint.el) {
      hint.el = document.createElement('div');
      hint.el.className = 'hint-finger';
      hint.el.setAttribute('aria-hidden', 'true');
      hint.el.innerHTML = FINGER_SVG;
      stageEl.appendChild(hint.el);
      stageEl.addEventListener('pointerdown', function () { hint.touched = hint.cur; hintStop(); }, true);
    }
    hint.cur = stepTok;
    var base = mode === 'flex' ? m.flexValue() : (S.getView() || { yaw: 0, pitch: 0 });
    var t0 = performance.now() + HINT_DELAY, play = HINT_T * HINT_CYCLES, period = play + HINT_REST;
    function place(d, show) {
      hint.el.style.transform = 'translate(' + d.toFixed(1) + 'px,0)';
      hint.el.classList.toggle('on', !!show);
    }
    function apply(d) {
      if (mode === 'flex') m.flexSet(base - d / FLEX_PX);
      else S.setView({ yaw: base.yaw + d * 0.008, pitch: base.pitch }, 0);
    }
    function loop(now) {
      if (my !== hint.tok || !x.alive()) return;
      hint.raf = requestAnimationFrame(loop);
      var t = now - t0;
      if (t < 0) return;
      var k = t % period;
      if (k < play) { var d = HINT_PX * Math.sin(2 * Math.PI * k / HINT_T); place(d, true); apply(d); }
      else { place(0, false); apply(0); }
    }
    hint.raf = requestAnimationFrame(loop);
  }

  /* back button: one card back inside a lesson (hidden on the first card and in the test) */
  var backTo = null, backBtn = $('back-btn');
  function setBack(fn) { backTo = fn || null; if (backBtn) backBtn.hidden = !backTo; }
  if (backBtn) backBtn.addEventListener('click', function (e) { e.stopPropagation(); if (backTo) { hintStop(); backTo(); } });
  var trioLayer = null;
  // Dec 2026 (Michael): the three names are buttons: tap one and that head fills the whole 3D area (still fully in frame);
  // tap it again to go back to all three. The chosen name turns red.
  function trioLabelsOn(names, panels) {
    if (!trioLayer) { trioLayer = document.createElement('div'); trioLayer.className = 'trio-labels'; stageEl.appendChild(trioLayer); }
    trioLayer.innerHTML = '';
    var active = -1, btns = [];
    names.forEach(function (n, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'zone-tag trio-btn'; b.textContent = n;
      b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Show ' + n + ' large');
      b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        active = active === i ? -1 : i;
        if (S.ok() && S.setTrio) S.setTrio(active < 0 ? panels : [panels[i]]);
        btns.forEach(function (bb, k) { bb.classList.toggle('on', k === active); bb.setAttribute('aria-pressed', k === active ? 'true' : 'false'); });
      });
      trioLayer.appendChild(b); btns.push(b);
    });
    trioLayer.classList.add('on');
  }
  function trioOff() { if (S.ok() && S.setTrio) S.setTrio(null); if (trioLayer) trioLayer.classList.remove('on'); }
  // Dec 2026 (Michael, look E): every Chapter 1 card: blue behind the 3D, the words underneath on charcoal (no faded 1)
  function lessonCard(on) { var a = $('app'); if (a) a.classList.toggle('lcard', !!on); }
  function coverCard(on) { var a = $('app'); if (a) a.classList.toggle('cover', !!on); }
  function captionLight(on) { var a = $('app'); if (a) a.classList.toggle('cap-light', !!on); }
  var LAYOUT_11_PROXY = "Knowing the bones of the head gives you a starting point. Later we'll work in specific zones, so learn where each one is.";
  var FLEX_POSES = ['neutral', 'chinDown', 'chinUp'];
  var FLEX_PX = 150;   // ch1-g: a swipe this long (left or right) is the whole Down (or Up) range
  var FIT_12 = { what: { skin: true, skinMinY: -0.35, pole: true, yline: true, ylineReach: 1.0 }, lim: { x: 0.74, top: 0.74, bottom: -0.66 } };
  var reduced = S.reducedMotion;

  /* ---------------- saved progress ---------------- */
  // at = place in the first run of a lesson; replay = place while re-opening a Done lesson (Done never goes back).
  function defaults() { return { v: 1, welcomed: false, done: {}, at: null, replay: null, at21: null, replay21: null, test: null, warm: {}, l12n: 6, l13n: 10, got: {} }; }
  function loadState() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return defaults();
      var s = JSON.parse(raw);
      if (!s || s.v !== 1) return defaults();
      var d = defaults();
      // ch1-f: the 1.2 step-count marker must be read BEFORE the missing keys are filled in, or every old save looks new
      var oldL12 = s.l12n !== 6, oldL13 = s.l13n !== 10;
      Object.keys(d).forEach(function (k) { if (s[k] === undefined) s[k] = d[k]; });
      // 21-b: Lesson 2.1 has its own saved place (at21 / replay21), so it can never overwrite a Chapter 1 place. 21-a saves kept it in at / replay.
      if (s.at && s.at.id === '2.1') { if (!s.at21) s.at21 = s.at; s.at = null; }
      if (s.replay && s.replay.id === '2.1') { if (!s.replay21) s.replay21 = s.replay; s.replay = null; }
      if (s.at && s.done[s.at.id]) { s.replay = s.at; s.at = null; } // older saves (ch1-c) kept a replay in "at"
      // ch1-e: 1.2 went from 7 steps to 6 (Floor vs Head removed, it was step 5). Older saves past it move back one.
      if (oldL12) {
        [s.at, s.replay].forEach(function (pl) { if (pl && pl.id === '1.2' && pl.step >= 5) pl.step -= 1; });
        s.l12n = 6;
      }
      // ch1-i: 1.3 went from 7 steps to 10 (first screen removed, four new screens after the planes screen).
      // Old step 0 (removed intro) and 1 (planes) -> 0, then the old steps 2..6 -> 5..9.
      if (oldL13) {
        var map13 = [0, 0, 5, 6, 7, 8, 9];
        [s.at, s.replay].forEach(function (pl) { if (pl && pl.id === '1.3') pl.step = map13[Math.max(0, Math.min(6, pl.step | 0))]; });
        s.l13n = 10;
      }
      return s;
    } catch (e) { return defaults(); }
  }
  // ch1-f dev reset (local test plumbing, no UI): opening the page with ?reset=1 clears every app key and starts
  // fresh, then drops the parameter from the address so a later reload keeps the new progress.
  if (/[?&]reset=1(&|$)/.test(location.search)) {
    try {
      [localStorage, sessionStorage].forEach(function (st) {
        for (var i = st.length - 1; i >= 0; i--) { var k = st.key(i); if (k && k.indexOf('mahd.') === 0) st.removeItem(k); }
      });
    } catch (e) {}
    try {
      var q = location.search.replace(/([?&])reset=1(&|$)/, function (m, a, b) { return b ? a : ''; }).replace(/[?&]$/, '');
      history.replaceState(null, '', location.pathname + q + location.hash);
    } catch (e) {}
  }
  var state = loadState();
  if (opts.done21) state.done['2.1'] = true;
  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }
  function placeOf(id) {
    var A = id === '2.1' ? state.at21 : state.at, R = id === '2.1' ? state.replay21 : state.replay;   // 21-b: 2.1 has its own slots
    if (state.done[id]) return R && R.id === id ? R : null;
    return A && A.id === id ? A : null;
  }
  function setPlace(id, step) {
    var k = id === '2.1' ? '21' : '';
    if (state.done[id]) state['replay' + k] = { id: id, step: step }; else state['at' + k] = { id: id, step: step };
    save();
  }
  function clearPlace(id) {
    if (state.at && state.at.id === id) state.at = null;
    if (state.replay && state.replay.id === id) state.replay = null;
    if (state.at21 && state.at21.id === id) state.at21 = null;
    if (state.replay21 && state.replay21.id === id) state.replay21 = null;
  }
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });

  /* ---------------- dom helpers ---------------- */
  function $(id) { return ROOT.id === id ? ROOT : ROOT.querySelector('#' + id); }
  var stageEl = $('stage');
  var screens = { welcome: $('scr-welcome'), path: $('scr-path'), lesson: $('scr-lesson'), error: $('scr-error'), reward: $('scr-reward'), take: $('scr-take') };
  var current = { screen: null, id: null, step: 0 };
  var runTok = 0;
  function alive(tok) { return tok === runTok; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, reduced ? Math.min(ms, 60) : ms); }); }

  var screenTok = 0;
  function showScreen(name) {
    var prev = current.screen;
    current.screen = name; if (name !== "lesson") { slidersOff(); setTimeout(function () { if (current.screen !== "lesson" && S.ok() && S.setBackground) S.setBackground(null); }, 800); }
    var my = ++screenTok;
    function apply() {
      Object.keys(screens).forEach(function (k) { screens[k].classList.toggle('on', k === name); });
      stageEl.classList.toggle('on', name === 'lesson');
    }
    if (!prev || prev === name || reduced) { apply(); return; }
    var out = screens[prev];
    Object.keys(screens).forEach(function (k) { screens[k].classList.remove('on'); });
    stageEl.classList.remove('on');
    // ch1-f: bring the next screen in only once the old one has really faded out (a busy phone can start the CSS
    // fade late), never sooner than 0.32 s and never later than 0.8 s
    var t0 = performance.now();
    (function poll() {
      if (my !== screenTok) return;
      var dt = performance.now() - t0;
      var gone = (!out || +getComputedStyle(out).opacity < 0.04) && +getComputedStyle(stageEl).opacity < 0.04;
      if ((dt >= 320 && gone) || dt > 800) { apply(); return; }
      setTimeout(poll, 16);
    })();
  }
  // Soft 0.4 s dip (0.2 out, 0.2 in) in place of a hard cut inside the 3D between two steps.
  function stageDip() {
    if (reduced || !stageEl.classList.contains('on') || stageEl.classList.contains('dim')) return Promise.resolve(false);
    stageEl.classList.add('quick', 'dim');
    // wait until the stage has really faded out (slow phones can lag the CSS transition), at most 0.8 s (ch1-f; was 0.5 s)
    return new Promise(function (resolve) {
      var t0 = performance.now();
      (function poll() {
        if (+getComputedStyle(stageEl).opacity < 0.04 || performance.now() - t0 > 800) { resolve(true); return; }
        requestAnimationFrame(poll);
      })();
    });
  }
  function stageUndip() {
    requestAnimationFrame(function () {
      stageEl.classList.remove('dim');
      setTimeout(function () { stageEl.classList.remove('quick'); }, 260);
    });
  }
  // Hide the 3D and the text before the room changes size (so nothing jumps while visible).
  function hideStageFirst() {
    var visible = current.screen === 'lesson' && stageEl.classList.contains('on') && !stageEl.classList.contains('dim');
    if (!visible) return Promise.resolve();
    stageEl.classList.add('dim'); lineWrap.classList.add('out');
    return wait(420);
  }

  // UI taps never reach the 3D head.
  Array.prototype.forEach.call(ROOT.querySelectorAll('[data-ui]'), function (el) {
    ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'wheel'].forEach(function (ev) {
      el.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
    });
  });

  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function withAccent(text, word) {
    var i = text.lastIndexOf(word);
    if (i < 0) return escapeHtml(text);
    return escapeHtml(text.slice(0, i)) + '<span class="acc">' + escapeHtml(word) + '</span>' + escapeHtml(text.slice(i + word.length));
  }

  /* ---------------- book rewards (book-1) ---------------- */
  var QN = C.test.questions.length;
  var MAX = C.l11.warmup.length * 5 + C.l11.zones.length + 3 + QN * 5;
  function starTotal(pre) { var n = 0; Object.keys(state.got || {}).forEach(function (k) { if (!pre || pre.some(function (p) { return k.indexOf(p) === 0; })) n += state.got[k] || 0; }); return n; }
  function firstTry() { var n = 0; C.test.questions.forEach(function (q) { if (state.got['q-' + q.id] === 5) n++; }); return n; }
  function paintStars() {
    var n = starTotal();
    Array.prototype.forEach.call(ROOT.querySelectorAll('.bk-stars'), function (el) { el.textContent = '★ ' + n + (el.getAttribute('data-max') ? ' / ' + MAX : ''); });
  }
  function syncProgress() {
    try {
      var p = JSON.parse(localStorage.getItem('mahd.progress') || '{}') || {}; p.lessons = p.lessons || {};
      var o = p.lessons['1'] || {};
      p.lessons['1'] = { best: Math.max(o.best || 0, starTotal()), max: MAX, first: Math.max(o.first || 0, firstTry()), qs: QN, complete: !!(o.complete || state.done.test) };
      if (p.last && p.last.id === '1') delete p.last;
      var d = function (x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); };
      var t = d(new Date()), y = d(new Date(Date.now() - 864e5)), st = p.streak || {};
      if (st.last !== t) { st.n = st.last === y ? (st.n || 0) + 1 : 1; st.last = t; p.streak = st; }
      localStorage.setItem('mahd.progress', JSON.stringify(p));
    } catch (e) {}
  }
  function award(key, pts) { state.got = state.got || {}; if (state.got[key] != null) return 0; state.got[key] = pts; save(); paintStars(); syncProgress(); return pts; }
  function missKey(key) { state.got = state.got || {}; if (state.got[key] == null) { state.got[key] = 0; save(); } }
  var actx = null;
  function sfx(kind) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      var ac = actx || (actx = new AC()); if (ac.state === 'suspended') ac.resume();
      var t0 = ac.currentTime + 0.02, out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
      if (kind === 'buzz') {
        [0, 0.42].forEach(function (dl) {
          var o1 = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
          o1.type = 'square'; o2.type = 'sawtooth'; o1.frequency.value = 146; o2.frequency.value = 151; lp.type = 'lowpass'; lp.frequency.value = 1400;
          g.gain.setValueAtTime(0.0001, t0 + dl); g.gain.exponentialRampToValueAtTime(0.32, t0 + dl + 0.02); g.gain.setValueAtTime(0.32, t0 + dl + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dl + 0.36);
          o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out); o1.start(t0 + dl); o2.start(t0 + dl); o1.stop(t0 + dl + 0.4); o2.stop(t0 + dl + 0.4);
        });
        return;
      }
      out.gain.value = 1.0;
      var comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(out);
      var brass = function (freqs, at, len, vol) {
        freqs.forEach(function (f) {
          [0, 4].forEach(function (det) {
            var o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(), vib = ac.createOscillator(), vd = ac.createGain();
            o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det ? 7 : -7; lp.type = 'lowpass';
            lp.frequency.setValueAtTime(900, at); lp.frequency.linearRampToValueAtTime(4200, at + 0.06); lp.frequency.exponentialRampToValueAtTime(1800, at + len);
            vib.frequency.value = 5.5; vd.gain.value = len > 0.5 ? 6 : 0; vib.connect(vd); vd.connect(o.detune);
            g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.03); g.gain.setValueAtTime(vol, at + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
            o.connect(lp); lp.connect(g); g.connect(comp); o.start(at); vib.start(at); o.stop(at + len + 0.05); vib.stop(at + len + 0.05);
          });
        });
      };
      brass([392, 493.9, 587.3], t0, 0.16, 0.09);
      brass([523.3, 659.3, 784, 1046.5], t0 + 0.2, 1.15, 0.1);
      [1568, 2093, 2637, 3136, 4186].forEach(function (f, k) {
        var o = ac.createOscillator(), g = ac.createGain(), at = t0 + 0.24 + k * 0.06;
        o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.08, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
        o.connect(g); g.connect(comp); o.start(at); o.stop(at + 0.4);
      });
      var sr = ac.sampleRate, pb = ac.createBuffer(1, Math.floor(sr * 0.25), sr), pd = pb.getChannelData(0);
      for (var i = 0; i < pd.length; i++) pd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / pd.length, 3);
      var pop = ac.createBufferSource(), pf = ac.createBiquadFilter(), pg = ac.createGain(); pop.buffer = pb; pf.type = 'highpass'; pf.frequency.value = 1200; pg.gain.value = 0.35;
      pop.connect(pf); pf.connect(pg); pg.connect(comp); pop.start(t0 + 0.2);
    } catch (x) {}
  }
  /* ---------------- book-2: the voice reads each screen, as in Chapters 2-5 (English only for now) ---------------- */
  var sayRun = 0, sayT = 0, sayDog = 0, sayUtts = [], cancelAt = 0, lastSay = '', unlocked = false;
  function isIOS() { try { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); } catch (x) { return false; } }
  function hush() { sayRun++; cancelAt = Date.now(); clearTimeout(sayT); clearTimeout(sayDog); try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (x) {} }
  function speak(text) {
    try {
      var syn = window.speechSynthesis; if (!syn || !text) return;
      lastSay = text;
      if (mahdMuted()) return;   // Dec 2026: muted with the voice button (one setting for every chapter)
      var run = ++sayRun;
      clearTimeout(sayT); clearTimeout(sayDog);
      var score = function (v) {
        var n = v.name, sc = 0;
        if (/Premium|Enhanced|Natural|Neural|Online/i.test(n)) sc += 50;
        ['Ava', 'Samantha', 'Allison', 'Susan', 'Serena', 'Zoe', 'Evan', 'Victoria', 'Karen', 'Moira', 'Tessa', 'Fiona', 'Aria', 'Jenny', 'Sonia', 'Libby', 'Zira', 'Google UK English Female', 'Google US English', 'Female'].some(function (f, i) { if (n.indexOf(f) >= 0) { sc += 40 - i; return true; } return false; });
        if (/en-US|en-GB|en-AU/i.test(v.lang)) sc += 3;
        if (/Male|Daniel|Fred|Alex|Tom|Guy|David|Mark|Ryan/i.test(n)) sc -= 60;
        return sc;
      };
      var pickVoice = function () { return syn.getVoices().filter(function (v) { return String(v.lang || '').toLowerCase().indexOf('en') === 0; }).sort(function (a, b) { return score(b) - score(a); })[0] || null; };
      var parts = (text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*/g) || [text]).map(function (t) { return t.trim(); }).filter(Boolean);
      var i = 0; sayUtts = [];
      var next = function () {
        clearTimeout(sayDog);
        if (sayRun !== run || i >= parts.length) return;
        var t = parts[i++], u = new SpeechSynthesisUtterance(t), voice = pickVoice();
        if (voice) u.voice = voice;
        u.lang = voice ? voice.lang : 'en-US'; u.rate = 0.88; u.pitch = 1.0; u.volume = 1;
        var done = false, go = function () { if (done) return; done = true; sayT = setTimeout(next, 240); };
        u.onend = go; u.onerror = go;
        sayUtts.push(u);
        sayDog = setTimeout(go, 1500 + t.length * 110);
        try { syn.resume(); } catch (x) {}
        syn.speak(u);
      };
      var recent = Date.now() - cancelAt < 200;
      if (isIOS()) { syn.cancel(); next(); }
      else if (syn.speaking || syn.pending || recent) { syn.cancel(); cancelAt = Date.now(); sayT = setTimeout(next, 180); }
      else next();
    } catch (x) {}
  }
  // first tap anywhere wakes speech and sound on iPhone, so later automatic reading is allowed
  ROOT.addEventListener('pointerdown', function () {
    if (unlocked) return; unlocked = true;
    try { var syn = window.speechSynthesis; if (syn) { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; syn.speak(u); } } catch (x) {}
    try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) { actx = actx || new AC(); if (actx.resume) actx.resume(); } } catch (x) {}
  }, true);
  /* Dec 2026 (Michael): voice button = mute; tap again = voice back on, this screen read from the start */
  function mahdMuted() { try { return localStorage.getItem('mahd.mute') === '1'; } catch (e) { return false; } }
  function mahdSetMuted(on) { try { localStorage.setItem('mahd.mute', on ? '1' : '0'); } catch (e) {} }
  var SAY_ON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#FFFFFF"></path><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"></path></svg>';
  var SAY_OFF = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#FFFFFF"></path><path d="M16 9l5 6M21 9l-5 6"></path></svg>';
  function paintSay() {
    var m = mahdMuted();
    Array.prototype.forEach.call(ROOT.querySelectorAll('.bk-say'), function (b) { b.innerHTML = m ? SAY_OFF : SAY_ON; b.setAttribute('aria-label', m ? 'Voice off. Tap to turn the voice on' : 'Voice on. Tap to mute'); b.setAttribute('aria-pressed', m ? 'true' : 'false'); });
  }
  Array.prototype.forEach.call(ROOT.querySelectorAll('.bk-say'), function (b) {
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (mahdMuted()) { mahdSetMuted(false); paintSay(); if (lastSay) speak(lastSay); }
      else { mahdSetMuted(true); hush(); paintSay(); }
    });
  });
  paintSay();

  // the tada: a big party popper, three confetti bursts, "+5 ★" when stars were earned, and the ta-da sound
  function tada(pts) {
    sfx('tada');
    var app = $('app'), el = document.createElement('div');
    el.className = 'bk-party'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="bk-tada">🎉</div>' + (pts ? '<div class="bk-plus">+' + pts + ' ★</div>' : '') +
      '<span class="bk-pty" style="left:20%;--dx:-40px">🎉</span><span class="bk-pty" style="left:50%;--dx:20px;animation-delay:.08s">✨</span><span class="bk-pty" style="left:75%;--dx:40px;animation-delay:.16s">🎊</span>';
    app.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1900);
  }

  /* ---------------- big line (soft opacity crossfade) ---------------- */
  var lineWrap = $('line-wrap'), lineLabel = $('line-label'), lineBig = $('line-big'), lineSmall = $('line-small');
  var lineKey = null;
  function sizeClass(text, kind) {
    if (kind === 'zone') return 'big zone';
    if (kind === 'title') return 'big xl';
    var n = (text || '').length;
    return n > 100 ? 'big s' : (n > 58 ? 'big m' : 'big');
  }
  // ch1-e: a text-only step (1.2 first screen) hides the 3D and gives the text the whole room above the button.
  // Both switch while the text is faded out, so nothing jumps and the long text never sits over the head.
  var lessonScreen = $('scr-lesson');
  function applyTextOnly(on) {
    var was = stageEl.classList.contains('textonly');
    lessonScreen.classList.toggle('text-only', !!on);
    if (was && !on && current.screen === 'lesson') {
      // leaving the text-only screen: keep the 3D at 0 until a frame of the new step is drawn, then a 0.4 s fade in
      stageEl.classList.add('dim');
      stageEl.classList.remove('textonly');
      requestAnimationFrame(function () { requestAnimationFrame(function () { stageEl.classList.remove('dim'); }); });
      return;
    }
    stageEl.classList.toggle('textonly', !!on);
  }
  function setLine(label, big, small, kind, textOnly) {
    var key = [label, big, small, kind, textOnly ? 't' : ''].join('|');
    if (key === lineKey) return Promise.resolve();
    lineKey = key;
    var first = !lineBig.textContent && !lineLabel.textContent;
    function apply() {
      lineLabel.textContent = label || '';
      lineBig.textContent = big || '';
      lineBig.className = sizeClass(big, kind);
      lineSmall.textContent = small || '';
      applyTextOnly(textOnly);
      if (current.screen === 'lesson') speak([big, small].filter(Boolean).join(' '));
    }
    if (reduced || first) { apply(); lineWrap.classList.remove('out'); return Promise.resolve(); }
    lineWrap.classList.add('out');
    return wait(350).then(function () {
      if (lineKey !== key) return;
      apply();
      void lineWrap.offsetWidth;
      lineWrap.classList.remove('out');
      return wait(800);
    });
  }
  function clearLine() { lineKey = null; lineLabel.textContent = ''; lineBig.textContent = ''; lineSmall.textContent = ''; applyTextOnly(false); }

  /* ---------------- buttons ---------------- */
  var primary = $('lesson-primary'), answersEl = $('answers'), yesnoEl = $('yesno');
  var primaryAction = null;
  /* Dec 16 2026 (Michael): no white buttons in Chapter 1; the next card peeks up from the bottom, like Chapters 3-5.
     Tap it, or swipe it up. While the card's animation plays the arrow waits; on a tap-the-head card it is locked. */
  var PK_UP = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.6" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"></path></svg>';
  var PK_LOCK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.4" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V8a4 4 0 0 1 8 0v3"></path></svg>';
  function pkEsc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function paintPeek(btn, p) {
    p = p || {};
    btn.classList.add('peek');
    btn.classList.toggle('locked', !!p.locked);
    btn.innerHTML = '<span class="pk-handle" aria-hidden="true"></span><span class="pk-txt"><span class="pk-k">' + pkEsc(p.k || 'Up next') + '</span><span class="pk-t">' + pkEsc(p.t || '') + '</span>' +
      (p.s ? '<span class="pk-s">' + pkEsc(p.s) + '</span>' : '') + '</span><span class="pk-go" aria-hidden="true">' + (p.locked ? PK_LOCK : PK_UP) + '</span>';
    btn.setAttribute('aria-label', (p.locked ? 'Locked. ' : 'Next: ') + (p.t || ''));
  }
  function swipeUp(btn) {
    var y0 = null;
    btn.style.touchAction = 'none';
    btn.addEventListener('pointerdown', function (e) { y0 = e.clientY; });
    btn.addEventListener('pointerup', function (e) { if (y0 != null && y0 - e.clientY > 30 && !btn.disabled) { btn.click(); } y0 = null; });
  }
  ROOT.__paintPeek = paintPeek;
  function setPrimary(label, action, enabled, peek) {
    primaryAction = action || null;
    if (!label) { primary.hidden = true; return; }
    primary.hidden = false;
    paintPeek(primary, peek || { k: 'Up next', t: label });
    primary.disabled = !enabled || !!(peek && peek.locked);
    primary.classList.toggle('wait', !enabled);
  }
  swipeUp(primary);
  ['path-primary', 'tk-next', 'rw-next'].forEach(function (k) { var b = $(k); if (b) swipeUp(b); });
  function enablePrimary() { primary.disabled = false; primary.classList.remove('wait'); }
  primary.addEventListener('click', function (e) {
    e.stopPropagation();
    if (primary.disabled || !primaryAction) return;
    primary.disabled = true; // no double taps
    var a = primaryAction; primaryAction = null;
    a();
  });
  function setProgress(frac, show) {
    screens.lesson.classList.toggle('no-progress', !show);
    $('progress-fill').style.transform = 'scaleX(' + Math.max(0, Math.min(1, frac)) + ')';
    drawSegs();
  }
  /* Dec 16 2026 (Michael): the top bar is a row of mini bars, one per card of the whole chapter (like Chapters 2-4).
     Tap any bar to jump straight to that card, forward or back. Lessons are split by a wider gap. */
  var segList = null, segBox = null;
  function chapterSegs() {
    if (segList) return segList;
    segList = [];
    ORDER.forEach(function (id) {
      var n = id === 'test' ? QS.length : lessonSteps(id).length;
      for (var k = 0; k < n; k++) segList.push({ id: id, k: k });
    });
    return segList;
  }
  function segNow() {
    if (current.id === 'test') {
      var t = state.test; if (!t) return { id: 'test', k: 0 };
      var qid = t.queue[Math.min(t.idx, t.queue.length - 1)], k = 0;
      QS.forEach(function (q, i) { if (q.id === qid) k = i; });
      return { id: 'test', k: k };
    }
    return { id: current.id, k: current.step | 0 };
  }
  function jumpTo(sg) {
    try { hush(); } catch (e) {}
    if (sg.id === 'test') {
      if (!state.test || state.test.passed || state.test.results) state.test = freshTest();
      var at = state.test.queue.indexOf(QS[sg.k].id);
      if (at < 0) { state.test = freshTest(); at = sg.k; }
      state.test.idx = at; state.test.results = false; save();
      startTest();
    } else startLesson(sg.id, sg.k);
  }
  function drawSegs() {
    var bar = screens.lesson.querySelector('.topbar'); if (!bar) return;
    if (!segBox) {
      segBox = document.createElement('div'); segBox.className = 'bk-segs'; segBox.setAttribute('data-ui', '');
      bar.appendChild(segBox);
      chapterSegs().forEach(function (sg, i) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'bk-seg';
        if (i > 0 && chapterSegs()[i - 1].id !== sg.id) b.classList.add('first');
        var lname = sg.id === 'test' ? 'Chapter 1 Test, question ' + (sg.k + 1) : 'Lesson ' + sg.id + ', card ' + (sg.k + 1);
        b.setAttribute('aria-label', 'Go to ' + lname);
        b.innerHTML = '<i></i>';
        b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        b.addEventListener('click', function (e) { e.stopPropagation(); jumpTo(sg); });
        segBox.appendChild(b);
      });
    }
    var now = segNow(), list = chapterSegs(), cur = -1;
    list.forEach(function (sg, i) { if (sg.id === now.id && sg.k === now.k) cur = i; });
    Array.prototype.forEach.call(segBox.children, function (b, i) {
      b.classList.toggle('done', i < cur); b.classList.toggle('now', i === cur);
      b.setAttribute('aria-current', i === cur ? 'step' : 'false');
    });
  }
  function hideAnswers() {
    answersEl.className = 'answers'; answersEl.innerHTML = '';
    yesnoEl.className = 'yesno'; yesnoEl.innerHTML = '';
  }

  /* ---------------- 3D readiness ---------------- */
  var stageNote = $('stage-note');
  function stageError() { goError(); }
  function ensureStage() {
    if (S.ok()) return true;
    return S.init(stageEl, stageError);
  }
  function fontsReady() {
    try { return document.fonts.load('700 52px Inter').then(function () { return document.fonts.ready; }); }
    catch (e) { return Promise.resolve(); }
  }
  function loadModel(key) {
    if (!ensureStage()) return Promise.reject(new Error('no-webgl'));
    return fontsReady().then(function () { return S.load(key); });
  }
  /* ---------------- room layout (ch1-d) ----------------
   * The text block gets exactly the height its words need (measured in a hidden copy), the 3D starts a clear gap
   * below it and ends a clear gap above the buttons. Text never sits over the 3D. */
  var measureBox = null, ansMeasure = null, sbProbe = null, lastLayout = null, layoutInfo = null;
  function ensureMeasure() {
    if (measureBox) return;
    measureBox = document.createElement('div'); measureBox.className = 'line-measure'; measureBox.setAttribute('aria-hidden', 'true');
    measureBox.innerHTML = '<div class="fade-wrap"><p class="label"></p><h2 class="big"></h2><p class="small"></p></div>';
    ansMeasure = document.createElement('div'); ansMeasure.className = 'line-measure ans-measure'; ansMeasure.setAttribute('aria-hidden', 'true');
    ansMeasure.innerHTML = '<div class="answers"></div>';
    sbProbe = document.createElement('div'); sbProbe.setAttribute('aria-hidden', 'true');
    sbProbe.style.cssText = 'position:absolute;left:0;width:1px;height:0;bottom:var(--sb);visibility:hidden;pointer-events:none';
    var app = $('app'); app.appendChild(measureBox); app.appendChild(ansMeasure); app.appendChild(sbProbe);
  }
  function measureLine(l) {
    var w = measureBox.firstChild;
    w.children[0].textContent = l[0] || ''; w.children[1].textContent = l[1] || '';
    w.children[1].className = sizeClass(l[1], l[3]); w.children[2].textContent = l[2] || '';
    return w.offsetHeight;
  }
  function measureAnswers(texts) {
    var a = ansMeasure.firstChild; a.innerHTML = '';
    texts.forEach(function (t) { var b = document.createElement('div'); b.className = 'ans'; b.textContent = t; a.appendChild(b); });
    return a.offsetHeight;
  }
  var SLIDER_ROOM = 106;   // ch1-i: two 44 px sliders + gaps, between the 3D and Continue
  function applyLayout(lines, bottom, answerTexts, extraBottom) {
    lastLayout = [lines, bottom, answerTexts, extraBottom];
    ensureMeasure();
    var root = $('app'), H = root.clientHeight;
    var short = H <= 720, gap = short ? 14 : 22;
    var textH = 0;
    lines.forEach(function (l) { textH = Math.max(textH, measureLine(l)); });
    textH = Math.ceil(textH) + 2;
    var lzTop = $('linezone').offsetTop;
    var sb = H - sbProbe.offsetTop;
    var bottomH = bottom === 'answers' ? Math.ceil(measureAnswers(answerTexts || [])) : 56;
    // Dec 2026: where the lesson card ends (just above Continue, the sliders or the answers); the card CSS reads it
    root.style.setProperty('--cb', Math.round(sb + 16 + bottomH + (extraBottom || 0) + 14) + 'px');
    // Dec 2026 fix: the words now sit at the bottom of the card and the 3D at the top (card CSS), so the room for the 3D is
    // measured that way too. Before, it was measured from the old top-text position, read off the moved text block, which
    // came out negative and switched the 3D off on most cards.
    var cbPx = Math.round(sb + 16 + bottomH + (extraBottom || 0) + 14);
    var top = 86;
    var bot = cbPx + 10 + textH;
    var stageH = H - top - bot;
    root.style.setProperty('--lz-h', textH + 'px');
    root.style.setProperty('--stage-top', top + 'px');
    root.style.setProperty('--stage-bottom', bot + 'px');
    var hide = stageH < MIN_STAGE_PX;
    stageEl.classList.toggle('off3d', hide);
    layoutInfo = { textTop: Math.round(lzTop), textBottom: Math.round(lzTop + textH), stageTop: top, stageBottom: H - bot,
      stageHeight: stageH, buttonsTop: Math.round(H - sb - 16 - bottomH), hidden3d: hide, short: short, gap: gap };
    if (S.ok()) S.resize();
    return layoutInfo;
  }
  window.addEventListener('resize', function () { if (lastLayout && current.screen === 'lesson') applyLayout(lastLayout[0], lastLayout[1], lastLayout[2], lastLayout[3]); });
  // ch1-e: steps can carry a layoutGroup; the room is sized for the tallest text in that group only (1.1 and 1.3 have
  // no groups, so they size exactly as before). Text-only steps have no 3D, so they never size the room.
  function lessonLayout(id, group) {
    group = group || null;
    var lines = [];
    lessonSteps(id).forEach(function (st) {
      if (st.textOnly) return;
      if ((st.layoutGroup || null) === group) lines.push([st.label || '', st.line || '', st.small || '', st.kind]);
      else if (group === null && st.sizeProxy) lines.push([st.label || '', st.sizeProxy, st.small || '', st.kind]);
    });
    var sl = lessonSteps(id).some(function (st) { return st.sliders && (st.layoutGroup || null) === group; });
    applyLayout(lines, 'primary', null, sl ? SLIDER_ROOM : 0);
    current.layoutGroup = group;
  }
  // Framing that keeps the listed parts fully inside the bright part of the stage, cached per stage size.
  var fitCache = {};
  function fitFor(m, key, view, poses, what, lim) {
    var sz = S.size ? S.size() : { w: stageEl.clientWidth, h: stageEl.clientHeight };
    var k = key + '|' + sz.w + 'x' + sz.h;
    if (!fitCache[k]) fitCache[k] = m.fitFrame(view, poses, what, lim);
    return fitCache[k];
  }
  function useFit(m, key, view, poses, what, lim, dur) {
    S.setFitter(function () { return fitFor(m, key, view, poses, what, lim); });
    var f = fitFor(m, key, view, poses, what, lim);
    S.frameTo(f, dur || 0);
    return f;
  }
  var FIT_13 = { what: { planes: true, planeLine: true }, poses: ['neutral', 'chinDown'], lim: { x: 0.8, top: 0.72, bottom: -0.6 } };
  function frame13(m, dur) { return useFit(m, '1.3', VIEW_13, FIT_13.poses, FIT_13.what, FIT_13.lim, dur); }
  function frameQ7(m) { return useFit(m, 'q7-spin', spinYaws([-0.7, 0, 0.7], ['neutral']), null, { planes: true }, { x: 0.82, top: 0.74, bottom: -0.6 }, 0); }
  // Switch the stage to a model: soft fade out/in only when the model changes.
  function useModel(key, tok) {
    if (S.current() === key && S.model(key)) return Promise.resolve(S.model(key));
    // ch1-i: the plane heads are separate files fetched on demand; while one loads the stage stays calm black (no note, no layout change)
    var plane = /^p[vh]/.test(key);
    var slow = plane ? 0 : setTimeout(function () { if (alive(tok)) { stageNote.textContent = U.loading; stageNote.classList.add('on'); } }, 400);
    var timeout = new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, plane ? 45000 : 10000); });
    var hadModel = !!S.current();
    stageEl.classList.add('dim');
    return Promise.race([loadModel(key), timeout]).then(function (m) {
      clearTimeout(slow);
      stageNote.classList.remove('on');
      return wait(hadModel ? 450 : 0).then(function () {
        if (!alive(tok)) return m;
        S.show(key);
        if (m.reset) m.reset();
        stageEl.classList.remove('dim');
        return m;
      });
    }, function (err) {
      clearTimeout(slow);
      stageNote.classList.remove('on');
      throw err;
    });
  }

  /* ---------------- welcome ---------------- */
  $('welcome-title').innerHTML = withAccent(C.courseName, 'Fundamentals');
  paintPeek($('welcome-start'), { k: 'Up next', t: U.start });
  $('welcome-start').addEventListener('click', function (e) {
    e.stopPropagation();
    state.welcomed = true; save();
    goPath();
  });

  /* ---------------- path ---------------- */
  function isUnlocked(id) {
    if (id === '2.1') return true;   // 21-a: Lesson 2.1 is open from the start (no unlock rule in the Compass flow; open question)
    var i = ORDER.indexOf(id);
    return i === 0 || !!state.done[ORDER[i - 1]];
  }
  function nextItem() {
    if (state.at && isUnlocked(state.at.id) && !state.done[state.at.id]) return state.at.id;
    for (var i = 0; i < ORDER.length; i++) if (!state.done[ORDER[i]]) return ORDER[i];
    return null;
  }
  function itemTitle(id) { var L = C.lessons[id]; return (L.num ? L.num + ' ' : '') + L.title; }
  var noteTimer = 0;
  function goPath() {
    runTok++;
    zoneTagsOff(); captionLight(false); hintStop(); setBack(null); coverCard(false); lessonCard(false); trioOff();
    hush();
    if (S.ok() && S.setFitter) S.setFitter(null);
    lastLayout = null;
    S.setSpin && S.ok() && S.setSpin(false);
    if (S.ok()) S.setInteraction({ mode: 'none' });
    applyTextOnly(false);
    $('path-label').textContent = C.chapter.label;
    $('path-title').innerHTML = withAccent(C.chapter.title, C.chapter.accentWord);
    var rows = $('path-rows');
    rows.innerHTML = '';
    var nxt = nextItem();
    ORDER.forEach(function (id) {
      var L = C.lessons[id];
      if (id === '2.1') {   // 21-a: Module 2 heading above Lesson 2.1
        var mh = document.createElement('li'); mh.className = 'modhead';
        mh.innerHTML = '<span class="modlabel">' + escapeHtml(C.module2.label) + '</span><span class="modtitle">' + escapeHtml(C.module2.title) + '</span>';
        rows.appendChild(mh);
      }
      var done = !!state.done[id], open = isUnlocked(id), isNext = !done && id === nxt;
      var resuming = !done && !!placeOf(id);
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'row' + (open ? '' : ' locked');
      b.setAttribute('data-id', id);
      var dot = done ? '<span class="dot done"></span>' : (open ? '<span class="dot next"></span>' :
        '<span class="dot locked"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="5.5" width="8" height="5.5" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.2"/><path d="M4 5.5 V4 a2 2 0 0 1 4 0 V5.5" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.2"/></svg></span>');
      var rowStars = starTotal(id === '1.1' ? ['warm-', 'zone-', 'lesson-1.1'] : (id === 'test' ? ['q-'] : ['lesson-' + id]));
      var tag = done ? (rowStars ? '\u2605 ' + rowStars : U.done) : (resuming ? U.resume : (isNext ? U.next : ''));
      b.innerHTML = '<span class="dotbox">' + dot + '</span><span class="rowtext">' +
        (L.num ? '<span class="rownum">' + escapeHtml(L.num) + '</span>' : '') +
        '<span class="rowname">' + escapeHtml(L.title) + '</span></span>' +
        '<span class="rowtag">' + escapeHtml(tag) + '</span>';
      b.setAttribute('aria-label', itemTitle(id) + (tag ? ', ' + tag : (open ? '' : ', locked')));
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (!open) {
          var prev = ORDER[ORDER.indexOf(id) - 1];
          var note = $('path-note');
          note.textContent = U.opensAfter + itemTitle(prev) + '.';
          note.classList.add('on');
          clearTimeout(noteTimer);
          noteTimer = setTimeout(function () { note.classList.remove('on'); }, 2600);
          return;
        }
        openItem(id);
      });
      li.appendChild(b);
      rows.appendChild(li);
    });
    var pb = $('path-primary');
    if (nxt) {
      pb.hidden = false;
      var short = nxt === 'test' ? C.lessons.test.title : C.lessons[nxt].num;
      paintPeek(pb, { k: (!state.done[nxt] && placeOf(nxt) ? U.resume : U.start) + ' ' + short, t: itemTitle(nxt) });
      pb.onclick = function (e) { e.stopPropagation(); openItem(nxt); };
    } else {
      pb.hidden = false;   // book-1: everything done, offer the way back to the wallet
      paintPeek(pb, { k: 'Up next', t: 'All chapters' });
      pb.onclick = function (e) { e.stopPropagation(); if (opts.toWallet) opts.toWallet(); };
    }
    $('path-note').classList.remove('on');
    paintStars();
    showScreen('path');
    prewarm();
  }
  var prewarmed = false;
  function prewarm() {
    if (prewarmed) return;
    prewarmed = true;
    setTimeout(function () {
      if (!ensureStage()) return;
      fontsReady().then(function () { return S.load('bones'); }).then(function () { return S.load('lines'); })
        .catch(function (e) { console.warn('[mahd] prewarm', e && e.message); });
    }, 250);
  }
  function openItem(id) {
    var place = placeOf(id), step = place ? place.step : 0;
    if (id === 'test') startTest(); else if (id === '2.1') { save(); if (opts.open21) opts.open21(); } else startLesson(id, step || 0);
  }

  /* ---------------- Lesson 2.1 (21-a): quick ideas, roadmap (8 boxes, a tap for each), hero line ---------------- */
  // Our reading (Glass suggestion, not decided by Michael): the chart is redrawn natively in the chart's colour logic on black;
  // the next box shows as a faint pulsing outline and the main button pulses softly; boxes fade in. Steps: 0 quick ideas, 1..8 roadmap with that many boxes, 9 hero line.
  var L21 = C.l21, N21 = 10, tok21 = 0, step21 = 0, busy21 = false;
  var RM = { red: '#E8452C', blue: '#5B7CFA', teal: '#2FB8A6', purple: '#A070F0' };
  var panes21 = { ideas: $('l21-ideas'), road: $('l21-road'), hero: $('l21-hero') }, primary21 = $('l21-primary'), line21 = $('l21-line'), chart21 = $('l21-chart');
  function svgEl(tag, attrs, parent) { var e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (parent) parent.appendChild(e); return e; }
  function txt21(parent, s, x, y, size, color, weight, anchor) { var t = svgEl('text', { x: x, y: y, 'font-size': size, fill: color, 'font-weight': weight || 700, 'text-anchor': anchor || 'middle', 'font-family': 'Inter, sans-serif' }, parent); t.textContent = s; return t; }
  // chart: viewBox 320 x 360. Box k (0..7) = group .rm-box (+ its arrows and drawings), ghost = dashed outline of the next box
  var BOX = [
    { name: 0, x: 86, y: 0, w: 148, h: 44, c: 'red', oval: true },
    { name: 1, x: 0, y: 62, w: 148, h: 44, c: 'red' }, { name: 2, x: 172, y: 62, w: 148, h: 44, c: 'red' },
    { name: 3, x: 0, y: 198, w: 152, h: 46, c: 'blue' }, { name: 4, x: 168, y: 198, w: 152, h: 46, c: 'blue' },
    { name: 5, x: 0, y: 262, w: 116, h: 46, c: 'teal' }, { name: 6, x: 128, y: 262, w: 192, h: 46, c: 'teal' },
    { name: 7, x: 60, y: 326, w: 200, h: 34, c: 'purple' }
  ];
  function buildChart() {
    chart21.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 320 360', role: 'img', 'aria-label': L21.roadmap.map(function (r) { return r.name; }).join(', ') }, chart21);
    var defs = svgEl('defs', {}, svg), mk = svgEl('marker', { id: 'rm-arrow', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs);
    svgEl('path', { d: 'M0 0 L8 4 L0 8 z', fill: 'rgba(255,255,255,0.7)' }, mk);
    var arrow = function (g, d) { svgEl('path', { d: d, fill: 'none', stroke: 'rgba(255,255,255,0.7)', 'stroke-width': 1.6, 'marker-end': 'url(#rm-arrow)' }, g); };
    var groups = [];
    BOX.forEach(function (b, i) {
      var g = svgEl('g', { 'class': 'rm-box', 'data-box': i }, svg), col = RM[b.c], name = L21.roadmap[i].name;
      groups.push(g);
      // arrows that lead INTO this box appear with it
      if (i === 1) arrow(g, 'M140 44 C100 48 84 52 74 60'); if (i === 2) arrow(g, 'M180 44 C220 48 236 52 246 60');
      if (i === 3) { arrow(g, 'M74 184 V196'); svgEl('path', { d: 'M246 160 V184 H74', fill: 'none', stroke: 'rgba(255,255,255,0.7)', 'stroke-width': 1.6 }, g); }
      if (i === 4) arrow(g, 'M152 221 H166');
      if (i === 5) arrow(g, 'M244 246 V254 H58 V260');
      if (i === 6) arrow(g, 'M116 285 H126');
      if (i === 7) arrow(g, 'M244 310 V318 H160 V324');
      var shape = b.oval ? svgEl('ellipse', { cx: b.x + b.w / 2, cy: b.y + b.h / 2, rx: b.w / 2, ry: b.h / 2 }, g) : svgEl('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 9 }, g);
      shape.setAttribute('fill', col); shape.setAttribute('fill-opacity', b.oval ? 0.9 : 0.22); shape.setAttribute('stroke', col); shape.setAttribute('stroke-width', 2);
      txt21(g, name, b.x + b.w / 2, b.y + b.h / 2 + 6, 16, '#fff', 700);
      if (i === 1) L21.elevation.forEach(function (w, k) { txt21(g, w, 74, 124 + k * 20, 16, RM.red, 600); });
      if (i === 2) {   // the three primary shapes, drawn (no words)
        svgEl('rect', { x: 188, y: 122, width: 28, height: 28, fill: 'none', stroke: RM.red, 'stroke-width': 2 }, g);
        svgEl('circle', { cx: 246, cy: 136, r: 15, fill: 'none', stroke: RM.red, 'stroke-width': 2 }, g);
        svgEl('path', { d: 'M278 150 L292 122 L306 150 Z', fill: 'none', stroke: RM.red, 'stroke-width': 2, 'stroke-linejoin': 'round' }, g);
      }
    });
    // ghost outlines + tap targets for the next box
    var ghosts = BOX.map(function (b, i) {
      var gh = b.oval ? svgEl('ellipse', { cx: b.x + b.w / 2, cy: b.y + b.h / 2, rx: b.w / 2, ry: b.h / 2, 'class': 'rm-ghost' }, svg) : svgEl('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 9, 'class': 'rm-ghost' }, svg);
      var hit = svgEl('rect', { x: b.x - 4, y: b.y - 4, width: b.w + 8, height: Math.max(b.h + 8, 48), 'class': 'rm-hit', 'data-hit': i }, svg);
      hit.addEventListener('click', function (e) { e.stopPropagation(); if (hit.classList.contains('next')) next21(); });
      return { gh: gh, hit: hit };
    });
    return { groups: groups, ghosts: ghosts };
  }
  var chart21State = null;
  function buildIdeas() {
    var el = panes21.ideas; el.innerHTML = '';
    var ul = document.createElement('ul');
    L21.ideas.forEach(function (t, i) {
      var li = document.createElement('li');
      if (i === 0) li.innerHTML = '<span class="key-red">Red</span>' + escapeHtml(t.slice(3));
      else if (i === 1) li.innerHTML = '<span class="key-blue">Blue</span>' + escapeHtml(t.slice(4));
      else li.textContent = t;
      ul.appendChild(li);
    });
    el.appendChild(ul);
    // interior vs perimeter: simple redraw of the lesson's Fringe / Interior / Face Frame / Length line drawing (our reading)
    var wrap = document.createElement('div'); wrap.className = 'l21-draw'; el.appendChild(wrap);
    var svg = svgEl('svg', { viewBox: '-14 0 344 150', role: 'img', 'aria-label': [L21.draw.fringe, L21.draw.interior, L21.draw.faceFrame, L21.draw.length].join(', ') }, wrap);
    var d = L21.draw;
    // 21-b: neutral tones only (white outline, grey fills), so it does not reuse the chart's meaning colours. The edge of the haircut (Fringe, Face Frame, Length) is light grey against the dark Interior.
    var OUT = 'M150 14 C215 10 252 48 248 96 L244 128 L140 128 C128 112 122 92 124 70 C120 40 130 20 150 14 Z';
    var cp = svgEl('clipPath', { id: 'l21-clip' }, svg); svgEl('path', { d: OUT }, cp);
    svgEl('path', { d: OUT, fill: '#101010' }, svg);                                                        // interior (dark)
    var edge = svgEl('g', { 'clip-path': 'url(#l21-clip)' }, svg);
    svgEl('path', { d: 'M110 4 L260 4 L260 38 C210 30 170 34 128 46 L110 52 Z', fill: '#fff', 'fill-opacity': 0.5 }, edge);     // fringe
    svgEl('path', { d: 'M110 46 C150 36 160 36 176 42 L166 110 L110 110 Z', fill: '#fff', 'fill-opacity': 0.28 }, edge);            // face frame
    svgEl('rect', { x: 110, y: 100, width: 150, height: 30, fill: '#fff', 'fill-opacity': 0.72 }, edge);                              // length (a clear band)
    svgEl('path', { d: OUT, fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    var lead = function (x1, y1, x2, y2) { svgEl('path', { d: 'M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2, stroke: 'rgba(255,255,255,0.7)', 'stroke-width': 1.4, fill: 'none' }, svg); };
    txt21(svg, d.fringe, 96, 30, 18, '#fff', 600, 'end'); lead(100, 26, 140, 30);
    txt21(svg, d.faceFrame, 96, 80, 18, '#fff', 600, 'end'); lead(100, 74, 132, 76);
    txt21(svg, d.interior, 252, 52, 18, '#fff', 600, 'start'); lead(248, 50, 200, 66);
    txt21(svg, d.length, 252, 134, 18, '#fff', 600, 'start'); lead(248, 126, 214, 116);
  }
  function showPane21(name) { Object.keys(panes21).forEach(function (k) { panes21[k].classList.toggle('on', k === name); }); }
  function setLine21(t) {
    if (reduced) { line21.textContent = t; return; }
    line21.classList.add('out');
    setTimeout(function () { line21.textContent = t; line21.classList.remove('out'); }, 380);
  }
  function render21(step, entering) {
    step21 = step; current.step = step;
    setPlace('2.1', step);
    $('l21-fill').style.transform = 'scaleX(' + ((step + 1) / N21) + ')';
    primary21.classList.toggle('pulse', step >= 1 && step <= 8);
    if (step === 0) { showPane21('ideas'); }
    else if (step <= 8) {
      showPane21('road');
      var n = step;
      chart21State.groups.forEach(function (g, i) { g.classList.toggle('show', i < n); });
      chart21State.ghosts.forEach(function (o, i) {
        var isNext = i === n && n < 8;
        o.gh.classList.toggle('next', isNext); o.hit.classList.toggle('next', isNext);
      });
      if (entering) line21.textContent = L21.roadmap[n - 1].line; else setLine21(L21.roadmap[n - 1].line);
    } else { showPane21('hero'); }
    // button: a short beat so a double tap cannot skip a box
    primary21.disabled = true; primary21.classList.add('wait');
    setTimeout(function () { if (tok21 === tokNow21) { primary21.disabled = false; primary21.classList.remove('wait'); } }, reduced ? 40 : 650);
    var tokNow21 = tok21;
  }
  function next21() {
    if (busy21 || primary21.disabled) return;
    if (step21 >= N21 - 1) { finish21(); return; }
    render21(step21 + 1, false);
  }
  function finish21() {
    clearPlace('2.1'); state.done['2.1'] = true; save();
    goPath();
  }
  function start21(step) {
    runTok++; tok21++;
    current.id = '2.1'; current.kind = 'lesson';
    step = Math.max(0, Math.min(N21 - 1, step | 0));
    buildIdeas(); chart21State = buildChart(); $('l21-hero-line').textContent = L21.hero;
    primary21.hidden = false; primary21.textContent = U.continue;
    primary21.onclick = function (e) { e.stopPropagation(); next21(); };
    Object.keys(panes21).forEach(function (k) { panes21[k].classList.remove('on'); });
    showScreen('l21');
    render21(step, true);
  }

  /* ---------------- error (13) ---------------- */
  var errorRetry = null;
  $('error-line').textContent = U.error3d;
  paintPeek($('error-retry'), { k: 'Up next', t: U.tryAgain });
  $('error-back').textContent = U.backToPath;
  $('error-retry').addEventListener('click', function (e) { e.stopPropagation(); if (errorRetry) errorRetry(); });
  $('error-back').addEventListener('click', function (e) { e.stopPropagation(); goPath(); });
  function goError(retry) {
    runTok++;
    save();
    errorRetry = retry || function () { if (current.id) openItem(current.id); else goPath(); };
    showScreen('error');
  }

  /* ---------------- x exit: save place, back to path ---------------- */
  $('x-btn').setAttribute('aria-label', U.exitLabel);
  $('x-btn').addEventListener('click', function (e) { e.stopPropagation(); exitToPath(); });
  function exitToPath() { save(); goPath(); }  // answers fade out with the screen; the next screen clears them

  /* =================================================================
   * LESSONS
   * ================================================================= */
  var L11 = C.l11, L12 = C.l12, L13 = C.l13;
  // Dec 2026: recap wording for the three-heads card (Claude's draft for Michael's review)
  var TRIO_RECAP = 'Before the first cut, you have a reference: the bones of the head, the invisible lines and the invisible planes work as one map. Wherever the client moves, the map moves with them, and your haircuts turn out the way you designed.';   // Michael's wording, Dec 2026

  /* ---------------- ch1-i (1.3): two flex sliders ---------------- */
  var BG_PICTURE = 0x434343;   // ch1-j: the dark grey of Michael's Blender picture for screen 6 (sampled: rgb 63-70)
  var PLANE_OP = 0.7;   // 30% see-through (was 1, fully opaque)
  var slidersEl = $('flexsliders'), sliderUD = $('flex-ud'), sliderRL = $('flex-rl'), sliderModel = null;
  // up / down slider: right = Up (the face looks up, whatever the spin angle); right / left slider (ch1-k): follows the USER's view at ANY spin angle.
  // Thumb right leans the head toward the screen's right: a tilt about the camera's view axis, which in the head's own frame is a mix of roll
  // (front and back views) and pitch (side views): roll = -c * cos(yaw) * cos(pitch), pitch = c * sin(yaw) * cos(pitch) (c = slider * 40 deg, pitch part held to the 26 deg range).
  var LEAN_DEG = 40, LEAN_PITCH_MAX = 26;
  function applySliders() {
    if (!sliderModel || !sliderModel.flex2) return;
    if (sliderOne === 'roll') {   // Dec 2026 (Michael): one slider only: the head tilts sideways, ear toward the floor, either side
      sliderModel.flex2(0, Math.max(-1, Math.min(1, -sliderRL.value / 100)));
      return;
    }
    if (sliderOne === 'pitch') {  // Dec 2026 (Michael): one slider only: the chin pivots up and down (right = up)
      sliderModel.flex2(Math.max(-1, Math.min(1, -sliderUD.value / 100)), 0);
      return;
    }
    var ud = -sliderUD.value / 100, c = sliderRL.value / 100, v = S.getView ? S.getView() : null, yaw = v ? v.yaw : 0, pt = v ? v.pitch : 0;
    var lp = Math.max(-LEAN_PITCH_MAX, Math.min(LEAN_PITCH_MAX, c * LEAN_DEG * Math.sin(yaw) * Math.cos(pt)));   // degrees of nod the lean needs
    var f = ud + (lp >= 0 ? lp / 43 : lp / LEAN_PITCH_MAX), r = -c * Math.cos(yaw) * Math.cos(pt);
    sliderModel.flex2(Math.max(-1, Math.min(1, f)), Math.max(-1, Math.min(1, r)));
    lastView = v ? [v.yaw, v.pitch] : null;
    if (!tickOn && (+sliderUD.value || +sliderRL.value)) { tickOn = true; requestAnimationFrame(sliderTick); }
  }
  // the lean follows the screen while the head is turned by hand: re-aim it whenever the view changes (only while a slider is off zero)
  var lastView = null, tickOn = false;
  function sliderTick() {
    if (!sliderModel || sliderOne || !(+sliderUD.value || +sliderRL.value)) { tickOn = false; return; }
    var v = S.getView ? S.getView() : null;
    if (v && lastView && (Math.abs(v.yaw - lastView[0]) > 1e-4 || Math.abs(v.pitch - lastView[1]) > 1e-4)) applySliders();
    requestAnimationFrame(sliderTick);
  }
  // ch1-k: the first touch on either slider stops the auto-spin for good, like a touch on the head (the 1.1 rule)
  function sliderTouched() { /* Dec 2026: the spin keeps going while a slider is used */ }
  [sliderUD, sliderRL].forEach(function (el) { ['pointerdown', 'touchstart', 'mousedown', 'input'].forEach(function (ev) { el.addEventListener(ev, sliderTouched, { passive: true }); }); });
  sliderUD.addEventListener('input', applySliders); sliderRL.addEventListener('input', applySliders);
  var sliderOne = null;   // null = both sliders, 'roll' = ear-to-floor slider only, 'pitch' = chin up / down slider only
  function slidersOn(m, one) {
    sliderModel = m; sliderUD.value = 0; sliderRL.value = 0;
    sliderOne = one || null;
    slidersEl.classList.toggle('roll-only', sliderOne === 'roll'); slidersEl.classList.toggle('pitch-only', sliderOne === 'pitch');
    sliderRL.setAttribute('aria-label', sliderOne === 'roll' ? 'Tilt the head, ear toward the floor' : 'Head lean left or right');
    sliderUD.setAttribute('aria-label', sliderOne === 'pitch' ? 'Chin up or down' : 'Head up or down');
    slidersEl.classList.add('on'); requestAnimationFrame(function () { if (sliderModel === m) slidersEl.classList.add('show'); });
  }
  function slidersOff() {
    sliderModel = null; slidersEl.classList.remove('show');
    setTimeout(function () { if (!sliderModel) slidersEl.classList.remove('on'); }, 380);
  }
  var FLEX_EXT = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
  // framing for every yaw the head can be turned to (drag pitch +-0.7) and for every flex the sliders can reach
  function spinViews13(plain) {
    var v = [];
    for (var k = 0; k < 12; k++) [-0.7, 0, 0.7].forEach(function (pt) { v.push(plain ? { yaw: -Math.PI + k * Math.PI / 6, pitch: pt, poses: ['neutral'] } : { yaw: -Math.PI + k * Math.PI / 6, pitch: pt, flex: [[0, 0]] }); });
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(function (yw) { v.push(plain ? { yaw: yw, pitch: 0, poses: ['chinDown', 'chinUp', 'tiltLeft', 'tiltRight'] } : { yaw: yw, pitch: 0, flex: FLEX_EXT }); });
    return v;
  }
  var SL_LIM = { x: 0.84, top: 0.94, bottom: -0.9 };   // ch1-j: was { x: 0.84, top: 0.78, bottom: -0.68 }; as large as keeps every part 20 px in (spin + both sliders)
  function frameSl13(m, dur, tag) {
    var plain = !m.isPlaneHead;
    return useFit(m, '1.3s-' + (m.key || 'lines') + (tag || ''), spinViews13(plain), null, plain ? { planes: true, skin: true } : null, SL_LIM, dur);
  }
  // a screen with a head that spins by itself (first touch stops it for good, like 1.1) and two flex sliders
  // preload: quietly fetch and build the next screen's head a moment after this one is up, so there is no wait between screens
  function preloadHead(key, x) {
    if (!key || !S.ok()) return;
    setTimeout(function () { if (x.alive() && !S.model(key)) loadModel(key).catch(function () {}); }, 1500);
  }
  function slScreen(name, line, model, planesFade, nextModel, flipDown, one) {   // flipDown = screen 6: side curtains + grey stage
    return { name: name, line: line, model: model, sliders: true, bg: flipDown ? BG_PICTURE : null, layoutGroup: 'sl13', dip: true,
      enter: function (x) {
        x.m.reset(); slidersOn(x.m, one);
        if (flipDown) x.m.curtains(true);   // screen 6: the yellow head with the hair as two curtains at the sides, hanging down
        frameSl13(x.m, 0, flipDown ? '-down' : '');
        if (planesFade) x.m.fadePlanes(PLANE_OP, 1200);
        S.setView(FRONT_3Q, 0);
        spinUntilTouch();
        preloadHead(nextModel, x);
      } };
  }

  function lessonSteps(id) {
    if (id === '1.1') {
      var s = [];
      s.push({ name: 'open', cover: true, label: 'Chapter 1 \u00B7 1.1', line: C.lessons['1.1'].title, kind: 'title', early: true, layoutGroup: 'cover11', bg: 'clear',
        // Dec 2026 (Michael): the same blue intro card as 1.2 and 1.3, with the bones head
        enter: function (x) {
          x.m.reset(); x.m.focus(null, 0);
          S.setView(FRONT_3Q, 0);
          spinUntilTouch(); // head spins slowly by itself; first touch stops it and gives control
        } });
      L11.warmup.forEach(function (w, wi) {
        s.push({ name: 'warm-' + w.zone, label: L11.warmupLabel, line: w.line, button: false,
          enter: function (x) {
            S.setSpin(false);
            x.m.focus(null, 0);
            var handled = false;
            S.setInteraction({ mode: 'yawpitch', onTap: function (cx, cy) {
              if (handled || !x.alive()) return;
              // forgiving: the zone under the finger, else the nearest zone within ~22 px; face, neck, shoulders,
              // borders and the background give null and are ignored.
              var z = x.m.tapZone(cx, cy);
              if (!z) return;
              handled = true;
              state.warm[w.zone] = z; save();
              var ok = z === w.zone;
              if (ok) { x.m.liftZone(z); tada(award('warm-' + w.zone, 5)); }    // right: the zone lights softly + tada
              else { x.m.pulseZone(z); missKey('warm-' + w.zone); sfx('buzz'); }   // Dec 2026: double buzzer on a wrong zone            // wrong: a soft 0.4 s dim on the tapped zone, then on
              wait(ok ? 1700 : 900).then(function () { if (x.alive()) x.next(); });
            } });
            S.frameTo({ push: WARM_PUSH, lift: 0, side: 0 }, wi === 0 ? 1100 : 700);
            return S.setView(WARM_VIEW, wi === 0 ? 1100 : 700);
          } });
      });
      // ch1-f: the longer approved intro gets its own layout group, so every other 1.1 screen keeps exactly the ch1-d
      // room (head size and place, warm-up targets). sizeProxy is the ch1-d intro wording, used ONLY to measure that
      // room (never shown), so the shared 1.1 room is byte-for-byte the ch1-d one.
      s.push({ name: 'intro', line: L11.intro, layoutGroup: 'intro', sizeProxy: LAYOUT_11_PROXY,
        enter: function (x) { S.setSpin(false); x.m.focus(null); captionLight(true); S.setInteraction({ mode: 'yawpitch' }); S.frameTo({ push: 1, lift: 0, side: 0 }, 1200); zoneTagsOn(x.m); return S.setView(FRONT_3Q, 1200).then(function () { if (x.alive()) spinOn(); }); } });
      L11.zones.forEach(function (z) {
        s.push({ name: 'zone-' + z.zone, line: z.name, kind: 'zone',
          enter: function (x) {
            award('zone-' + z.zone, 1);
            S.setSpin(false);
            S.setInteraction({ mode: 'yawpitch' });
            x.m.focus(z.zone);
            return S.setView(x.m.viewFor(z.zone), 1100).then(function () { if (x.alive()) spinOn(); });
          } });
      });
      s.push({ name: 'end', line: L11.end,
        enter: function (x) { x.m.focus(null); S.setInteraction({ mode: 'yawpitch' }); zoneTagsOn(x.m); return S.setView(FRONT_3Q, 1200).then(function () { if (x.alive()) spinOn(); }); } });
      return s;
    }
    if (id === '1.2') {
      // ch1-e (Michael round 1). 6 steps: text-only intro, vertical line, yellow dotted 90 line, head Down, hero, end.
      // Floor vs Head is removed. Every 3D step turns the head about the green pole (axisOnPole) and uses one fitted
      // frame (frame12) that holds the head, the pole and the yellow dotted line at every yaw, so steps never jump.
      // ch1-g (Michael round 2): no rotation and no spin anywhere in 1.2. The head stays upright in profile and a
      // sideways swipe only flexes it Down (left) or Up (right) on the existing neck flex; the frame is fitted over
      // the whole flex range (Up, upright, Down) so the head, the pole and the yellow line never leave it.
      function frame12(m, dur) { return useFit(m, '1.2-flex-spin', spinYaws([0]), FLEX_POSES, FIT_12.what, FIT_12.lim, dur); }
      function base12(m, o) {
        m.reset(); m.axisOnPole(true); m.yellowOnTop(true);   // ch1-g: the line is drawn over the skin, so its inner end visibly meets the pole
        if (o.see) m.seeThrough(m.seeThroughFactor, 0);
        if (o.pole) m.fadePole(1, 0);
        if (o.yellow) { m.showYellowNow(); m.yellow90(true); }
        frame12(m, 0);
      }
      // ch1-g: touch = flex only. Left swipe flexes Down, right swipe flexes Up, in proportion to the swipe (FLEX_PX px =
      // the whole range), clamped to the existing Down / Up range. A touch during a scripted move takes over from where
      // the head is (x.touched stops the rest of that script).
      function flex12(x) {
        S.setSpin(false);
        S.setInteraction({ mode: 'flex', onFirstTouch: function () { x.touched = true; }, onDown: function () { if (x.alive()) x.m.flexHold(); }, onFlex: function (dx) { if (x.alive()) x.m.flexBy(-dx / FLEX_PX); } });
      }
      return [
        { name: 'cover', cover: true, label: 'Chapter 1 \u00B7 1.2', line: 'Invisible Lines', small: L12.intro, kind: 'title', layoutGroup: 'cover12', bg: 'clear',
          // Dec 2026 (Michael): blue intro card with the faded 1, the title, the intro words and the head with its X, Y and Z poles
          enter: function (x) {
            x.m.reset(); x.m.seeThrough(0.93, 0);   // Dec 2026 (round 3): much more solid than the 0.70 see-through, the poles still show faintly inside
            if (x.m.showAllPoles) x.m.showAllPoles(1); else x.m.fadePole(1, 0);
            // Dec 2026 (Michael): 33% closer twice, then 28% larger; the head sits 21% of the stage height lower.
            // The adjustment lives inside the fitter, so it survives the stage resize that happens when the blue card opens
            // (before, the resize re-ran the plain framing and undid it).
            var cvViews = spinViews13(!x.m.isPlaneHead), cvWhat = x.m.isPlaneHead ? null : { planes: true, skin: true };
            var coverFit = function () {
              var g = fitFor(x.m, '1.3s-lines-cover', cvViews, null, cvWhat, SL_LIM);
              // round 3: 1.14x the original size
              var pc = g.push / 1.14, dc = (S.frameState ? S.frameState().dist : 30) * pc;
              return { push: pc, lift: g.lift + 0.21 * 2 * dc * Math.tan(16 * Math.PI / 180), side: g.side };
            };
            S.setFitter(coverFit);
            S.frameTo(coverFit(), 0);
            S.setView(FRONT_3Q, 0);
            spinUntilTouch();
          } },
        { name: 'vertical', line: L12.vertical,
          // change 3: head 30% more transparent, green pole (GLB node "Cylinder") through the head, then spin
          enter: function (x) {
            base12(x.m, {}); flex12(x);
            // the head is already in profile; hold still while the 3D fades in after the text-only screen
            return S.setView(PROFILE, 0).then(function () { return wait(800); })
              .then(function () { return x.alive() && Promise.all([x.m.seeThrough(x.m.seeThroughFactor, 900), x.m.fadePole(1, 900)]); })
              .then(function () { if (x.alive()) spinOn(); });
          } },
        // Dec 2026 (Michael): the 'line-90' and 'tilt' screens (same caption, yellow 90 line upright, then tilted) are removed
        { name: 'hero', line: L12.hero, dip: true,
          // Dec 2026 (Michael): while the voice reads the line, the 90 line draws in, then 1.5 s later the 45 line draws in;
          // then the head goes Down as before (lines and pole cemented to it)
          enter: function (x) {
            x.m.reset(); x.m.axisOnPole(true); x.m.fadePole(0.3, 0); x.m.yellow90(true); if (x.m.yellow45) x.m.yellow45(true, true); x.m.yellowOnTop(true); flex12(x);
            var f = useFit(x.m, '1.2-hero', PROFILE, FLEX_POSES, { head: true, yline: true, pole: true }, { x: 0.8, top: 0.7, bottom: -0.62 }, 0);
            S.frameTo({ push: f.push * 1.06, lift: f.lift, side: f.side }, 0);
            return S.setView(PROFILE, 600)
              .then(function () { return x.alive() && x.m.drawYellow(); })
              .then(function () { return x.alive() && wait(1500); })
              .then(function () { return x.alive() && (x.m.drawYellow45 ? x.m.drawYellow45() : null); })
              .then(function () { return x.alive() && wait(700); })   // Dec 2026 (Michael): this card does not turn
              .then(function () { if (!x.alive()) return; S.frameTo(f, 7000, true); return !x.touched && x.m.pose('chinDown'); });
          } },
        // Dec 2026 (Michael): the 1.2 last screen (key takeaway) is removed; 1.2 ends on the 90/45 card
      ];
    }
    if (id === '1.3') {
      // ch1-d: blue plane close to edge-on; the line starts on the blue plane above the upper crown and runs out
      // across the green plane; the planes and the line move with the head as one piece. Framing is fitted so the
      // planes and the line stay fully inside the bright part of the stage in both poses.
      // ch1-i (Michael round 3): the first screen (head, no planes) is gone; the planes screen has the plain sentence; four new screens follow it; the old screens after them are unchanged (planes now 30% see-through).
      return [
        { name: 'cover', cover: true, label: 'Chapter 1 \u00B7 1.3', line: 'Invisible Planes', small: "As you design a haircut, picture invisible vertical and horizontal planes on the head. Think of them as fixed to the head: when the client tips their head forward or to either side, the invisible vertical and horizontal planes move right along with it.", kind: 'title', model: 'lines', layoutGroup: 'cover13', bg: 'clear',
          enter: function (x) {
            x.m.reset(); x.m.fadePlanes(PLANE_OP, 0);
            // Dec 2026 (Michael): 1.14x larger and 21% lower, kept inside the fitter so the card's resize can't undo it
            var pViews = spinViews13(!x.m.isPlaneHead), pWhat = x.m.isPlaneHead ? null : { planes: true, skin: true };
            var planesFit = function () {
              var g = fitFor(x.m, '1.3s-lines-cover', pViews, null, pWhat, SL_LIM);
              var pc = g.push / 1.14, dc = (S.frameState ? S.frameState().dist : 30) * pc;
              return { push: pc, lift: g.lift + 0.21 * 2 * dc * Math.tan(16 * Math.PI / 180), side: g.side };
            };
            S.setFitter(planesFit);
            S.frameTo(planesFit(), 0);
            S.setView(FRONT_3Q, 0);
            spinUntilTouch();
            preloadHead('pvblue', x);
          } },
        // Dec 2026 (Michael): the 'planes' screen (lines head, all three planes, two sliders) is removed
        slScreen('vertical-blue', L13.vOut, 'pvblue', false, 'pvgreen', false, 'roll'),
        slScreen('vertical-green', L13.vOut, 'pvgreen', false, 'phyellow', false, 'pitch'),
        slScreen('horizontal-up', L13.hUp, 'phyellow', false, null, false, 'pitch'),
        slScreen('horizontal-down', L13.hDown, 'phyellow', false, null, true, 'pitch'),
        { name: 'trio', line: TRIO_RECAP, model: 'lines',
          // Dec 2026 (Michael): the planes + red line screen is replaced by the three heads side by side:
          // Bones of the Head, Invisible Lines (X, Y and Z poles) and Invisible Planes, turning together
          enter: function (x) {
            x.m.reset();
            return loadModel('bones').then(function (b) {
              if (!x.alive()) return;
              if (b && b.reset) b.reset();
              if (b && b.focus) b.focus(null, 0);
              x.m.trioSetup(PLANE_OP);
              var trioPanels = [{ key: 'bones' }, { key: 'lines', look: 'poles' }, { key: 'lines', look: 'planes', scale: 1.3 }];
              S.setTrio(trioPanels);
              trioLabelsOn([C.lessons['1.1'].title, C.lessons['1.2'].title, C.lessons['1.3'].title], trioPanels);
              S.setView(FRONT_3Q, 0);
              spinUntilTouch();
            }).catch(function (e) { console.warn('[mahd] trio', e && e.message); });
          } },
        // Dec 2026 (Michael): the 'head-moves' screen (planes + red line, head goes Down) is removed
        // Dec 2026 (Michael): the 'key-point' screen is removed
        // Dec 2026 (Michael): the 1.3 'hero' screen is removed
        { name: 'end', cover: true, label: 'Chapter 1 \u00B7 Test', line: L13.end, kind: 'title', model: 'lines', layoutGroup: 'cover13end', bg: 'clear',
          // Dec 2026 (Michael): an intro card for the test: blue card, faded 1, the three heads turning together
          enter: function (x) {
            x.m.reset();
            return loadModel('bones').then(function (b) {
              if (!x.alive()) return;
              if (b && b.reset) b.reset();
              if (b && b.focus) b.focus(null, 0);
              x.m.trioSetup(PLANE_OP);
              S.setTrio([{ key: 'bones' }, { key: 'lines', look: 'poles' }, { key: 'lines', look: 'planes', scale: 1.3 }]);
              S.setView(FRONT_3Q, 0);
              spinUntilTouch();
            }).catch(function (e) { console.warn('[mahd] trio', e && e.message); });
          } }
      ];
    }
    return [];
  }

  var lessonModel = { '1.1': 'bones', '1.2': 'lines', '1.3': 'lines' };
  function peekFor(id, steps, i) {
    var L = C.lessons[id];
    if (i < steps.length - 1) {
      var n = steps[i + 1];
      return { k: 'Up next \u00B7 ' + L.num + ' ' + L.title, t: n.line || n.label || L.title };
    }
    var nx = ORDER[ORDER.indexOf(id) + 1];
    if (nx && C.lessons[nx]) return { k: 'Up next', t: itemTitle(nx) };
    return { k: 'Up next', t: 'Chapter 1' };
  }

  function startLesson(id, step) {
    var tok = ++runTok;
    current.id = id; current.kind = 'lesson';
    var steps = lessonSteps(id);
    step = Math.max(0, Math.min(steps.length - 1, step | 0));
    setPlace(id, step);
    hideAnswers();
    setPrimary(null);
    showScreen('lesson');
    if (S.ok()) { S.setSpin(false); S.setInteraction({ mode: 'none' }); if (S.setFitter) S.setFitter(null); }
    hideStageFirst().then(function () {
      if (!alive(tok)) return;
      clearLine();
      setProgress(step / steps.length, true);
      lessonLayout(id, steps[step].layoutGroup);
      stageEl.classList.add('dim');
      // ch1-j: a start straight on a 1.3 plane screen loads THAT head first and keeps the stage black until it is ready (no generic head, no swap)
      var firstKey = (steps[step] && steps[step].model) || lessonModel[id];
      return useModel(firstKey, tok).then(function (m) {
        if (!alive(tok)) return;
        S.frameTo({ push: 1, lift: 0, side: 0 }, 0);
        runStep(id, steps, step, m, true);
        stageUndip();
      });
    }).catch(function (err) {
      console.warn('[mahd] 3D failed', err && err.message);
      if (alive(tok)) goError(function () { startLesson(id, step); });
    });
  }

  function runStep(id, steps, i, m, entering) {
    var tok = ++runTok;
    var st = steps[i];
    current.step = i;
    zoneTagsOff(); captionLight(false); hintStop(); coverCard(!!st.cover); lessonCard(!st.cover); trioOff();
    setBack(i > 0 ? function () { runStep(id, steps, i - 1, x.m); } : null);
    setPlace(id, i);
    setProgress((i + 1) / steps.length, true);
    var last = i === steps.length - 1;
    var x = {
      m: m, alive: function () { return alive(tok); },
      next: function () { if (alive(tok)) advance(); }
    };
    function advance() {
      if (!alive(tok)) return;
      if (!last) { runStep(id, steps, i + 1, m); return; }
      finishLesson(id);
    }
    if (!st.sliders) slidersOff();
    // ch1-j: when this step needs another head, the thumbs fade out together with the stage and come back with the new head (the room stays reserved: no layout jump)
    if (st.sliders && S.ok() && S.current() !== (st.model || lessonModel[id])) slidersEl.classList.remove('show');
    var pk = peekFor(id, steps, i);
    if (st.button === false) setPrimary(pk.t, null, false, { k: 'Locked', t: pk.t, s: st.line || '', locked: true });
    else setPrimary(pk.t, advance, !!st.early, pk);
    if (S.ok()) S.setInteraction({ mode: 'none' });
    if (S.ok()) S.setSpin(false);
    // ch1-e: a step in another layout group resizes the room while the 3D and the text are both faded out
    var regroup = !entering && (st.layoutGroup || null) !== (current.layoutGroup || null);
    var preP = regroup ? hideStageFirst().then(function () { if (alive(tok)) lessonLayout(id, st.layoutGroup); return true; }) : Promise.resolve(false);
    var lineP = preP.then(function () { return alive(tok) && setLine(st.label || '', st.line || '', st.small || '', st.kind, st.textOnly); });
    var dipP = preP.then(function (hidden) { return hidden ? 'hidden' : (st.dip && !entering ? stageDip() : false); });
    var enterP = dipP.then(function (dipped) {
      if (!alive(tok)) return;
      // ch1-i: a step can need another head (1.3 plane heads); swap it in first, the stage is already faded out
      var needKey = st.model || lessonModel[id];
      var mp = (S.ok() && S.current() !== needKey) ? useModel(needKey, tok) : Promise.resolve(S.ok() && S.model(needKey) || m);
      return mp.catch(function (err) {
        console.warn('[mahd] 3D failed', err && err.message);
        if (alive(tok)) goError(function () { startLesson(id, i); });
        return null;
      }).then(function (mm) {
        if (!mm || !alive(tok)) return;
        x.m = mm;
        if (S.ok() && S.setBackground) S.setBackground(st.bg || 'clear');   // Dec 2026: see-through, so the card's blue shows behind the 3D   // stage is faded out here (dip / hidden / model swap)
        if (S.ok() && S.setFitter) S.setFitter(null);
        var r;
        try { r = st.enter(x); } catch (e) { console.error(e); }
        if (dipped) stageUndip();
        return r;
      });
    });
    Promise.all([lineP, enterP]).then(function () {
      if (alive(tok) && st.button !== false) enablePrimary();
      if (alive(tok)) hintStart(x, tok);
    }, function (e) { console.error(e); if (alive(tok) && st.button !== false) enablePrimary(); });
  }

  function finishLesson(id) {
    clearPlace(id);          // a replay of a Done lesson just ends; Done stays
    state.done[id] = true;
    save();
    award('lesson-' + id, 1);
    var nxt = ORDER[ORDER.indexOf(id) + 1];
    if (nxt === 'test') startTest();
    else if (nxt) startLesson(nxt, 0);
    else goPath();
  }

  /* =================================================================
   * CHAPTER 1 TEST: 7 questions, 100% to pass, on a miss retry ONLY the missed questions.
   * ================================================================= */
  var QS = C.test.questions;
  function qById(id) { for (var i = 0; i < QS.length; i++) if (QS[i].id === id) return QS[i]; return null; }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function freshTest() { return { correct: {}, queue: QS.map(function (q) { return q.id; }), idx: 0, round: 1, results: false }; }

  function startTest() {
    zoneTagsOff(); captionLight(false); hintStop(); setBack(null); coverCard(false); trioOff(); lessonCard(true);
    if (S.ok() && S.setBackground) S.setBackground('clear');
    var tok = ++runTok;
    current.id = 'test'; current.kind = 'test';
    if (!state.test || state.test.passed) state.test = freshTest();
    setPlace('test', state.test.idx);
    hideAnswers();
    setPrimary(null);
    showScreen('lesson');
    if (S.ok()) { S.setSpin(false); S.setInteraction({ mode: 'none' }); }
    if (state.test.results) { showResults(); return; }
    askQuestion(tok);
  }

  function testProgress() {
    var t = state.test;
    setProgress(t.idx / Math.max(1, t.queue.length), true);
  }

  function askQuestion() {
    var tok = ++runTok;
    var t = state.test;
    var q = qById(t.queue[t.idx]);
    setPlace('test', t.idx);
    hideAnswers();
    setPrimary(null);
    if (S.ok() && S.setFitter) S.setFitter(null);
    var modelKey = q.visual === 'bones' ? 'bones' : 'lines';
    // The 3D and the text are hidden while the room is sized for this question, then the new picture fades in.
    hideStageFirst().then(function () {
      if (!alive(tok)) return;
      testProgress();
      applyLayout([[C.test.label, q.q, '', null]], q.kind === 'yesno' ? 'yesno' : 'answers',
        q.kind === 'yesno' ? null : [q.right].concat(q.wrong));
      clearLine();
      var lineP = setLine(C.test.label, q.q, '', null);
      stageEl.classList.add('dim');
      return useModel(modelKey, tok).then(function (m) {
        if (!alive(tok)) return;
        S.setSpin(false);
        S.setInteraction({ mode: 'yawpitch' });   // Dec 2026 (Michael): test heads turn too and can be dragged
        var visualP;
        if (q.visual === 'bones') {
          m.reset(); m.focus(null, 0);
          S.frameTo({ push: 1, lift: 0, side: 0 }, 0);
          visualP = S.setView(PROFILE, 0);
        } else if (q.visual === 'poleline') {
          // 1.3y slide 1: head upright in profile and still -> +0.5 s -> scarlet line drawn 90 out from the head
          // (locked to the head) -> then Yes / No. Framing keeps the head and the whole line in frame.
          m.reset();
          S.setView(PROFILE, 0);
          useFit(m, 'q6-spin', spinYaws([-0.7, 0, 0.7], ['neutral']), null, { head: true, pull: true }, { x: 0.8, top: 0.7, bottom: -0.58 }, 0);
          visualP = wait(700).then(function () { return alive(tok) && m.drawPull(500); });
        } else { // planes (Q7): profile, planes fully inside
          m.reset(); m.fadePlanes(1, 0);
          S.setView(PROFILE, 0);
          frameQ7(m);
          visualP = Promise.resolve();
        }
        stageUndip();
        Promise.resolve(visualP).then(function () { if (alive(tok)) spinOn(); });
        var answersReady = q.kind === 'yesno' ? Promise.all([lineP, visualP]) : lineP;
        answersReady.then(function () { if (alive(tok)) showChoices(q, tok); });
      });
    }).catch(function (err) {
      console.warn('[mahd] 3D failed', err && err.message);
      if (alive(tok)) goError(function () { startTest(); });
    });
  }

  function showChoices(q, tok) {
    var holder, opts;
    if (q.kind === 'yesno') {
      holder = yesnoEl;
      opts = [{ text: U.yes, right: q.rightYes === true }, { text: U.no, right: q.rightYes === false }];
    } else {
      holder = answersEl;
      opts = shuffle([{ text: q.right, right: true }].concat(q.wrong.map(function (w) { return { text: w, right: false }; })));
    }
    holder.innerHTML = '';
    opts.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ans'; b.textContent = o.text; if (o.right) b.setAttribute('data-right', '1');
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (!alive(tok) || holder.getAttribute('data-locked')) return;
        holder.setAttribute('data-locked', '1');
        Array.prototype.forEach.call(holder.children, function (c) { c.disabled = true; });
        b.classList.add(o.right ? 'ok' : 'bad');
        Array.prototype.forEach.call(holder.children, function (c) { if (c !== b) c.classList.add(c.getAttribute('data-right') ? 'ok' : 'dim'); });
        onAnswer(q, o.right, holder, tok);
      });
      holder.appendChild(b);
    });
    holder.removeAttribute('data-locked');
    holder.className = (q.kind === 'yesno' ? 'yesno' : 'answers') + ' on pre';
    void holder.offsetWidth;
    holder.classList.remove('pre');
  }

  function onAnswer(q, right, holder, tok) {
    var t = state.test;
    t.correct[q.id] = !!right;
    t.idx++;
    if (t.idx >= t.queue.length) t.results = true;
    setPlace('test', t.idx);
    // book-1: mint / red tiles, a tada on a right answer (+5 stars on the first try), a buzz on a miss; then the fade.
    if (right) tada((t.round || 1) === 1 ? award('q-' + q.id, 5) : 0); else { missKey('q-' + q.id); sfx('buzz'); }
    wait(1900).then(function () {
      if (!alive(tok)) return;
      holder.classList.add('fading');
      lineWrap.classList.add('out');
      stageEl.classList.add('dim');
      lineWrap.style.transition = 'opacity 1.5s ease';
      return wait(1500);
    }).then(function () {
      lineWrap.style.transition = '';
      if (!alive(tok)) return;
      lineKey = null;
      if (t.results) showResults(); else askQuestion();
    });
  }

  function countRight() { var t = state.test, n = 0; QS.forEach(function (q) { if (t.correct[q.id]) n++; }); return n; }

  function showResults() {
    var tok = ++runTok;
    var t = state.test;
    hideAnswers();
    setProgress(1, false);
    if (S.ok() && S.setFitter) S.setFitter(null);
    var n = countRight();
    var passed = n === QS.length;
    function stage(big, small) {
      return hideStageFirst().then(function () {
        if (!alive(tok)) return;
        applyLayout([['', big, small, 'title']], 'primary');
        clearLine();
        setLine('', big, small, 'title');
        stageEl.classList.add('dim');
        return useModel('lines', tok).then(function (mm) {
          if (!alive(tok)) return;
          mm.reset(); mm.fadePlanes(1, 0); S.setInteraction({ mode: 'yawpitch' });
          S.setView(PROFILE, 0);
          frameQ7(mm);
          stageUndip();
          spinOn();
        });
      }).catch(function () {});
    }
    if (passed) {
      state.done.test = true;
      state.test = { passed: true, correct: t.correct, queue: [], idx: 0, round: t.round, results: true };
      clearPlace('test'); save(); syncProgress();
      showTakeaways();
    } else {
      var missed = QS.filter(function (q) { return !t.correct[q.id]; }).map(function (q) { return q.id; });
      stage(n + ' of ' + QS.length, C.test.retrySmall);
      setPrimary(U.tryAgain, function () {
        state.test = { correct: t.correct, queue: missed, idx: 0, round: (t.round || 1) + 1, results: false };
        setPlace('test', 0);
        askQuestion();
      }, false, { k: 'Up next \u00B7 ' + C.lessons.test.title, t: U.tryAgain, s: missed.length + (missed.length === 1 ? ' question' : ' questions') });
      wait(900).then(function () { if (alive(tok)) enablePrimary(); });
    }
  }

  /* ---------------- Dec 2026 (Michael): every chapter ends with a test and key takeaways ---------------- */
  var TAKE_SAY = 'Key takeaways. Bones of the Head: the bones of the head divide it into zones, so you always know where you are cutting. Invisible Lines: a vertical and a horizontal line are cemented to the head. When the head moves, the lines move with it. Invisible Planes: a vertical and a horizontal plane are fixed to the head, and you direct the hair 90 degrees out from them. One map: before the first cut, you have a reference. The bones of the head, the invisible lines and the invisible planes work as one map.';
  function showTakeaways() {
    runTok++;
    if (S.ok()) { S.setSpin(false); S.setInteraction({ mode: 'none' }); }
    hush();
    if (!screens.take) { showReward(); return; }
    paintPeek($('tk-next'), { k: 'Up next', t: 'Chapter 1 \u00B7 Complete' });
    $('tk-next').onclick = function (e) { e.stopPropagation(); hush(); showReward(); };
    $('tk-say').onclick = function (e) { e.stopPropagation(); if (mahdMuted()) { mahdSetMuted(false); paintSay(); } speak(TAKE_SAY); };
    showScreen('take');
    setTimeout(function () { if (current.screen === 'take') speak(TAKE_SAY); }, 900);
  }

  /* ---------------- book-1: reward card ---------------- */
  function showReward() {
    runTok++;
    if (S.ok()) { S.setSpin(false); S.setInteraction({ mode: 'none' }); }
    hush();
    setTimeout(function () { if (current.screen === 'reward') speak(C.test.passBig + ' ' + C.test.passSmall); }, 1700);
    $('rw-big').textContent = C.test.passBig;
    $('rw-small').textContent = C.test.passSmall;
    $('rw-stars').textContent = '\u2605 ' + starTotal() + ' / ' + MAX;
    $('rw-first').textContent = firstTry() + ' / ' + QN + ' first try';
    $('rw-wallet').onclick = function (e) { e.stopPropagation(); if (opts.toWallet) opts.toWallet(); };
    $('rw-path').onclick = function (e) { e.stopPropagation(); goPath(); };
    $('rw-say').onclick = function (e) { e.stopPropagation(); if (mahdMuted()) { mahdSetMuted(false); paintSay(); } speak(C.test.passBig + ' ' + C.test.passSmall); };
    $('rw-next').onclick = function (e) { e.stopPropagation(); if (opts.openNext) opts.openNext(); };
    showScreen('reward');
    setTimeout(function () { if (current.screen === 'reward') { sfx('tada'); $('scr-reward').classList.add('stamped'); } }, 450);
  }

  /* ---------------- QA hooks (not visible UI) ---------------- */
  window.__mahd = {
    build: BUILD,
    state: function () { return JSON.parse(JSON.stringify(state)); },
    where: function () { return { screen: current.screen, id: current.id, step: current.step, line: lineBig.textContent, label: lineLabel.textContent, small: lineSmall.textContent }; },
    stage: S,
    layout: function () { return layoutInfo; },
    perf: function () { return S.perf(); }
  };

  /* ---------------- boot ---------------- */
  // book-1: the chapter opens straight on its path, like the other chapters' first card
  state.welcomed = true; save();
  goPath();
};

