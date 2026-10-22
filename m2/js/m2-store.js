/* Module 2 save: localStorage "mahd.m2.v1" only (Streak spec s10). Never reads or writes mahd.ch1.v1. */
(function () {
  var C = window.M2_CONFIG, KEY = C.storeKey;
  function defaults() {
    return { v: 1, done: {}, at21: null, replay21: null, at22: null, replay22: null, at23: null, replay23: null,
      kc21: null, kc22: null, kc23: null, scores: {}, ticks: {}, practice: [], obs23: null, exp23: null };
  }
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    if (!s || typeof s !== 'object' || s.v !== 1) s = defaults();
    var d = defaults();
    Object.keys(d).forEach(function (k) { if (s[k] === undefined) s[k] = d[k]; });
    return s;
  }
  // ?reset=1 clears Module 2's own key only (Chapter 1's mahd.ch1.v1 is never touched).
  try {
    var q = new URLSearchParams(location.search);
    if (q.get(C.resetParam) === '1') {
      localStorage.removeItem(KEY);
      q.delete(C.resetParam);
      var qs = q.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    }
  } catch (e) {}
  var state = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  // Phone-local date, never toISOString (Streak s4).
  function today() {
    var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function addPractice() { var t = today(); if (state.practice.indexOf(t) < 0) state.practice.push(t); }
  function slot(lesson) { return lesson.replace('.', ''); }           // '2.1' -> '21'
  function isReplay(lesson) { return !!state.done[lesson]; }
  function placeKey(lesson) { return (isReplay(lesson) ? 'replay' : 'at') + slot(lesson); }
  window.M2Store = {
    get state() { return state; },
    save: save, today: today,
    practiceCount: function () { return state.practice.length; },
    doneCount: function () { return ['2.1', '2.2', '2.3'].filter(function (l) { return state.done[l]; }).length; },
    place: function (lesson) { return state[placeKey(lesson)]; },
    setPlace: function (lesson, screen) { state[placeKey(lesson)] = { id: lesson, screen: screen }; save(); },
    clearPlace: function (lesson) { state[placeKey(lesson)] = null; save(); },
    // a new run of a lesson: clear its check and ticks (Streak s6/s7)
    newRun: function (lesson) {
      var k = slot(lesson);
      state['kc' + k] = null;
      if (lesson === '2.2') state.ticks['2.2'] = [false, false, false, false, false, false];
      if (lesson === '2.3') { state.obs23 = null; state.exp23 = null; }
      state['reach' + k] = -1;
      save();
    },
    kc: function (lesson) {
      var k = 'kc' + slot(lesson);
      if (!state[k]) state[k] = { attempt: 1, idx: 0, first: {}, struck: {}, right: {}, shown: {}, results: false };
      return state[k];
    },
    // m2-b: Retake = a new attempt at Q1 (Streak s5/s10: attempt + 1, first-try marks and struck answers cleared)
    retake: function (lesson) {
      var k = 'kc' + slot(lesson), at = (state[k] ? state[k].attempt : 0) + 1;
      state[k] = { attempt: at, idx: 0, first: {}, struck: {}, right: {}, shown: {}, results: false }; save();
    },
    // a finished attempt of an already-completed lesson updates last / best (Streak s5 "Replays and retakes")
    attemptDone: function (lesson, of) {
      if (!state.done[lesson]) return;
      var kc = this.kc(lesson), last = 0; for (var i = 0; i < of; i++) if (kc.first[i] === true) last++;
      var prev = state.scores[lesson]; state.scores[lesson] = { of: of, last: last, best: prev ? Math.max(prev.best, last) : last }; save();
    },
    complete: function (lesson, of) {   // saved BEFORE the complete screen shows (Streak s5)
      var kc = this.kc(lesson), last = 0;
      for (var i = 0; i < of; i++) if (kc.first[i] === true) last++;
      var prev = state.scores[lesson];
      state.scores[lesson] = { of: of, last: last, best: prev ? Math.max(prev.best, last) : last };
      state.done[lesson] = true;
      state['at' + slot(lesson)] = null; state['replay' + slot(lesson)] = null;
      addPractice();
      save();
    }
  };
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });
})();
