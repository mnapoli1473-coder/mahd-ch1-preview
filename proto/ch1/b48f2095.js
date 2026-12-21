/* MAhD learning app: shared 3D stage.
 * One WebGLRenderer for the whole app, models loaded once and cached, render on demand.
 * 3D code paths are reused from the LOCKED prototypes (read from copies only):
 *   - Bones zones: section-1-1-bones-of-the-head.html (build 1.1z2): UV texture-colour zone detection.
 *   - Lines/planes: section-1-3-floor-vs-head.html (build 1.3y) + neck8n: CPU neck morph, SkullPivot,
 *     scarlet pull from the occipital, floor capture, teach overlay (soft vertical, yellow 90, 45 label).
 */
(function () {
  'use strict';
  try { window.createImageBitmap = undefined; } catch (e) {} // prototypes: force <img> texture path

  var DEG = Math.PI / 180;
  var Stage = {};
  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  Stage.reducedMotion = reduced;

  var renderer = null, scene = null, camera = null, hostEl = null, canvas = null;
  var headGroup = null;          // rotated for views + stylist drag
  var models = {};               // key -> model api
  var loadPromises = {};
  var currentKey = null;
  var rafId = 0, running = false, dirty = true, hidden = false;
  var anims = [];                // {update(now) -> true while running}
  var spin = false, spinSpeed = 0.6; // rad/s (1.1z2: 0.01 rad/frame at 60 fps)
  // ch1-e: optional pause-while-dragging (1.2 spin screens). The spin eases in from 0 to spinSpeed over SPIN_RAMP_MS when
  // it starts, and again when it picks up after a drag (SPIN_RESUME_MS after the finger lifts). 1.1 keeps its own rule
  // (the first touch stops the spin for good), so 1.1 is unchanged.
  var SPIN_RAMP_MS = 700;
  var spinOpts = { resumeMs: 0 }, spinT0 = 0, spinResumeAt = 0;
  var interaction = { mode: 'none', onTap: null, onFirstTouch: null };
  var drag = null;
  var frame = { dist: 30, targetY: 0, push: 1, lift: 0, side: 0 };
  var frameTween = null;
  var sizeW = 0, sizeH = 0;
  var lightRigs = {};
  var errorHandler = null;
  var perf = { last: 0, times: [], max: 600 };
  var htmlLabels = [];           // 3D-anchored labels drawn as HTML (>= 16 px, high contrast)
  var labelLayer = null;
  var fitter = null;             // optional: recompute the framing after a resize

  function now() { return performance.now(); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOutCubic(t) { var u = 1 - clamp(t, 0, 1); return 1 - u * u * u; }
  function normAngle(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

  /* ---------------- renderer ---------------- */
  Stage.init = function (el, onError) {
    if (renderer) return true;
    hostEl = el; errorHandler = onError || null;
    if (/[?&]nogl=1/.test(location.search)) return false; // QA hook: simulate WebGL failure
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      if (!renderer.getContext()) throw new Error('no context');
    } catch (e) {
      console.warn('[mahd] WebGL unavailable', e && e.message);
      renderer = null;
      return false;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 1);
    canvas = renderer.domElement;
    canvas.className = 'stage-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    hostEl.insertBefore(canvas, hostEl.firstChild);
    // ch1-f: a long press on the head must not open the browser's own menu (Save / Copy image) and break the drag
    var noMenu = function (e) { e.preventDefault(); };
    canvas.addEventListener('contextmenu', noMenu);
    hostEl.addEventListener('contextmenu', noMenu);
    labelLayer = document.createElement('div');
    labelLayer.className = 'stage-labels';
    hostEl.appendChild(labelLayer);
    canvas.addEventListener('webglcontextlost', function (ev) {
      ev.preventDefault(); stop();
      if (errorHandler) errorHandler('contextlost');
    }, false);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    camera = new THREE.PerspectiveCamera(32, 1, 0.1, 2000);
    scene.add(camera);
    headGroup = new THREE.Group();
    headGroup.name = 'HeadGroup';
    scene.add(headGroup);

    // Camera-relative light rigs (match each prototype's look from its own camera).
    lightRigs.bones = makeRig(0.75, [[2, 3, 4, 0.75], [-2, -1, -3, 0.3]]);          // 1.1z2
    // ch1-d: the 1.3y rig (amb 0.78 + key 0.7 on a near-white lilac skin) clipped 42-60% of head pixels to pure white.
    // The lines head now uses the bones rig and a matte grey skin (set in setupLines), so it reads as a shaded form.
    lightRigs.lines = makeRig(0.62, [[2, 3, 4, 0.7], [-3, 1, -2, 0.22]]);
    ['pvblue', 'pvgreen', 'phyellow'].forEach(function (k) { lightRigs[k] = makeRig(0.62, [[2, 3, 4, 0.7], [-3, 1, -2, 0.22]]); });   // ch1-i: same rig as the lines head

    resize();
    if (window.ResizeObserver) new ResizeObserver(function () { resize(); }).observe(hostEl);
    else window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', function () {
      hidden = document.hidden;
      if (hidden) stop(); else { perf.last = 0; kick(); }
    });
    bindPointer();
    console.info('[mahd] renderer ready, dpr', renderer.getPixelRatio());
    return true;
  };
  Stage.ok = function () { return !!renderer; };

  function makeRig(amb, dirs) {
    var g = new THREE.Group();
    g.add(new THREE.AmbientLight(0xffffff, amb));
    dirs.forEach(function (d) {
      var l = new THREE.DirectionalLight(0xffffff, d[3]);
      l.position.set(d[0], d[1], d[2]);
      g.add(l);
    });
    g.visible = false;
    camera.add(g);
    return g;
  }

  function resize() {
    if (!renderer || !hostEl) return;
    var r = hostEl.getBoundingClientRect();
    var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w === sizeW && h === sizeH) return;
    sizeW = w; sizeH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    Object.keys(models).forEach(function (k) { models[k].fit(); });
    if (currentKey && models[currentKey]) frame.dist = models[currentKey].homeDist;
    applyFrame();
    if (fitter) { try { var fv = fitter(); if (fv) Stage.frameTo(fv, 0); } catch (e) { console.error(e); } }
    dirty = true; kick();
  }
  Stage.resize = resize;
  // fn() -> {push, lift, side}: re-run after every resize so the framing stays right for the new stage size.
  Stage.setFitter = function (fn) { fitter = fn || null; };

  /* ---------------- 3D-anchored HTML labels ---------------- */
  // spec: { text, alpha() -> 0..1, to() -> world Vector3 (line end / badge), from() -> world Vector3 or null, gap px }
  // The label sits beyond `to`, continuing the from->to direction on screen, with clear space; kept inside the stage.
  Stage.addHtmlLabel = function (spec) {
    var el = document.createElement('span');
    el.className = 'stage-label';
    el.textContent = spec.text;
    spec.el = el;
    if (labelLayer) labelLayer.appendChild(el);
    htmlLabels.push(spec);
    return spec;
  };
  var _lv = null, _lv2 = null;
  function projectCss(v, rect) {
    var p = v.clone().project(camera);
    return { x: (p.x + 1) / 2 * rect.width, y: (1 - p.y) / 2 * rect.height, z: p.z };
  }
  function updateHtmlLabels() {
    if (!htmlLabels.length || !labelLayer || !hostEl) return;
    var rect = { width: sizeW, height: sizeH };
    for (var i = 0; i < htmlLabels.length; i++) {
      var L = htmlLabels[i];
      var a = 0;
      try { a = L.alpha(); } catch (e) { a = 0; }
      if (!(a > 0.01)) { if (L.el.style.opacity !== '0') L.el.style.opacity = '0'; continue; }
      var to = projectCss(L.to(), rect);
      var x = to.x, y = to.y;
      var w = L.el.offsetWidth || 44, h = L.el.offsetHeight || 26;
      if (L.from) {
        var fr = projectCss(L.from(), rect);
        var dx = to.x - fr.x, dy = to.y - fr.y, dl = Math.sqrt(dx * dx + dy * dy) || 1;
        dx /= dl; dy /= dl;
        // distance from the box centre to its edge along (dx, dy), plus the gap
        var reach = Math.min(Math.abs(dx) > 1e-3 ? (w / 2) / Math.abs(dx) : 1e9, Math.abs(dy) > 1e-3 ? (h / 2) / Math.abs(dy) : 1e9);
        x += dx * (reach + (L.gap || 10)); y += dy * (reach + (L.gap || 10));
      }
      // ch1-e (opt-in, spec.edge): when the spot past the line end would come within spec.edge px of the screen side,
      // the tag sits just above the line end instead, so it never needs clamping into the line or the edge.
      if (L.edge && (x - w / 2 < L.edge || x + w / 2 > rect.width - L.edge)) {
        x = clamp(to.x, w / 2 + L.edge, rect.width - w / 2 - L.edge);
        y = to.y - h / 2 - (L.gap || 10);
      }
      x = clamp(x, w / 2 + (L.edge || 6), rect.width - w / 2 - (L.edge || 6));
      y = clamp(y, h / 2 + 4, rect.height - h / 2 - 4);
      L.el.style.transform = 'translate(' + (x - w / 2).toFixed(1) + 'px,' + (y - h / 2).toFixed(1) + 'px)';
      L.el.style.opacity = a.toFixed(3);
    }
  }
  Stage.labelBoxes = function () {
    return htmlLabels.map(function (L) { var r = L.el.getBoundingClientRect(); return { text: L.text, op: +L.el.style.opacity || 0, x: r.left, y: r.top, w: r.width, h: r.height, fs: parseFloat(getComputedStyle(L.el).fontSize) }; });
  };

  /* ---------------- loop (on demand) ---------------- */
  function kick() {
    if (!renderer || hidden || rafId) return;
    rafId = requestAnimationFrame(loop);
  }
  Stage.kick = function () { dirty = true; kick(); };
  function stop() { if (rafId) cancelAnimationFrame(rafId); rafId = 0; running = false; }

  function loop(t) {
    rafId = 0;
    if (hidden || !renderer) return;
    if (perf.last) {
      var dt = t - perf.last;
      if (dt < 250) { perf.times.push(dt); if (perf.times.length > perf.max) perf.times.shift(); }
    }
    var active = false;
    for (var i = anims.length - 1; i >= 0; i--) {
      var a = anims[i];
      var still = false;
      try { still = a.update(t); } catch (e) { console.error(e); still = false; }
      if (still) active = true; else anims.splice(i, 1);
    }
    if (spin && headGroup) {
      var step = perf.last ? Math.min(0.05, (t - perf.last) / 1000) : 1 / 60;
      if (drag) { spinResumeAt = 0; }                 // paused while the finger is on the head
      else if (spinResumeAt && t >= spinResumeAt) { spinT0 = t; spinResumeAt = 0; }
      if (!drag && !spinResumeAt) {
        var ramp = spinT0 ? easeInOutCubic(clamp((t - spinT0) / SPIN_RAMP_MS, 0, 1)) : 1;
        headGroup.rotation.y = normAngle(headGroup.rotation.y + spinSpeed * ramp * step);
      }
      active = true;
    }
    if (frameTween) { if (stepFrameTween(t)) active = true; }
    if (drag) active = true;
    if (active || dirty) {
      if (trio) renderTrio(); else { renderer.render(scene, camera); updateHtmlLabels(); }
      dirty = false;
    }
    if (active) { perf.last = t; rafId = requestAnimationFrame(loop); running = true; }
    else { perf.last = 0; running = false; }
  }


  /* ---------------- Dec 2026 (Michael): three heads side by side (1.3 recap card) ----------------
   * One canvas, three panels: each panel shows one model (or one look of the lines head), framed by its own camera
   * around a rotation-proof sphere, all turning together with the head group. */
  var trio = null;
  function visibleBox(root, only) {
    var box = new THREE.Box3(), tmp = new THREE.Box3();
    (only || [root]).forEach(function (o) {
      o.traverse(function (m) {
        if (!m.isMesh) return;
        for (var p = m; p; p = p.parent) { if (p.visible === false) return; if (p === root) break; }
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); box.union(tmp);
      });
    });
    return box;
  }
  Stage.setTrio = function (panels) {
    if (!renderer) return;
    if (!panels) {
      if (!trio) return;
      trio = null;
      renderer.setScissorTest(false); renderer.setViewport(0, 0, sizeW, sizeH);
      camera.aspect = sizeW / sizeH; camera.updateProjectionMatrix();
      if (currentKey) Stage.show(currentKey);
      return;
    }
    var rx = headGroup.rotation.x, ry = headGroup.rotation.y;
    headGroup.rotation.set(0, 0, 0); scene.updateMatrixWorld(true);
    trio = panels.map(function (p) {
      var m = models[p.key]; if (!m) return null;
      Object.keys(models).forEach(function (k) { models[k].root.visible = (k === p.key); });
      if (m.trioLook) m.trioLook(p.look);
      scene.updateMatrixWorld(true);
      var only = m.refs && m.refs.skinMeshes && m.refs.skinMeshes.length ? m.refs.skinMeshes : null;
      var box = visibleBox(m.root, only), sph = box.getBoundingSphere(new THREE.Sphere());
      return { key: p.key, look: p.look, label: p.label, c: sph.center.clone(), r: sph.radius * (p.scale || 1) };
    }).filter(Boolean);
    headGroup.rotation.set(rx, ry, 0);
    Stage.kick();
  };
  Stage.trioPanels = function () { return trio ? trio.length : 0; };
  function renderTrio() {
    var w = sizeW, h = sizeH, n = trio.length, pw = w / n, fov = camera.fov * DEG, a = pw / h;
    var savePos = camera.position.clone(), saveQ = camera.quaternion.clone(), saveAspect = camera.aspect;
    headGroup.updateMatrixWorld(true);
    camera.aspect = a; camera.updateProjectionMatrix();
    var hf = 2 * Math.atan(Math.tan(fov / 2) * a), half = Math.min(fov, hf) / 2;
    renderer.setScissorTest(true);
    for (var i = 0; i < n; i++) {
      var p = trio[i], m = models[p.key];
      Object.keys(models).forEach(function (k) { models[k].root.visible = (k === p.key); });
      Object.keys(lightRigs).forEach(function (k) { lightRigs[k].visible = (k === p.key); });
      if (m && m.trioLook) m.trioLook(p.look);
      var d = p.r / Math.sin(half) * 0.8,   /* Dec 2026 (Michael): the three heads 30% bigger (was 1.04) */ c = p.c.clone().applyMatrix4(headGroup.matrixWorld);
      camera.position.set(c.x, c.y + d * 0.06, c.z + d); camera.lookAt(c); camera.updateMatrixWorld(true);
      renderer.setViewport(i * pw, 0, pw, h); renderer.setScissor(i * pw, 0, pw, h);
      renderer.render(scene, camera);
    }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
    camera.aspect = saveAspect; camera.updateProjectionMatrix(); camera.position.copy(savePos); camera.quaternion.copy(saveQ); camera.updateMatrixWorld(true);
  }
  function addAnim(update) { anims.push({ update: update }); kick(); }
  Stage.addAnim = addAnim;
  Stage.cancelAnims = function () { anims.length = 0; };
  Stage.perf = function () {
    var a = perf.times.slice().sort(function (x, y) { return x - y; });
    if (!a.length) return { frames: 0 };
    var sum = a.reduce(function (s, v) { return s + v; }, 0);
    return {
      frames: a.length,
      avgMs: +(sum / a.length).toFixed(2),
      p95Ms: +a[Math.floor(a.length * 0.95)].toFixed(2),
      maxMs: +a[a.length - 1].toFixed(2),
      over33: a.filter(function (v) { return v > 33.4; }).length
    };
  };
  Stage.frameState = function () { return { dist: frame.dist, push: frame.push, lift: frame.lift, side: frame.side, tween: !!frameTween }; };
  Stage.resetPerf = function () { perf.times = []; };
  Stage.isRunning = function () { return running || !!rafId; };

  /* ---------------- camera framing ---------------- */
  function applyFrame() {
    if (!camera) return;
    var d = frame.dist * frame.push;
    // side: slide the view sideways by a fraction of the visible width (+ = head sits further left).
    var sx = frame.side * 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect;
    camera.position.set(sx, frame.targetY + d * 0.06 + frame.lift, d);
    camera.lookAt(sx, frame.targetY + frame.lift, 0);
  }
  function stepFrameTween(t) {
    var ft = frameTween;
    var u = ft.dur <= 0 ? 1 : clamp((t - ft.t0) / ft.dur, 0, 1);
    var k = ft.ease(u);
    frame.push = ft.from.push + (ft.to.push - ft.from.push) * k;
    frame.lift = ft.from.lift + (ft.to.lift - ft.from.lift) * k;
    frame.side = ft.from.side + (ft.to.side - ft.from.side) * k;
    applyFrame();
    if (u >= 1) { frameTween = null; return false; }
    return true;
  }
  // push: 1 = model home distance (<1 = closer). lift: shift the view up (+) in world units.
  Stage.frameTo = function (opts, dur, linear) {
    var to = { push: opts.push != null ? opts.push : frame.push, lift: opts.lift != null ? opts.lift : frame.lift,
      side: opts.side != null ? opts.side : frame.side };
    if (reduced || !dur) { frame.push = to.push; frame.lift = to.lift; frame.side = to.side; frameTween = null; applyFrame(); Stage.kick(); return; }
    frameTween = { t0: now(), dur: dur, from: { push: frame.push, lift: frame.lift, side: frame.side }, to: to,
      ease: linear ? function (u) { return u; } : easeInOutCubic };
    kick();
  };

  /* ---------------- views (rotate the head group, camera stays put) ---------------- */
  var viewTweenToken = 0;
  Stage.setView = function (v, dur) {
    if (!headGroup) return Promise.resolve();
    var token = ++viewTweenToken;
    var fromY = headGroup.rotation.y, fromX = headGroup.rotation.x;
    var toY = fromY + normAngle(v.yaw - fromY), toX = v.pitch || 0;
    if (reduced || !dur) {
      headGroup.rotation.set(toX, normAngle(toY), 0);
      Stage.kick();
      return Promise.resolve();
    }
    return new Promise(function (resolve) {
      var t0 = now();
      addAnim(function (t) {
        if (token !== viewTweenToken) { resolve(); return false; }
        var u = clamp((t - t0) / dur, 0, 1), k = easeInOutCubic(u);
        headGroup.rotation.y = fromY + (toY - fromY) * k;
        headGroup.rotation.x = fromX + (toX - fromX) * k;
        if (u >= 1) { headGroup.rotation.y = normAngle(headGroup.rotation.y); resolve(); return false; }
        return true;
      });
    });
  };
  Stage.getView = function () { return headGroup ? { yaw: headGroup.rotation.y, pitch: headGroup.rotation.x } : null; };
  Stage.cancelView = function () { viewTweenToken++; };

  // opts.resumeMs (ch1-e, 1.2): pause while the stylist drags, pick up again this long after the finger lifts.
  Stage.setSpin = function (on, opts) {
    var was = spin;
    spin = !!on && !reduced;
    spinOpts = { resumeMs: (opts && opts.resumeMs) || 0, ramp: !!(opts && opts.ramp) };
    spinSpeed = (opts && opts.speed) || 0.6;   // Dec 2026: a screen may ask for its own speed (1.1 intro: medium)
    spinResumeAt = 0;
    if (spin && !was) spinT0 = spinOpts.ramp ? now() : 0;
    if (spin) viewTweenToken++;
    kick();
  };
  Stage.isSpinning = function () { return spin; };
  // true while the spin is on but held (finger down, or waiting to pick up after a drag)
  Stage.spinPaused = function () { return spin && (!!drag || !!spinResumeAt); };

  /* ---------------- pointer: drag rotates, still tap = tap ---------------- */
  Stage.setInteraction = function (opts) {
    interaction = { mode: (opts && opts.mode) || 'none', onTap: opts && opts.onTap || null,
      onFirstTouch: opts && opts.onFirstTouch || null, onFlex: opts && opts.onFlex || null, onDown: opts && opts.onDown || null };
    if (canvas) canvas.style.cursor = interaction.mode === 'none' ? 'default' : 'grab';
  };
  function bindPointer() {
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (e) {
      if (interaction.mode === 'flex' && interaction.onDown) interaction.onDown();   // ch1-h: finger down holds a scripted move at once
      if (interaction.onFirstTouch) { var f = interaction.onFirstTouch; interaction.onFirstTouch = null; f(); }
      if (interaction.mode === 'none' && !interaction.onTap) return;
      viewTweenToken++; // the stylist takes over from any easing
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      kick();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(e.clientX - drag.x0) > 6 || Math.abs(e.clientY - drag.y0) > 6) drag.moved = true;
      if (drag.moved && interaction.mode === 'flex') {
        // ch1-g: sideways swipe only flexes the head Down (left) and Up (right); never yaw, pitch or camera
        if (interaction.onFlex) interaction.onFlex(dx);
      } else if (drag.moved && interaction.mode !== 'none') {
        headGroup.rotation.y = normAngle(headGroup.rotation.y + dx * 0.008);
        if (interaction.mode === 'yawpitch') {
          headGroup.rotation.x = clamp(headGroup.rotation.x + dy * 0.006, -0.7, 0.7);
        }
      }
      drag.x = e.clientX; drag.y = e.clientY;
    });
    function end(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var wasTap = !drag.moved && e.type === 'pointerup';
      drag = null;
      if (spin && spinOpts.resumeMs) spinResumeAt = now() + spinOpts.resumeMs;
      if (wasTap && interaction.onTap) interaction.onTap(e.clientX, e.clientY);
      Stage.kick();
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  /* ---------------- model loading (once, cached) ---------------- */
  function b64ToArrayBuffer(b64) {
    var bin = atob(b64), len = bin.length, bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
  function getGlbBytes(key, url) {
    var inl = window.__MAHD_GLB && window.__MAHD_GLB[key];
    if (inl) {
      return new Promise(function (res, rej) {
        try { res(b64ToArrayBuffer(inl)); } catch (e) { rej(e); }
      });
    }
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); });
  }
  var MODEL_URLS = { bones: 'assets/models/Bones_of_the_Head.glb?v=p2f-12202057', lines: 'assets/models/head.glb?v=p2f-12202057',  /* MAhD Book: same files, uploaded to the canvas */
    // ch1-i (Michael round 3, 1.3): the three plane heads, byte-identical to his files (verified by sha256 in tools/build_dist.py)
    pvblue: 'assets/models/Plane_Head_Vertical_Blue.glb?v=p2f-12202057', pvgreen: 'assets/models/Plane_Head_Vertical_Green.glb?v=p2f-12202057',
    phyellow: 'assets/models/Plane_Head_Horizontal_Yellow.glb?v=p2f-12202057' };
  var PLANE_HEAD_KEYS = { pvblue: 1, pvgreen: 1, phyellow: 1 };

  Stage.load = function (key) {
    if (!renderer) return Promise.reject(new Error('no-webgl'));
    if (models[key]) return Promise.resolve(models[key]);
    if (loadPromises[key]) return loadPromises[key];
    var p = getGlbBytes(key, MODEL_URLS[key]).then(function (buf) {
      return new Promise(function (resolve, reject) {
        var loader = new THREE.GLTFLoader();
        loader.parse(buf, '', function (gltf) {
          var setup = key === 'bones' ? setupBones : PLANE_HEAD_KEYS[key] ? function (g) { return setupPlaneHead(g, key); } : setupLines;
          Promise.resolve(setup(gltf)).then(function (m) {
            m.root.visible = false;
            models[key] = m;
            resolve(m);
          }, reject);
        }, function (err) { reject(err || new Error('parse')); });
      });
    });
    loadPromises[key] = p;
    p.catch(function () { delete loadPromises[key]; });
    return p;
  };
  Stage.model = function (key) { return models[key] || null; };

  Stage.show = function (key) {
    if (!renderer || !models[key]) return;
    Object.keys(models).forEach(function (k) { models[k].root.visible = (k === key); });
    Object.keys(lightRigs).forEach(function (k) { lightRigs[k].visible = (k === key); });
    currentKey = key;
    frame.dist = models[key].homeDist;
    frame.targetY = models[key].homeY || 0;
    frame.push = 1; frame.lift = 0; frame.side = 0; frameTween = null;
    applyFrame();
    Stage.kick();
  };
  Stage.current = function () { return currentKey; };
  // ch1-j: a grey stage background for one screen (1.3 screen 6); null = pure black again. Called while the stage is faded out.
  Stage.setBackground = function (hex) {
    if (!scene) return;
    // Dec 2026: 'clear' = see-through stage (the 3D sits on the blue intro card behind it)
    if (hex === 'clear') { scene.background = null; if (renderer) renderer.setClearColor(0x000000, 0); var el0 = hostEl || document.getElementById('stage'); if (el0) el0.classList.remove('greybg'); bgHex = hex; Stage.kick(); return; }
    if (renderer) renderer.setClearColor(0x000000, 1);
    scene.background = new THREE.Color(hex == null ? 0x000000 : hex);
    var el = hostEl || document.getElementById('stage'); if (el) el.classList.toggle('greybg', hex != null);
    bgHex = hex; Stage.kick();
  };
  var bgHex = null;
  Stage.background = function () { return bgHex; };
  Stage.renderNow = function () { if (renderer) { renderer.render(scene, camera); } };

  function fitDistance(height, width, fill) {
    var vfov = camera.fov * DEG;
    var aspect = camera.aspect || 0.9;
    var dh = (height / 2) / Math.tan(vfov / 2) / fill;
    var hf = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    var dw = (width / 2) / Math.tan(hf / 2) / fill;
    return Math.max(dh, dw);
  }

  /* =================================================================
   * BONES (1.1): six-zone head. Zone detection = 1.1z2 approach.
   * ================================================================= */
  var ZONES = [
    { id: 'frontal', idx: 1, color: 0x53D831 },
    { id: 'top', idx: 2, color: 0xF88E15 },
    { id: 'crown', idx: 3, color: 0x388EFE },
    { id: 'occipital', idx: 4, color: 0xE42919 },
    { id: 'nape', idx: 5, color: 0xF8FF16 },
    { id: 'parietal', idx: 6, color: 0x9300FE }
  ];
  function hexToRgb(c) { return { r: (c >> 16) & 255, g: (c >> 8) & 255, b: c & 255 }; }

  function setupBones(gltf) {
    var model = gltf.scene;
    var root = new THREE.Group(); root.name = 'BonesRoot';
    root.add(model);
    headGroup.add(root);
    var box = new THREE.Box3().setFromObject(model);
    var center = box.getCenter(new THREE.Vector3());
    var size = box.getSize(new THREE.Vector3());
    model.position.sub(center);
    model.updateMatrixWorld(true);

    var scalpMesh = null, meshes = [];
    model.traverse(function (child) {
      if (!child.isMesh || !child.material) return;
      meshes.push(child);
      if (child.material.map) { if (!scalpMesh) scalpMesh = child; return; }
      var c = child.material.color;
      var sum = c ? (c.r + c.g + c.b) : 3;
      if (sum >= 0.6) { // not the eyes: matte medium gray skin (1.1z2)
        child.material.color.setHex(0x808080);
        child.material.roughness = 1.0;
        child.material.metalness = 0.0;
        child.material.needsUpdate = true;
      }
    });
    if (!scalpMesh) throw new Error('bones: no zone mesh');

    // Immutable snapshot of the original zone texture (1.1z2 rule).
    var img = scalpMesh.material.map.image;
    var tw = img.width, th = img.height;
    var tc = document.createElement('canvas'); tc.width = tw; tc.height = th;
    var tctx = tc.getContext('2d');
    tctx.drawImage(img, 0, 0);
    var orig = tctx.getImageData(0, 0, tw, th).data;

    // Zone-id map (one value per texel), classified once from the original (nearest colour, 1.1z2 thresholds).
    var targets = ZONES.map(function (z) { return { idx: z.idx, rgb: hexToRgb(z.color) }; });
    var zc = document.createElement('canvas'); zc.width = tw; zc.height = th;
    var zctx = zc.getContext('2d');
    var zdata = zctx.createImageData(tw, th);
    var zids = new Uint8Array(tw * th);
    for (var i = 0, p = 0; i < orig.length; i += 4, p++) {
      var r = orig[i], g = orig[i + 1], b = orig[i + 2];
      var id = 0;
      if (!(r > 245 && g > 245 && b > 245)) {
        var best = 0, bd = Infinity;
        for (var k = 0; k < targets.length; k++) {
          var t = targets[k].rgb;
          var d = (r - t.r) * (r - t.r) + (g - t.g) * (g - t.g) + (b - t.b) * (b - t.b);
          if (d < bd) { bd = d; best = targets[k].idx; }
        }
        if (bd < 9000) id = best;
      }
      zids[p] = id;
      zdata.data[i] = id * 32; zdata.data[i + 1] = 0; zdata.data[i + 2] = 0; zdata.data[i + 3] = 255;
    }
    zctx.putImageData(zdata, 0, 0);
    var zoneTex = new THREE.CanvasTexture(zc);
    zoneTex.flipY = false;
    zoneTex.magFilter = THREE.NearestFilter;
    zoneTex.minFilter = THREE.NearestFilter;
    zoneTex.generateMipmaps = false;

    // Shader patch: dim the other zones toward the skin gray; lift the focus zone. Baked colours untouched.
    var uniforms = { zoneMap: { value: zoneTex }, uFocus: { value: 0 }, uDim: { value: 0 }, uLift: { value: 0 },
      uPulseId: { value: 0 }, uPulse: { value: 0 } };
    var mat = scalpMesh.material;
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.zoneMap = uniforms.zoneMap;
      shader.uniforms.uFocus = uniforms.uFocus;
      shader.uniforms.uDim = uniforms.uDim;
      shader.uniforms.uLift = uniforms.uLift;
      shader.uniforms.uPulseId = uniforms.uPulseId;
      shader.uniforms.uPulse = uniforms.uPulse;
      shader.fragmentShader = 'uniform sampler2D zoneMap;\nuniform float uFocus;\nuniform float uDim;\nuniform float uLift;\nuniform float uPulseId;\nuniform float uPulse;\n' +
        shader.fragmentShader.replace('#include <map_fragment>', [
          '#include <map_fragment>',
          '#ifdef USE_MAP',
          '  float zid = floor(texture2D(zoneMap, vUv).r * 255.0 / 32.0 + 0.5);',
          '  if (zid > 0.5) {',
          '    if (abs(zid - uFocus) < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), uLift);',
          '    else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.502), uDim);',
          '    if (abs(zid - uPulseId) < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.502), uPulse);',
          '  }',
          '#endif'
        ].join('\n'));
    };
    mat.needsUpdate = true;

    // Zone centres from the real vertices (classified by UV), pushed along the mean normal.
    var geo = scalpMesh.geometry, pos = geo.attributes.position, uv = geo.attributes.uv, nrm = geo.attributes.normal;
    var acc = {};
    ZONES.forEach(function (z) { acc[z.idx] = { p: new THREE.Vector3(), n: new THREE.Vector3(), c: 0 }; });
    var v = new THREE.Vector3(), nn = new THREE.Vector3(), accPL = { p: new THREE.Vector3(), n: new THREE.Vector3(), c: 0 };
    scalpMesh.updateMatrixWorld(true);
    var toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(scalpMesh.matrixWorld);
    var nMat = new THREE.Matrix3().getNormalMatrix(toRoot);
    for (var vi = 0; vi < pos.count; vi++) {
      var ux = Math.min(tw - 1, Math.max(0, Math.floor(uv.getX(vi) * tw)));
      var uy = Math.min(th - 1, Math.max(0, Math.floor(uv.getY(vi) * th)));
      var zid = zids[uy * tw + ux];
      if (!zid) continue;
      v.fromBufferAttribute(pos, vi).applyMatrix4(toRoot);
      nn.fromBufferAttribute(nrm, vi).applyMatrix3(nMat).normalize();
      if (zid === 6 && v.x < 0) { accPL.p.add(v); accPL.n.add(nn); accPL.c++; continue; } // parietal: +X side is the main one; the -X side is kept apart (Dec 2026: a second name tag)
      acc[zid].p.add(v); acc[zid].n.add(nn); acc[zid].c++;
    }
    var zoneInfo = {};
    ZONES.forEach(function (z) {
      var a = acc[z.idx];
      if (!a.c) return;
      var c = a.p.multiplyScalar(1 / a.c), n = a.n.normalize();
      // View that turns this zone toward the camera (+Z).
      var yaw = Math.atan2(-n.x, n.z);
      var rxy = Math.sqrt(n.x * n.x + n.z * n.z);
      var pitch = clamp(Math.atan2(n.y, rxy) * 0.85, -0.7, 0.7);
      zoneInfo[z.id] = { center: c, normal: n, view: { yaw: yaw, pitch: pitch }, count: a.c };
    });
    if (accPL.c) zoneInfo['parietal-other'] = { center: accPL.p.multiplyScalar(1 / accPL.c), normal: accPL.n.normalize(), view: { yaw: 0, pitch: 0 }, count: accPL.c };

    var raycaster = new THREE.Raycaster();
    var pv = new THREE.Vector2();
    // Zone under one screen point: only when the first thing hit is the zone mesh on one of the six zone colours.
    function zoneAtPoint(cx, cy, rect) {
      pv.x = ((cx - rect.left) / rect.width) * 2 - 1;
      pv.y = -((cy - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pv, camera);
      var hits = raycaster.intersectObjects(meshes, false);
      if (!hits.length) return null;
      var h = hits[0];
      if (h.object !== scalpMesh || !h.uv) return null;   // face, neck, shoulders, eyes: not a zone
      var x = Math.min(Math.max(Math.floor(h.uv.x * tw), 0), tw - 1);
      var y = Math.min(Math.max(Math.floor(h.uv.y * th), 0), th - 1);
      var o = (y * tw + x) * 4, r = orig[o], g = orig[o + 1], b = orig[o + 2];
      var bestZ = null, bd = 4000; // 1.1z2 threshold: white zone borders and background are not zones
      ZONES.forEach(function (z) {
        var t = hexToRgb(z.color);
        var d = (r - t.r) * (r - t.r) + (g - t.g) * (g - t.g) + (b - t.b) * (b - t.b);
        if (d < bd) { bd = d; bestZ = z.id; }
      });
      return bestZ;
    }
    // ch1-d forgiving tap test. Exact zone under the finger -> that zone. Otherwise look outward in rings of screen
    // samples (6 / 11 / 16 / 22 px = TAP_TOLERANCE_PX): the first ring that touches a zone decides. One zone in that
    // ring -> that zone (e.g. a tap on the neck just under the Nape). Two different zones in that ring -> the tap sat
    // on a white border between zones -> ignored. Nothing within 22 px (face, neck, shoulders, background) -> ignored.
    var TAP_TOLERANCE_PX = 22, TAP_RINGS = [6, 11, 16, 22];
    function tapInfo(cx, cy) {
      var rect = canvas.getBoundingClientRect();
      var z0 = zoneAtPoint(cx, cy, rect);
      if (z0) return { zone: z0, exact: true, ring: 0 };
      for (var ri = 0; ri < TAP_RINGS.length; ri++) {
        var r = TAP_RINGS[ri], n = r < 12 ? 8 : 12, found = {}, ids = [];
        for (var k = 0; k < n; k++) {
          var a = (k / n) * Math.PI * 2;
          var z = zoneAtPoint(cx + Math.cos(a) * r, cy + Math.sin(a) * r, rect);
          if (z && !found[z]) { found[z] = 1; ids.push(z); }
        }
        if (ids.length === 1) return { zone: ids[0], exact: false, ring: r };
        if (ids.length > 1) return { zone: null, exact: false, ring: r, border: ids };
      }
      return { zone: null, exact: false, ring: null };
    }
    function tapZone(cx, cy) { return tapInfo(cx, cy).zone; }

    var dimTok = 0, liftTok = 0, pulseTok = 0;
    function tweenUniform(u, to, dur, tokRef) {
      var from = u.value, t0 = now();
      if (reduced || !dur) { u.value = to; Stage.kick(); return; }
      addAnim(function (t) {
        if (tokRef()) return false;
        var k = easeOutCubic((t - t0) / dur);
        u.value = from + (to - from) * k;
        return k < 1;
      });
    }
    function zoneIdx(id) { for (var i = 0; i < ZONES.length; i++) if (ZONES[i].id === id) return ZONES[i].idx; return 0; }

    var sizeAll = size.clone();
    var api = {
      key: 'bones',
      root: root,
      homeDist: 0, homeY: 0,
      fit: function () { api.homeDist = fitDistance(sizeAll.y, sizeAll.x, 0.70); },
      screenPos: function (id) {
        var zi = zoneInfo[id]; if (!zi) return null;
        root.updateMatrixWorld(true);
        var w = root.localToWorld(zi.center.clone());
        var nW = zi.normal.clone().transformDirection(root.matrixWorld);
        var toCam = camera.position.clone().sub(w).normalize();
        var v = w.clone().project(camera);
        var rect = canvas.getBoundingClientRect();
        return { x: rect.left + (v.x + 1) / 2 * rect.width, y: rect.top + (1 - v.y) / 2 * rect.height, facing: nW.dot(toCam) };
      },
      tapZone: tapZone,
      zoneInfo: zoneInfo,
      viewFor: function (id) { return zoneInfo[id] ? zoneInfo[id].view : { yaw: 0, pitch: 0 }; },
      focus: function (id, dur) {
        var my = ++dimTok;
        if (id) { uniforms.uFocus.value = zoneIdx(id); tweenUniform(uniforms.uDim, 0.82, dur == null ? 800 : dur, function () { return my !== dimTok; }); }
        else tweenUniform(uniforms.uDim, 0, dur == null ? 800 : dur, function () { return my !== dimTok; });
      },
      liftZone: function (id) {
        var my = ++liftTok;
        uniforms.uFocus.value = zoneIdx(id);
        var t0 = now();
        if (reduced) { // no motion: a still soft light that switches off
          uniforms.uLift.value = 0.24; Stage.kick();
          setTimeout(function () { if (my === liftTok) { uniforms.uLift.value = 0; Stage.kick(); } }, 900);
          return;
        }
        addAnim(function (t) {
          if (my !== liftTok) return false;
          var u = (t - t0) / 1400;
          uniforms.uLift.value = u < 0.35 ? 0.32 * easeOutCubic(u / 0.35) : 0.32 * (1 - easeOutCubic((u - 0.35) / 0.65));
          if (u >= 1) { uniforms.uLift.value = 0; return false; }
          return true;
        });
      },
      // Wrong-zone cue: a soft 0.4 s dim pulse on the tapped zone only (no red, no shake, nothing on the right zone).
      pulseZone: function (id) {
        var my = ++pulseTok;
        uniforms.uPulseId.value = zoneIdx(id);
        if (reduced) {
          uniforms.uPulse.value = 0.55; Stage.kick();
          setTimeout(function () { if (my === pulseTok) { uniforms.uPulse.value = 0; Stage.kick(); } }, 400);
          return;
        }
        var t0 = now();
        addAnim(function (t) {
          if (my !== pulseTok) return false;
          var u = clamp((t - t0) / 400, 0, 1);
          uniforms.uPulse.value = 0.6 * Math.sin(Math.PI * u);
          if (u >= 1) { uniforms.uPulse.value = 0; return false; }
          return true;
        });
      },
      tapTolerancePx: TAP_TOLERANCE_PX,
      tapInfo: tapInfo,
      // QA only: what is under a point ('zone' on a zone colour, 'scalp' white scalp, 'skin' face/neck/shoulders, 'none')
      hitKind: function (cx, cy) {
        var rect = canvas.getBoundingClientRect();
        if (zoneAtPoint(cx, cy, rect)) return 'zone';
        pv.x = ((cx - rect.left) / rect.width) * 2 - 1; pv.y = -((cy - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pv, camera);
        var hits = raycaster.intersectObjects(meshes, false);
        if (!hits.length) return 'none';
        return hits[0].object === scalpMesh ? 'scalp' : 'skin';
      },
      fx: function () { return { lift: uniforms.uLift.value, pulse: uniforms.uPulse.value, pulseId: uniforms.uPulseId.value, focus: uniforms.uFocus.value, dim: uniforms.uDim.value }; },
      zoneAtPoint: function (cx, cy) { return zoneAtPoint(cx, cy, canvas.getBoundingClientRect()); },
      reset: function () { dimTok++; liftTok++; pulseTok++; uniforms.uDim.value = 0; uniforms.uLift.value = 0; uniforms.uFocus.value = 0; uniforms.uPulse.value = 0; },
      _debug: function () { return { tex: [tw, th], zones: Object.keys(zoneInfo).map(function (k) { return [k, zoneInfo[k].count, zoneInfo[k].view]; }) }; }
    };
    api.fit();
    return api;
  }

  /* =================================================================
   * LINES (1.2 / 1.3 / test Q6, Q7): head.glb with baked poles + planes.
   * Ported from build 1.3y (neck morph, SkullPivot, pull, floor capture, teach overlay).
   * ================================================================= */
  var CHAIN_COUNT = 5;
  var CHAIN_SHARES = [0.08, 0.12, 0.18, 0.26, 0.36];
  var POSE_DURATION = 0.70;
  var POSES = {
    neutral: { pitch: 0, yaw: 0, roll: 0 },
    chinDown: { pitch: 62 * 0.7 * DEG, yaw: 0, roll: 0 },
    chinUp: { pitch: -26 * DEG, yaw: 0, roll: 0 },
    tiltLeft: { pitch: 6 * DEG, yaw: 0, roll: -40 * DEG },
    tiltRight: { pitch: 6 * DEG, yaw: 0, roll: 40 * DEG }
  };
  var SCARLET = 0xDA1F26;       // 1.3y lesson-only line colour (inside the 3D only)
  var LINES_SKIN_GREY = 0x8C8C8C; // ch1-d: matte grey head (lighting fix)
  // ch1-d, Glass suggestion (not Michael's words): small white right-angle corner where the 1.3 line meets the
  // blue plane. One flag; set to false to remove it.
  var SHOW_RIGHT_ANGLE_MARKER = true;
  var TEACH_YELLOW = 0xFFE066;  // 1.3y lesson-only teach yellow
  // ch1-e (Michael, round 1): in 1.2 the red 90 line becomes a YELLOW DOTTED line. Same yellow the app already uses for
  // its yellow 90 line (TEACH_YELLOW, the dashed horizontal 90 line of the old Floor vs Head beat). Full brightness,
  // tone mapping off. Dash / gap / thickness are fractions of the line length (see buildYellowDotted).
  var LINE_YELLOW = TEACH_YELLOW;
  var YD_DASH = 0.085, YD_GAP = 0.06, YD_RADIUS = 0.022;
  // ch1-e: 1.2 vertical-line screens: head 30% more transparent than ch1-d (ch1-d skin opacity 1.0 -> 0.70).
  var SEE_THROUGH_FACTOR = 0.70;
  var TEACH_FADE_MS = 1500, TEACH_POLE_OPACITY = 0.30, TEACH_LINE_OPACITY = 0.42,
      TEACH_BADGE_OPACITY = 0.92, TEACH_45_OPACITY = 0.92, GHOST_SKIN_OPACITY = 0.38;
  var PULL_DRAW_DELAY_MS = 500, PULL_DRAW_MS = 1000;

  function normalizeName(n) { return (n || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ''); }
  function matsOf(m) { return Array.isArray(m.material) ? m.material : [m.material]; }

  function setupLines(gltf) {
    var model = gltf.scene;
    var root = new THREE.Group(); root.name = 'LinesRoot';
    root.add(model);
    headGroup.add(root);
    var refs = { poles: [], planes: [], scalpMeshes: [], skinMeshes: [], eyeMeshes: [], internalMeshes: [],
      neckBone: null, neckBoneTip: null, scalpRoot: null, skullPivot: null, morph: null,
      verticalPole: null, pullGroup: null, pullLenScale: 0, pullDirLocal: null, occipitalLocal: null,
      teachYellowGroup: null, teachBadge: null, scarlet45Label: null, scarlet90Label: null,
      teachFade: null, teachFadeToken: 0, teachForcedGhost: false, poleOrigOpacity: 1,
      planeLine: null, planeLineScale: 0 };
    var neckAnim = null, neckNeutralQ = null, tipNeutralQ = null, pullDrawAnim = null, pullDrawToken = 0;
    var planeOpacity = 0;

    // --- catalogue (1.3y collectSceneRefs, trimmed) ---
    model.traverse(function (obj) {
      var n = normalizeName(obj.name);
      if (n === 'neckbone') refs.neckBone = obj;
      if (n === 'neckbone001') refs.neckBoneTip = obj;
      if (n === 'scalp') refs.scalpRoot = obj;
      if (!obj.isMesh) return;
      var matJoin = matsOf(obj).map(function (m) { return normalizeName(m && m.name); }).join('|');
      if (n.indexOf('cylinder') === 0) refs.poles.push(obj);
      if (n === 'cube' || n === 'cube001' || n === 'cube002' || matJoin.indexOf('verticalplane') >= 0 ||
          matJoin.indexOf('verrticalplane') >= 0) refs.planes.push(obj);
      if (n.indexOf('bonesofthehead') === 0 || matJoin.indexOf('scalp') >= 0) { refs.scalpMeshes.push(obj); return; }
      if ((n.indexOf('head') === 0 && n.indexOf('bones') < 0) || matJoin.indexOf('head') === 0 || matJoin.indexOf('eyes') === 0) {
        if (matJoin.indexOf('eyes') === 0) refs.eyeMeshes.push(obj); else refs.skinMeshes.push(obj);
      }
    });
    function planeKey(m) { var mn = normalizeName(matsOf(m)[0].name); return mn === 'verticalplane1' ? 0 : (mn === 'verrticalplane2' || mn === 'verticalplane2') ? 1 : 2; }
    refs.planes.sort(function (a, b) { return planeKey(a) - planeKey(b); });
    // Hide the white scalp entirely (1.3y / neck8n: hidden in all modes).
    refs.scalpMeshes.forEach(function (m) { m.visible = false; });
    if (refs.scalpRoot) refs.scalpRoot.visible = false;

    // ch1-d: matte grey skin like the bones head (was a near-white lilac, roughness 0.5, which clipped to pure white).
    refs.skinMeshes.forEach(function (m) {
      matsOf(m).forEach(function (mm) {
        if (!mm || !mm.color) return;
        mm.color.setHex(LINES_SKIN_GREY); mm.roughness = 1.0; mm.metalness = 0.0; mm.needsUpdate = true;
      });
    });
    var fullBox = new THREE.Box3().setFromObject(model);
    var sizeV = fullBox.getSize(new THREE.Vector3());
    var maxDim = Math.max(sizeV.x, sizeV.y, sizeV.z) || 1; // same basis as 1.3y for line/badge sizes
    var skin = refs.skinMeshes[0];
    var skinBox = new THREE.Box3().setFromObject(skin || model);
    var center = skinBox.getCenter(new THREE.Vector3());
    var skinSize = skinBox.getSize(new THREE.Vector3());
    model.position.sub(center);
    model.updateMatrixWorld(true);

    if (refs.neckBone) neckNeutralQ = refs.neckBone.quaternion.clone();
    if (refs.neckBoneTip) tipNeutralQ = refs.neckBoneTip.quaternion.clone();

    // --- CPU multi-pivot neck morph (1.3y, unchanged maths) ---
    function setupCpuNeckMorph(mesh) {
      mesh.updateWorldMatrix(true, false);
      refs.neckBone.updateWorldMatrix(true, false);
      refs.neckBoneTip.updateWorldMatrix(true, false);
      var baseWorld = new THREE.Vector3(), tipWorld = new THREE.Vector3();
      refs.neckBone.getWorldPosition(baseWorld);
      refs.neckBoneTip.getWorldPosition(tipWorld);
      var invMesh = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
      var baseLocal = baseWorld.clone().applyMatrix4(invMesh);
      var tipLocal = tipWorld.clone().applyMatrix4(invMesh);
      var cx = (baseLocal.x + tipLocal.x) * 0.5, cz = (baseLocal.z + tipLocal.z) * 0.5;
      var yBase = baseLocal.y, yTip = tipLocal.y, ySpan = Math.max(1e-4, yTip - yBase);
      var g = mesh.geometry;
      if (!g.attributes.normal) g.computeVertexNormals();
      var restPos = new Float32Array(g.attributes.position.array);
      var restNrm = new Float32Array(g.attributes.normal.array);
      var joints = [];
      for (var i = 0; i < CHAIN_COUNT; i++) joints.push(new THREE.Vector3(cx, yBase + ySpan * (i / (CHAIN_COUNT - 1)), cz));
      var skullPivot = new THREE.Object3D();
      skullPivot.name = 'SkullPivot';
      skullPivot.position.set(cx, yTip, cz);
      mesh.parent.add(skullPivot);
      refs.skullPivot = skullPivot;
      refs.morph = { mesh: mesh, restPos: restPos, restNrm: restNrm, joints: joints, yBase: yBase, yTip: yTip, ySpan: ySpan, pitch: 0, yaw: 0, roll: 0 };
    }
    var _q = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'XYZ');
    var _t0 = new THREE.Vector3(), _t1 = new THREE.Vector3(), _n0 = new THREE.Vector3(), _n1 = new THREE.Vector3(), _ro = new THREE.Vector3();
    var jointDef = [], cumQ = [];
    for (var ji = 0; ji < CHAIN_COUNT; ji++) { jointDef.push(new THREE.Vector3()); cumQ.push(new THREE.Quaternion()); }
    function applyCpuNeckMorph(pitch, yaw, roll) {
      var m = refs.morph; if (!m) return;
      m.pitch = pitch; m.yaw = yaw; m.roll = roll || 0;
      var posAttr = m.mesh.geometry.attributes.position, nrmAttr = m.mesh.geometry.attributes.normal;
      var P = posAttr.array, Nn = nrmAttr.array, rp = m.restPos, rn = m.restNrm, joints = m.joints;
      var N = CHAIN_COUNT;
      jointDef[0].copy(joints[0]);
      _q.identity();
      for (var j = 0; j < N; j++) {
        _e.set(pitch * CHAIN_SHARES[j], yaw * CHAIN_SHARES[j], (roll || 0) * CHAIN_SHARES[j], 'XYZ');
        _dq.setFromEuler(_e);
        _q.multiply(_dq);
        cumQ[j].copy(_q);
        if (j < N - 1) { _ro.subVectors(joints[j + 1], joints[j]).applyQuaternion(_q); jointDef[j + 1].copy(jointDef[j]).add(_ro); }
      }
      for (var i = 0, cnt = posAttr.count; i < cnt; i++) {
        var i3 = i * 3, rx = rp[i3], ry = rp[i3 + 1], rz = rp[i3 + 2];
        var h = ry <= m.yBase ? 0 : (ry >= m.yTip ? 1 : (ry - m.yBase) / m.ySpan);
        if (h <= 0.0001) { P[i3] = rx; P[i3 + 1] = ry; P[i3 + 2] = rz; Nn[i3] = rn[i3]; Nn[i3 + 1] = rn[i3 + 1]; Nn[i3 + 2] = rn[i3 + 2]; continue; }
        var he = h * h * (3 - 2 * h), f = he * (N - 1);
        var a0 = Math.min(N - 2, Math.floor(f)), a1 = a0 + 1;
        var w1 = h >= 1 ? 1 : (f - a0), w0 = 1 - w1;
        _t0.set(rx, ry, rz).sub(joints[a0]).applyQuaternion(cumQ[a0]).add(jointDef[a0]);
        _t1.set(rx, ry, rz).sub(joints[a1]).applyQuaternion(cumQ[a1]).add(jointDef[a1]);
        _t0.multiplyScalar(w0).add(_t1.multiplyScalar(w1));
        _n0.set(rn[i3], rn[i3 + 1], rn[i3 + 2]).applyQuaternion(cumQ[a0]);
        _n1.set(rn[i3], rn[i3 + 1], rn[i3 + 2]).applyQuaternion(cumQ[a1]);
        _n0.multiplyScalar(w0).add(_n1.multiplyScalar(w1)).normalize();
        P[i3] = _t0.x; P[i3 + 1] = _t0.y; P[i3 + 2] = _t0.z;
        Nn[i3] = _n0.x; Nn[i3 + 1] = _n0.y; Nn[i3 + 2] = _n0.z;
      }
      posAttr.needsUpdate = true; nrmAttr.needsUpdate = true;
      m.mesh.geometry.computeBoundingSphere();
      if (refs.skullPivot) { refs.skullPivot.quaternion.copy(cumQ[N - 1]); refs.skullPivot.position.copy(jointDef[N - 1]); }
    }
    function eulerQuat(p, y, r) { _e.set(p || 0, y || 0, r || 0, 'XYZ'); return new THREE.Quaternion().setFromEuler(_e); }
    function glbBoneTargets(key) {
      var p = POSES[key] || POSES.neutral, bs = CHAIN_SHARES[0], ts = 1 - bs;
      return { baseTo: neckNeutralQ ? neckNeutralQ.clone().multiply(eulerQuat(p.pitch * bs, p.yaw * bs, p.roll * bs)) : null,
               tipTo: tipNeutralQ ? tipNeutralQ.clone().multiply(eulerQuat(p.pitch * ts, p.yaw * ts, p.roll * ts)) : null };
    }
    var poseKey = 'neutral';
    function animateNeckTo(key, durMs) {
      return new Promise(function (resolve) {
        if (!refs.morph) { resolve(); return; }
        var p = POSES[key] || POSES.neutral, glb = glbBoneTargets(key);
        if (neckAnim && neckAnim.resolve) neckAnim.resolve();
        neckAnim = { fromPitch: refs.morph.pitch, toPitch: p.pitch, fromYaw: refs.morph.yaw, toYaw: p.yaw,
          fromRoll: refs.morph.roll || 0, toRoll: p.roll || 0,
          fromBase: refs.neckBone ? refs.neckBone.quaternion.clone() : null, toBase: glb.baseTo,
          fromTip: refs.neckBoneTip ? refs.neckBoneTip.quaternion.clone() : null, toTip: glb.tipTo,
          t0: now(), dur: reduced ? 0 : (durMs != null ? durMs : POSE_DURATION * 1000), resolve: resolve };
        poseKey = key;
        addAnim(tickNeck);
      });
    }
    var _qs = new THREE.Quaternion();
    function tickNeck(t) {
      var na = neckAnim; if (!na) return false;
      var u = na.dur <= 0 ? 1 : clamp((t - na.t0) / na.dur, 0, 1), k = easeInOutCubic(u);
      applyCpuNeckMorph(na.fromPitch + (na.toPitch - na.fromPitch) * k, na.fromYaw + (na.toYaw - na.fromYaw) * k,
        na.fromRoll + (na.toRoll - na.fromRoll) * k);
      if (refs.neckBone && na.fromBase && na.toBase) { _qs.copy(na.fromBase).slerp(na.toBase, k); refs.neckBone.quaternion.copy(_qs); }
      if (refs.neckBoneTip && na.fromTip && na.toTip) { _qs.copy(na.fromTip).slerp(na.toTip, k); refs.neckBoneTip.quaternion.copy(_qs); }
      root.updateMatrixWorld(true);
      if (u >= 1) { neckAnim = null; na.resolve(); return false; }
      return true;
    }
    function setPoseImmediate(key) {
      if (neckAnim && neckAnim.resolve) { var r = neckAnim.resolve; neckAnim = null; r(); }
      var p = POSES[key] || POSES.neutral, glb = glbBoneTargets(key);
      applyCpuNeckMorph(p.pitch, p.yaw, p.roll);
      if (refs.neckBone && glb.baseTo) refs.neckBone.quaternion.copy(glb.baseTo);
      if (refs.neckBoneTip && glb.tipTo) refs.neckBoneTip.quaternion.copy(glb.tipTo);
      poseKey = key;
      root.updateMatrixWorld(true);
    }

    // ch1-g: touch flex. One number, -1 (full up) .. +1 (full down), mapped on the same Down / Up range the scripted
    // poses use (chinDown and chinUp). Same neck morph and neck bones as animateNeckTo, so the pole and the lines that
    // sit on the skull pivot follow the head. Never changes the yaw or the camera.
    function pitchToFlex(p) { return p >= 0 ? p / POSES.chinDown.pitch : p / -POSES.chinUp.pitch; }
    function flexToPitch(f) { return f >= 0 ? f * POSES.chinDown.pitch : f * -POSES.chinUp.pitch; }
    function setFlex(f) {
      if (!refs.morph) return;
      if (neckAnim && neckAnim.resolve) { var r = neckAnim.resolve; neckAnim = null; r(); }   // touch takes over from a scripted move
      f = clamp(f, -1, 1);
      var p = flexToPitch(f), bs = CHAIN_SHARES[0], ts = 1 - bs;
      applyCpuNeckMorph(p, 0, 0);
      if (refs.neckBone && neckNeutralQ) refs.neckBone.quaternion.copy(neckNeutralQ).multiply(eulerQuat(p * bs, 0, 0));
      if (refs.neckBoneTip && tipNeutralQ) refs.neckBoneTip.quaternion.copy(tipNeutralQ).multiply(eulerQuat(p * ts, 0, 0));
      poseKey = 'flex';
      root.updateMatrixWorld(true);
    }
    function flexValue() { return refs.morph ? pitchToFlex(refs.morph.pitch) : 0; }
    // ch1-i (1.3): two-way flex for the sliders: f = +1 full Down .. -1 full Up (as above), r = +1 full tilt right .. -1 full tilt left
    function setFlex2(f, r) {
      if (!refs.morph) return;
      if (neckAnim && neckAnim.resolve) { var rs = neckAnim.resolve; neckAnim = null; rs(); }
      var p = flexToPitch(clamp(f, -1, 1)), rl = clamp(r, -1, 1) * ROLL_FULL, bs = CHAIN_SHARES[0], ts = 1 - bs;
      applyCpuNeckMorph(p, 0, rl);
      if (refs.neckBone && neckNeutralQ) refs.neckBone.quaternion.copy(neckNeutralQ).multiply(eulerQuat(p * bs, 0, rl * bs));
      if (refs.neckBoneTip && tipNeutralQ) refs.neckBoneTip.quaternion.copy(tipNeutralQ).multiply(eulerQuat(p * ts, 0, rl * ts));
      poseKey = 'flex';
      root.updateMatrixWorld(true);
    }

    function attach(child, parent) {
      parent.updateWorldMatrix(true, false); child.updateWorldMatrix(true, false);
      var inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
      var local = new THREE.Matrix4().multiplyMatrices(inv, child.matrixWorld);
      if (child.parent) child.parent.remove(child);
      parent.add(child);
      local.decompose(child.position, child.quaternion, child.scale);
      child.updateMatrix();
    }

    // --- ghost (see-through) skin: depth prepass (1.3y) ---
    function ensureGhostDepthProxy(mesh) {
      if (mesh.userData._ghostDepthProxy) return mesh.userData._ghostDepthProxy;
      var mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, depthTest: true, side: THREE.FrontSide });
      var proxy = new THREE.Mesh(mesh.geometry, mat);
      proxy.name = (mesh.name || 'Head') + '_GhostDepth';
      proxy.frustumCulled = false; proxy.renderOrder = -1; proxy.visible = false;
      if (mesh.parent) mesh.parent.add(proxy);
      mesh.userData._ghostDepthProxy = proxy;
      return proxy;
    }
    function setMeshGhostAmount(mesh, t) {
      t = clamp(t, 0, 1);
      var on = t > 0.001, proxy = ensureGhostDepthProxy(mesh);
      proxy.position.copy(mesh.position); proxy.quaternion.copy(mesh.quaternion); proxy.scale.copy(mesh.scale);
      proxy.visible = on;
      matsOf(mesh).forEach(function (m) {
        if (!m) return;
        if (m.userData._origSide === undefined) m.userData._origSide = m.side;
        var wasT = m.transparent;
        m.transparent = on;
        m.opacity = on ? (1 - (1 - GHOST_SKIN_OPACITY) * t) : 1;
        m.depthWrite = !on;
        m.side = on ? THREE.FrontSide : m.userData._origSide;
        if (wasT !== on) m.needsUpdate = true;
      });
      mesh.renderOrder = on ? 2 : 0;
    }
    function setGhostAmount(t) {
      refs.skinMeshes.forEach(function (m) { setMeshGhostAmount(m, t); });
      var hideExtras = t > 0.02;
      refs.eyeMeshes.forEach(function (m) { m.visible = !hideExtras; });
    }

    // --- poles / planes ---
    function findVerticalPole() {
      for (var i = 0; i < refs.poles.length; i++) {
        var mn = (matsOf(refs.poles[i])[0].name || '').toLowerCase();
        if (mn.indexOf('vertical') >= 0 && mn.indexOf('plane') < 0) return refs.poles[i];
      }
      return refs.poles[0] || null;
    }
    function setPoleOpacity(op) {
      var pole = refs.verticalPole; if (!pole) return;
      pole.visible = op > 0.001;
      matsOf(pole).forEach(function (m) {
        m.transparent = true; m.opacity = clamp(op, 0, 1);
        m.depthTest = op < 0.999 ? false : true; // 1.3y: soft pole draws through ghost skin
        m.depthWrite = false;
      });
    }
    function setPlanesOpacity(op) {
      planeOpacity = op;
      refs.planes.forEach(function (p) {
        p.visible = op > 0.001;
        matsOf(p).forEach(function (m) {
          var wantT = op < 0.999;
          if (m.transparent !== wantT) { m.transparent = wantT; m.needsUpdate = true; }
          m.opacity = op; m.depthWrite = !wantT;
        });
      });
    }

    // --- scarlet pull from the occipital (1.3y) ---
    function resolveOccipitalLocal() {
      var pivot = refs.skullPivot;
      pivot.updateWorldMatrix(true, false); skin.updateWorldMatrix(true, false);
      var inv = new THREE.Matrix4().copy(pivot.matrixWorld).invert();
      var pos = skin.geometry.attributes.position, tmp = new THREE.Vector3(), pts = [];
      var minZ = 1e9, maxZ = -1e9, minY = 1e9, maxY = -1e9;
      for (var i = 0; i < pos.count; i++) {
        tmp.fromBufferAttribute(pos, i).applyMatrix4(skin.matrixWorld).applyMatrix4(inv);
        pts.push(tmp.clone());
        minZ = Math.min(minZ, tmp.z); maxZ = Math.max(maxZ, tmp.z); minY = Math.min(minY, tmp.y); maxY = Math.max(maxY, tmp.y);
      }
      var zSpan = Math.max(1e-6, maxZ - minZ), ySpan = Math.max(1e-6, maxY - minY), best = null, bestScore = -1e9;
      for (var j = 0; j < pts.length; j++) {
        var c = pts[j];
        var score = (1 - Math.abs(c.z - minZ) / zSpan) * 3 + (1 - Math.abs((c.y - minY) / ySpan - 0.55)) * 1.2 +
          (1 - Math.min(1, Math.abs(c.x) / Math.max(1e-6, maxDim * 0.35))) * 0.8;
        if (score > bestScore) { bestScore = score; best = c; }
      }
      // Top of the skull on the median (blue) plane, for the 1.3 plane line.
      var top = null;
      for (var q = 0; q < pts.length; q++) { var pq = pts[q]; if (Math.abs(pq.x) < maxDim * 0.02 && (!top || pq.y > top.y)) top = pq; }
      refs.topLocal = top ? top.clone() : new THREE.Vector3(0, maxY, 0);
      return best || new THREE.Vector3(0, maxDim * 0.35, -maxDim * 0.28);
    }
    function makeConeTip(dir, length, color) {
      var cone = new THREE.Mesh(new THREE.ConeGeometry(0.0054, 0.048, 10),
        new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.95 }));
      cone.position.copy(dir.clone().multiplyScalar(length));
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      cone.frustumCulled = false;
      return cone;
    }
    function textSprite(text, color, w, h, font, x, y, disc) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var ctx = c.getContext('2d');
      if (disc) {
        ctx.beginPath(); ctx.arc(80, 80, 68, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 224, 102, 0.32)'; ctx.fill();
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255, 224, 102, 0.98)'; ctx.stroke();
      }
      ctx.fillStyle = color; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y);
      var tex = new THREE.CanvasTexture(c);
      var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
      spr.frustumCulled = false; spr.visible = false;
      return spr;
    }
    function makeScarletPull(pullLen) {
      var group = new THREE.Group(); group.name = 'ScarletPull';
      var dir = new THREE.Vector3(0, 0, -1);
      var radius = Math.max(0.0036, pullLen * 0.0084);
      var shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, pullLen, 10),
        new THREE.MeshBasicMaterial({ color: SCARLET, transparent: true, opacity: 0.95 }));
      shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      shaft.position.copy(dir.clone().multiplyScalar(pullLen * 0.5));
      shaft.frustumCulled = false;
      var tip = makeConeTip(dir, pullLen, SCARLET);
      var label45 = textSprite('45\u00B0', 'rgba(218, 31, 38, 0.96)', 272, 136, '600 88px Inter, Helvetica, Arial, sans-serif', 136, 72);
      var label90 = textSprite('90\u00B0', 'rgba(218, 31, 38, 0.96)', 272, 136, '600 88px Inter, Helvetica, Arial, sans-serif', 136, 72);
      group.add(shaft, tip, label45, label90);
      group.userData = { pullLen: pullLen, shaft: shaft, tip: tip, label45: label45, label90: label90 };
      return group;
    }
    function updateLabel(lab, mulW, minW, extraF, sideF, sideMin) {
      var g = refs.pullGroup; if (!g || !lab) return;
      var dir = (refs.pullDirLocal || new THREE.Vector3(0, 0, -1)).clone().normalize();
      var pullLen = g.userData.pullLen, len = pullLen * clamp(refs.pullLenScale, 0, 1);
      var w = Math.max(minW, pullLen * 0.18 * mulW);
      lab.scale.set(w, w * 0.5, 1);
      var pos = dir.clone().multiplyScalar(len + Math.max(0.08, pullLen * extraF));
      var side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(1, 0, 0));
      if (side.lengthSq() < 1e-8) side.crossVectors(dir, new THREE.Vector3(0, 1, 0));
      side.normalize().multiplyScalar(Math.max(sideMin, pullLen * sideF));
      lab.position.copy(pos.add(side));
    }
    function updateLabels() {
      updateLabel(refs.scarlet45Label, 1.7, 1.445, 0.055, 0.055, 0.12);
      updateLabel(refs.scarlet90Label, 1.45, 1.1, 0.06, 0.05, 0.10);
    }
    function setPullDirLocal(dirLocal) {
      var g = refs.pullGroup; if (!g) return;
      var dir = dirLocal.clone().normalize();
      refs.pullDirLocal = dir;
      var q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      g.userData.shaft.quaternion.copy(q);
      g.userData.tip.quaternion.copy(q);
      setPullLengthScale(refs.pullLenScale);
    }
    function setPullLengthScale(s) {
      s = clamp(s, 0, 1); refs.pullLenScale = s;
      var g = refs.pullGroup; if (!g) return;
      var dir = (refs.pullDirLocal || new THREE.Vector3(0, 0, -1)).clone().normalize();
      var len = g.userData.pullLen * s;
      g.userData.shaft.scale.set(1, Math.max(0.0001, s), 1);
      g.userData.shaft.position.copy(dir.clone().multiplyScalar(len * 0.5));
      g.userData.shaft.visible = s > 0.001;
      g.userData.tip.position.copy(dir.clone().multiplyScalar(len));
      g.userData.tip.visible = s > 0.04;
      updateLabels();
      g.visible = s > 0.001;
    }
    function setPullModePole() { refs.pullMode = 'pole'; setPullDirLocal(new THREE.Vector3(0, 0, -1)); }
    function captureFloorPullLocal() {
      var pivot = refs.skullPivot;
      pivot.updateWorldMatrix(true, false);
      var worldH = refs.pullDirLocal.clone().transformDirection(pivot.matrixWorld);
      worldH.y = 0;
      if (worldH.lengthSq() < 1e-8) worldH.set(0, 0, -1); else worldH.normalize();
      // Floor-locked = level with the floor in the room. The head group may be yawed by the stylist,
      // but yaw never tilts the floor, so world-horizontal stays correct.
      var inv = new THREE.Matrix4().copy(pivot.matrixWorld).invert();
      var origin = new THREE.Vector3().setFromMatrixPosition(pivot.matrixWorld);
      var tip = origin.clone().add(worldH);
      origin.applyMatrix4(inv); tip.applyMatrix4(inv);
      var local = tip.sub(origin);
      if (local.lengthSq() < 1e-8) local.set(0, 0, -1); else local.normalize();
      refs.pullMode = 'floor';
      setPullDirLocal(local);
    }
    function anglePullToPole() {
      var pivot = refs.skullPivot; if (!pivot || !refs.pullDirLocal) return null;
      pivot.updateWorldMatrix(true, false);
      var pullW = refs.pullDirLocal.clone().transformDirection(pivot.matrixWorld).normalize();
      var poleW = new THREE.Vector3(0, 1, 0).transformDirection(pivot.matrixWorld).normalize();
      return Math.acos(clamp(Math.abs(pullW.dot(poleW)), -1, 1)) / DEG;
    }
    function hidePullImmediate() { pullDrawAnim = null; pullDrawToken++; setPullLengthScale(0); if (refs.pullGroup) refs.pullGroup.visible = false; }
    function drawPull() {
      return new Promise(function (resolve) {
        var token = pullDrawToken;
        setPullLengthScale(0);
        if (reduced) { setPullLengthScale(1); resolve(); Stage.kick(); return; }
        var t0 = now();
        pullDrawAnim = token;
        addAnim(function (t) {
          if (pullDrawToken !== token) { resolve(); return false; }
          var u = clamp((t - t0) / PULL_DRAW_MS, 0, 1);
          setPullLengthScale(easeOutCubic(u));
          if (u >= 1) { setPullLengthScale(1); resolve(); return false; }
          return true;
        });
      });
    }

    // --- 1.3 plane line (ch1-d): starts ON the blue (median, vertical) plane just above the upper crown and runs
    // straight out at 90 degrees to it (local -X), across the green plane. Full-brightness scarlet, thick enough to
    // read, drawn over the planes. Lives on the SkullPivot, so planes + line move with the head as one piece.
    function lineSeg(a, b, radius, color) {
      var d = b.clone().sub(a), len = d.length();
      var m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 12),
        new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 1, depthTest: false, depthWrite: false, toneMapped: false }));
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.frustumCulled = false; m.renderOrder = 21;
      return m;
    }
    function makePlaneLine(len, radius) {
      var g = new THREE.Group(); g.name = 'PlaneLine';
      var dir = new THREE.Vector3(-1, 0, 0);
      var shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 14),
        new THREE.MeshBasicMaterial({ color: SCARLET, transparent: true, opacity: 1, depthTest: false, depthWrite: false, toneMapped: false }));
      shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      shaft.frustumCulled = false; shaft.renderOrder = 22;
      var cap = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), shaft.material);
      cap.frustumCulled = false; cap.renderOrder = 22;
      g.add(shaft, cap);
      var marker = null;
      if (SHOW_RIGHT_ANGLE_MARKER) {
        // little square corner in the plane of the line and the blue plane's vertical: line side + down side
        var sq = len * 0.13, mr = Math.max(radius * 0.32, 0.035), O = new THREE.Vector3();
        var p0 = dir.clone().multiplyScalar(sq), down = new THREE.Vector3(0, -sq, 0);
        marker = new THREE.Group(); marker.name = 'RightAngleMarker';
        marker.add(lineSeg(p0, p0.clone().add(down), mr, 0xFFFFFF), lineSeg(p0.clone().add(down), O.clone().add(down), mr, 0xFFFFFF));
        marker.visible = false;
        g.add(marker);
      }
      g.userData = { len: len, shaft: shaft, cap: cap, dir: dir, marker: marker };
      return g;
    }
    function setPlaneLineScale(s) {
      s = clamp(s, 0, 1); refs.planeLineScale = s;
      var g = refs.planeLine; if (!g) return;
      var len = g.userData.len * s;
      g.userData.shaft.scale.set(1, Math.max(0.0001, s), 1);
      g.userData.shaft.position.copy(g.userData.dir.clone().multiplyScalar(len * 0.5));
      g.userData.cap.position.copy(g.userData.dir.clone().multiplyScalar(len));
      if (g.userData.marker) g.userData.marker.visible = s > 0.35;
      g.visible = s > 0.001;
    }
    var planeLineTok = 0;
    function drawPlaneLine() {
      return new Promise(function (resolve) {
        var tok = ++planeLineTok;
        setPlaneLineScale(0);
        if (reduced) { setPlaneLineScale(1); Stage.kick(); resolve(); return; }
        var t0 = now();
        addAnim(function (t) {
          if (tok !== planeLineTok) { resolve(); return false; }
          var u = clamp((t - t0) / PULL_DRAW_MS, 0, 1);
          setPlaneLineScale(easeOutCubic(u));
          if (u >= 1) { resolve(); return false; }
          return true;
        });
      });
    }

    // --- teach overlay (1.3y reveal): soft vertical 30%, ghost head, yellow dashed 90 + badge, scarlet 45 ---
    function buildTeachYellowOverlay(pullLen) {
      var group = new THREE.Group(); group.name = 'TeachYellow90'; group.visible = false;
      var dir = new THREE.Vector3(0, 0, -1);
      var radius = Math.max(0.0075, pullLen * 0.017), dash = Math.max(0.028, pullLen * 0.085), gap = Math.max(0.014, pullLen * 0.048);
      var sharedMat = new THREE.MeshBasicMaterial({ color: TEACH_YELLOW, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
      var badge = textSprite('90\u00B0', 'rgba(255, 224, 102, 0.98)', 160, 160, '700 52px Inter, Helvetica, Arial, sans-serif', 80, 84, true);
      var badgeSize = Math.max(0.55, pullLen * 0.20), badgeDist = pullLen * 0.68, badgeRadius = badgeSize * 0.5;
      var dashStop = Math.max(dash * 0.5, badgeDist - badgeRadius * 0.88);
      var along = 0, lastEnd = 0, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      function addDash(start, len) {
        var m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), sharedMat);
        m.quaternion.copy(q); m.position.copy(dir.clone().multiplyScalar(start + len * 0.5)); m.frustumCulled = false;
        group.add(m); lastEnd = start + len;
      }
      while (along < dashStop) {
        var seg = Math.min(dash, dashStop - along);
        if (seg < dash * 0.12) break;
        addDash(along, seg); along += seg + gap;
      }
      if (lastEnd < dashStop - 1e-4) {
        var rem = dashStop - lastEnd;
        if (rem >= dash * 0.08) { var tg = Math.min(gap * 0.35, rem * 0.35), ts = lastEnd + tg, tl = dashStop - ts; if (tl >= dash * 0.08) addDash(ts, tl); }
      }
      badge.scale.set(badgeSize, badgeSize, 1);
      badge.position.copy(dir.clone().multiplyScalar(badgeDist));
      badge.visible = true;
      group.add(badge);
      group.position.copy(refs.occipitalLocal);
      refs.skullPivot.add(group);
      refs.teachYellowGroup = group; refs.teachBadge = badge;
      group.userData = { dashMat: sharedMat, badgeMat: badge.material };
    }
    function setTeachOverlayOpacity(t) {
      var g = refs.teachYellowGroup;
      if (g) { g.visible = t > 0.01; g.userData.dashMat.opacity = TEACH_LINE_OPACITY * t; g.userData.badgeMat.opacity = TEACH_BADGE_OPACITY * t; }
      var lab = refs.scarlet45Label;
      if (lab) { lab.visible = t > 0.01; lab.material.opacity = TEACH_45_OPACITY * t; }
      setPoleOpacity(TEACH_POLE_OPACITY * refs.poleOrigOpacity * t);
      if (refs.teachForcedGhost) setGhostAmount(t);
    }
    function showTeachOverlay() {
      return new Promise(function (resolve) {
        var token = ++refs.teachFadeToken;
        refs.teachForcedGhost = true;
        setGhostAmount(0);
        updateLabels();
        if (reduced) { setTeachOverlayOpacity(1); Stage.kick(); resolve(); return; }
        var t0 = now();
        addAnim(function (t) {
          if (token !== refs.teachFadeToken) { resolve(); return false; }
          var u = clamp((t - t0) / TEACH_FADE_MS, 0, 1);
          setTeachOverlayOpacity(easeOutCubic(u));
          if (u >= 1) { resolve(); return false; }
          return true;
        });
      });
    }
    function hideTeachOverlayImmediate() {
      refs.teachFadeToken++;
      refs.teachForcedGhost = true; setTeachOverlayOpacity(0); refs.teachForcedGhost = false;
      setGhostAmount(0);
      if (refs.teachYellowGroup) refs.teachYellowGroup.visible = false;
      if (refs.scarlet45Label) refs.scarlet45Label.visible = false;
      setLabel90(false);
    }
    function setLabel90(on) {
      var lab = refs.scarlet90Label; if (!lab) return;
      lab.visible = !!on; lab.material.opacity = on ? 0.96 : 0;
      if (on) updateLabels();
    }

    // generic opacity fade helper
    var fadeToks = {};
    function fadeValue(name, from, to, dur, apply) {
      var tok = (fadeToks[name] = (fadeToks[name] || 0) + 1);
      return new Promise(function (resolve) {
        if (reduced || !dur) { apply(to); Stage.kick(); resolve(); return; }
        var t0 = now();
        addAnim(function (t) {
          if (fadeToks[name] !== tok) { resolve(); return false; }
          var u = clamp((t - t0) / dur, 0, 1);
          apply(from + (to - from) * easeOutCubic(u));
          if (u >= 1) { resolve(); return false; }
          return true;
        });
      });
    }

    // --- ch1-e: yellow dotted 90 line (1.2). Lives on the SkullPivot at the occipital, pointing straight out of the
    // back of the head (the same place and direction as the 1.2 red line it replaces), so it is cemented to the head.
    // ch1-g: the inner end starts ON the green pole (ext = how far the old start, at the occipital, was from the pole);
    // dash and gap sizes stay exactly as in ch1-f, so the line just gets longer toward the pole.
    function buildYellowDotted(len, ext) {
      var total = len + (ext || 0);
      var g = new THREE.Group(); g.name = 'YellowDotted90';
      var dir = new THREE.Vector3(0, 0, -1);
      var radius = len * YD_RADIUS, dash = len * YD_DASH, gap = len * YD_GAP;
      var mat = new THREE.MeshBasicMaterial({ color: LINE_YELLOW, transparent: true, opacity: 1, depthTest: true, depthWrite: true, toneMapped: false });
      var q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      var dashes = [], along = 0;
      while (along + dash * 0.5 <= total + 1e-6) {
        var l = Math.min(dash, total - along);
        var m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, l, 10, 1, false), mat);
        m.quaternion.copy(q); m.position.copy(dir.clone().multiplyScalar(along + l * 0.5));
        m.frustumCulled = false; m.renderOrder = 0;
        m.userData = { start: along, end: along + l };
        g.add(m); dashes.push(m);
        along += dash + gap;
      }
      var tip = new THREE.Object3D(); tip.position.copy(dir.clone().multiplyScalar(total)); g.add(tip);
      g.userData = { len: total, baseLen: len, ext: ext || 0, dir: dir, dashes: dashes, mat: mat, tip: tip, dash: dash, gap: gap, radius: radius };
      g.visible = false;
      return g;
    }
    function setYellowScale(s) {
      s = clamp(s, 0, 1); refs.yellowScale = s;
      var g = refs.yellowLine; if (!g) return;
      var reach = g.userData.len * s;
      g.userData.dashes.forEach(function (m) { m.visible = s > 0.001 && m.userData.start < reach - 1e-6; });
      g.visible = s > 0.001;
      applyYellow45();
    }
    // Dec 2026: the 45 line draws on its own after the 90 line (refs.y45s: 0 to 1 on top of the 90 line's scale)
    function applyYellow45() {
      var g45 = refs.yellowLine45; if (!g45) return;
      var s45 = (refs.yellowScale || 0) * (refs.y45s == null ? 1 : refs.y45s), reach45 = g45.userData.len * s45;
      g45.userData.dashes.forEach(function (m) { m.visible = s45 > 0.001 && m.userData.start < reach45 - 1e-6; });
      g45.visible = !!refs.yellow45 && s45 > 0.001;
    }
    var y45Tok = 0;
    function drawYellow45(dur) {
      return new Promise(function (resolve) {
        var tok = ++y45Tok; refs.y45s = 0; applyYellow45();
        if (reduced || !dur) { refs.y45s = 1; applyYellow45(); Stage.kick(); resolve(); return; }
        var t0 = now();
        addAnim(function (t) {
          if (tok !== y45Tok) { resolve(); return false; }
          var u = clamp((t - t0) / dur, 0, 1); refs.y45s = u; applyYellow45();
          if (u >= 1) { resolve(); return false; }
          return true;
        });
      });
    }
    // ch1-g: on the opaque-head screens the part of the line inside the head is drawn over the skin (like the soft pole
    // there), so the inner end visibly meets the pole. On the see-through screens it stays depth-tested.
    function setYellowOnTop(on) {
      var g = refs.yellowLine; if (!g) return;
      refs.yellowOnTop = !!on;
      g.userData.mat.depthTest = !on; g.userData.mat.depthWrite = !on; g.userData.mat.needsUpdate = true;
      g.userData.dashes.forEach(function (m) { m.renderOrder = on ? 3 : 0; });
      var g45 = refs.yellowLine45;
      if (g45) { g45.userData.mat.depthTest = !on; g45.userData.mat.depthWrite = !on; g45.userData.mat.needsUpdate = true; g45.userData.dashes.forEach(function (m) { m.renderOrder = on ? 3 : 0; }); }
    }
    var yellowTok = 0;
    function drawYellow(dur) {
      return new Promise(function (resolve) {
        var tok = ++yellowTok;
        setYellowScale(0);
        if (reduced || !dur) { setYellowScale(1); Stage.kick(); resolve(); return; }
        var t0 = now();
        addAnim(function (t) {
          if (tok !== yellowTok) { resolve(); return false; }
          var u = clamp((t - t0) / dur, 0, 1);
          setYellowScale(u);
          if (u >= 1) { resolve(); return false; }
          return true;
        });
      });
    }
    // --- ch1-e: see-through head for the 1.2 vertical-line screens. Draw order (transparent list): pole + yellow dots
    // (renderOrder 0, depth-tested, depth written) -> head depth (renderOrder 1, no colour) -> head skin + eyes at
    // SEE_THROUGH_FACTOR (renderOrder 2). Result: the part of the pole inside the head shows through the skin, and the
    // nearest skin surface is drawn once (no inner-surface noise).
    var seeThroughProxy = null;
    function setSeeThrough(op) {
      op = clamp(op, 0, 1);
      var on = op < 0.999;
      refs.skinOpacity = on ? op : 1;
      if (!seeThroughProxy && skin) {
        seeThroughProxy = new THREE.Mesh(skin.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, depthTest: true, transparent: true, side: THREE.FrontSide }));
        seeThroughProxy.name = 'Head_SeeThroughDepth'; seeThroughProxy.frustumCulled = false; seeThroughProxy.renderOrder = 1; seeThroughProxy.visible = false;
        skin.parent.add(seeThroughProxy);
      }
      if (seeThroughProxy) {
        seeThroughProxy.position.copy(skin.position); seeThroughProxy.quaternion.copy(skin.quaternion); seeThroughProxy.scale.copy(skin.scale);
        seeThroughProxy.visible = on;
      }
      refs.skinMeshes.forEach(function (mesh) {
        matsOf(mesh).forEach(function (m) {
          if (!m) return;
          if (m.userData._stSide === undefined) m.userData._stSide = m.side;
          if (m.transparent !== on) { m.transparent = on; m.needsUpdate = true; }
          m.opacity = on ? op : 1;
          m.depthWrite = !on;
          m.side = on ? THREE.FrontSide : m.userData._stSide;
        });
        mesh.renderOrder = on ? 2 : 0;
      });
      // eyes stay solid, but are drawn after the head depth (renderOrder 1.5): the near eye shows in its socket, the far
      // eye is hidden behind the head instead of showing through it as a pale patch
      refs.eyeMeshes.forEach(function (mesh) {
        matsOf(mesh).forEach(function (m) { if (m && m.transparent !== on) { m.transparent = on; m.needsUpdate = true; } if (m) { m.opacity = 1; m.depthWrite = true; } });
        mesh.renderOrder = on ? 1.5 : 0;
      });
      // the pole is depth-tested and writes depth while the head is see-through (so the head drawn after it covers
      // the inside part at 70 %); otherwise setPoleOpacity decides as before
      if (refs.verticalPole) matsOf(refs.verticalPole).forEach(function (m) { m.depthWrite = on; });
    }
    // ch1-e (1.2 only): turn the head about the green pole, so the pole stays put while the head spins.
    function setAxisOnPole(on) {
      var off = new THREE.Vector3();
      if (on && refs.verticalPole) {
        root.updateMatrixWorld(true);
        var hgInv = new THREE.Matrix4().copy(root.parent.matrixWorld).invert();
        var pl = refs.verticalPole.getWorldPosition(new THREE.Vector3()).applyMatrix4(hgInv); // pole axis point, head-group space
        off.set(root.position.x - pl.x, 0, root.position.z - pl.z);
      }
      if (!on) root.position.set(0, 0, 0); else root.position.copy(off);
      refs.axisOnPole = !!on;
      root.updateMatrixWorld(true);
    }

    // --- build once ---
    if (skin && refs.neckBone && refs.neckBoneTip) { setupCpuNeckMorph(skin); applyCpuNeckMorph(0, 0, 0); }
    model.updateMatrixWorld(true);
    // planes / poles / eyes follow the skull (neck8n)
    refs.eyeMeshes.forEach(function (m) { if (!m.isSkinnedMesh) attach(m, refs.skullPivot); });
    refs.poles.forEach(function (m) { attach(m, refs.skullPivot); });
    refs.planes.forEach(function (m) { attach(m, refs.skullPivot); });
    model.updateMatrixWorld(true);
    refs.poles.forEach(function (p) { p.visible = false; });
    refs.verticalPole = findVerticalPole();
    if (refs.verticalPole) {
      var op0 = matsOf(refs.verticalPole)[0].opacity;
      refs.poleOrigOpacity = op0 > 0 ? op0 : 1;
    }
    setPlanesOpacity(0);
    setPoleOpacity(0);
    // 1.3y length, scaled to 0.5 so every line ends inside a 390-wide phone frame (judgment call).
    var pullLen0 = Math.max(0.38, maxDim * 0.44), pullLen = pullLen0 * 0.5;
    refs.occipitalLocal = resolveOccipitalLocal();
    var pull = makeScarletPull(pullLen);
    pull.position.copy(refs.occipitalLocal);
    refs.skullPivot.add(pull);
    refs.pullGroup = pull;
    refs.scarlet45Label = pull.userData.label45;
    refs.scarlet90Label = pull.userData.label90;
    setPullModePole();
    hidePullImmediate();
    buildTeachYellowOverlay(pullLen);
    // ch1-e: the yellow dotted line has the same origin, direction and length as the 1.2 red line it replaces.
    // ch1-g: it starts on the pole (same height as before, straight back from the pole, 90 degrees to it)
    root.updateMatrixWorld(true);
    var poleLoc = refs.skullPivot.worldToLocal(refs.verticalPole.getWorldPosition(new THREE.Vector3()));
    var ydExt = Math.max(0, poleLoc.z - refs.occipitalLocal.z);
    var yl = buildYellowDotted(pullLen, ydExt);
    yl.position.set(poleLoc.x, refs.occipitalLocal.y, poleLoc.z);
    refs.skullPivot.add(yl);
    refs.yellowLine = yl; refs.yellowScale = 0; refs.yellow90 = false; refs.skinOpacity = 1;
    // Dec 2026 (Michael, 1.2 hero card): a second yellow dotted line from the same point on the pole, 45 degrees down
    // from the 90 line (45 degrees from the pole), with a 45 tag. Cemented to the head like the 90 line.
    var yl45 = buildYellowDotted(pullLen, ydExt);
    yl45.position.copy(yl.position);
    yl45.rotation.x = -Math.PI / 4;
    yl45.userData.dashes.forEach(function (m) { m.visible = true; });
    yl45.visible = false;
    refs.skullPivot.add(yl45);
    refs.yellowLine45 = yl45; refs.yellow45 = false;
    // Plane line: about 0.55 head widths long; starts on the blue plane above the upper crown.
    var bluePlane = refs.planes[0];
    var blueX = bluePlane ? bluePlane.position.x : 0;
    // true head width across X in skull space (the GLB's AABB is inflated by the mesh's own rotation), and the
    // skull-space box of the head (above the pivot) used for framing.
    var headW = (function () {
      var pos = skin.geometry.attributes.position, v = new THREE.Vector3(), mn = 1e9, mx = -1e9;
      var hb = new THREE.Box3();
      refs.skullPivot.updateWorldMatrix(true, false); skin.updateWorldMatrix(true, false);
      var M = new THREE.Matrix4().copy(refs.skullPivot.matrixWorld).invert().multiply(skin.matrixWorld);
      for (var i = 0; i < pos.count; i += 2) {
        v.fromBufferAttribute(pos, i).applyMatrix4(M); mn = Math.min(mn, v.x); mx = Math.max(mx, v.x);
        if (v.y > 0) hb.expandByPoint(v);
      }
      refs.headBoxLocal = hb.isEmpty() ? null : hb;
      return (mx - mn) > 0 ? (mx - mn) : maxDim * 0.5;
    })();
    var pl = makePlaneLine(headW * 0.55, headW * 0.0135);
    pl.position.set(blueX, refs.topLocal.y + skinSize.y * 0.07, refs.topLocal.z - skinSize.z * 0.16);
    refs.skullPivot.add(pl);
    refs.planeLine = pl;
    setPlaneLineScale(0);
    model.updateMatrixWorld(true);

    // ch1-d: 45 / 90 tags as HTML (>= 16 px, white on black) anchored to the 3D; the sprites only hold the anchor + opacity.
    function spriteAlpha(spr) { return function () { return root.visible && spr && spr.visible ? spr.material.opacity : 0; }; }
    function worldOf(obj) { return function () { return obj.getWorldPosition(new THREE.Vector3()); }; }
    [[refs.scarlet45Label, '45\u00B0'], [refs.scarlet90Label, '90\u00B0']].forEach(function (pair) {
      if (!pair[0]) return;
      pair[0].material.visible = false;
      Stage.addHtmlLabel({ text: pair[1], alpha: spriteAlpha(pair[0]), to: worldOf(refs.pullGroup.userData.tip), from: worldOf(refs.pullGroup), gap: 10 });
    });
    // ch1-e: 90 tag on the yellow dotted line (same white-on-black HTML tag as the old red-line 90)
    // The tag fades out while the line points toward or away from the viewer (spin), so it never floats over the head.
    var _yd = new THREE.Vector3(), _yv = new THREE.Vector3();
    function yellowSideOn() {
      var g = refs.yellowLine;
      _yd.copy(g.userData.dir).transformDirection(g.matrixWorld).normalize();
      _yv.copy(g.getWorldPosition(new THREE.Vector3())).sub(camera.position).normalize();
      var f = Math.sqrt(Math.max(0, 1 - Math.pow(_yd.dot(_yv), 2)));   // 1 = side-on, 0 = end-on
      var u = clamp((f - 0.55) / (0.85 - 0.55), 0, 1);
      return u * u * (3 - 2 * u);
    }
    refs.yellowSideOn = yellowSideOn;
    var _yd2 = new THREE.Vector3(), _yv2 = new THREE.Vector3();
    function yellow45SideOn() {
      var g = refs.yellowLine45;
      _yd2.copy(g.userData.dir).transformDirection(g.matrixWorld).normalize();
      _yv2.copy(g.getWorldPosition(new THREE.Vector3())).sub(camera.position).normalize();
      var f = Math.sqrt(Math.max(0, 1 - Math.pow(_yd2.dot(_yv2), 2)));
      var u = clamp((f - 0.55) / (0.85 - 0.55), 0, 1);
      return u * u * (3 - 2 * u);
    }
    Stage.addHtmlLabel({ text: '45\u00B0', alpha: function () { return root.visible && refs.yellow45 && refs.yellowLine45.visible ? refs.yellowScale * (refs.y45s == null ? 1 : refs.y45s) * yellow45SideOn() : 0; },
      to: worldOf(refs.yellowLine45.userData.tip), from: worldOf(refs.yellowLine45), gap: 8, edge: 24 });
    Stage.addHtmlLabel({ text: '90\u00B0', alpha: function () { return root.visible && refs.yellow90 && refs.yellowLine.visible ? refs.yellowScale * yellowSideOn() : 0; },
      to: worldOf(refs.yellowLine.userData.tip), from: worldOf(refs.yellowLine), gap: 8, edge: 24 });
    if (refs.teachBadge) {
      refs.teachBadge.material.visible = false;
      Stage.addHtmlLabel({ text: '90\u00B0', alpha: function () { return root.visible && refs.teachYellowGroup && refs.teachYellowGroup.visible ? refs.teachBadge.material.opacity : 0; },
        to: worldOf(refs.teachBadge), from: null, gap: 0 });
    }

    // ch1-d: the vertical pole (a very long baked cylinder) fades out softly past the head, so in every pose the
    // visible part stays inside the frame. Material-only change; the GLB geometry is untouched.
    if (refs.verticalPole) {
      var vp = refs.verticalPole; vp.updateMatrix();
      var invP = new THREE.Matrix4().copy(vp.matrix).invert();
      var cY = refs.occipitalLocal.y, half = skinSize.y * 0.52, soft = skinSize.y * 0.16;
      var gC = new THREE.Vector3(0, cY, 0).applyMatrix4(invP).y;
      var gA = Math.abs(new THREE.Vector3(0, cY + half, 0).applyMatrix4(invP).y - gC);
      var gB = Math.abs(new THREE.Vector3(0, cY + half + soft, 0).applyMatrix4(invP).y - gC);
      // visible ends of the pole (for framing): where it has faded to about a third
      refs.poleFitLocal = [new THREE.Vector3(vp.position.x, cY + half + soft * 0.4, vp.position.z), new THREE.Vector3(vp.position.x, cY - half - soft * 0.4, vp.position.z)];
      matsOf(vp).forEach(function (mm) {
        mm.onBeforeCompile = function (shader) {
          shader.uniforms.uFadeC = { value: gC }; shader.uniforms.uFadeA = { value: gA }; shader.uniforms.uFadeB = { value: gB };
          shader.vertexShader = 'varying float vPoleY;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPoleY = position.y;');
          shader.fragmentShader = 'varying float vPoleY;\nuniform float uFadeC;\nuniform float uFadeA;\nuniform float uFadeB;\n' +
            shader.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a *= 1.0 - smoothstep(uFadeA, uFadeB, abs(vPoleY - uFadeC));');
        };
        mm.transparent = true; mm.needsUpdate = true;
      });
    }

    // Dec 2026 (Michael, 1.2 intro card): every pole baked into the head file (the X, Y and Z poles), each fading out
    // softly past the head like the vertical pole. Material-only change; the GLB geometry is untouched.
    // Dec 2026 (Michael, round 3): the side (blue) and front-back (yellow) poles from his file, kept exactly as they are
    // but cut to half their length, measured from the point where the poles cross. The cut is drawn in the shader as a
    // short soft end (a vector varying, so it is exact along the whole cylinder); the geometry is untouched.
    refs.otherPoles = refs.poles.filter(function (p) { return p !== refs.verticalPole; });
    (function () {
      var V3 = THREE.Vector3, vp = refs.verticalPole;
      var H = new V3(vp ? vp.position.x : 0, refs.occipitalLocal.y, vp ? vp.position.z : 0);
      refs.otherPoles.forEach(function (p) {
        p.updateMatrix();
        var hl = H.clone().applyMatrix4(new THREE.Matrix4().copy(p.matrix).invert());
        var m3 = new THREE.Matrix3().setFromMatrix4(p.matrix);
        var pos = p.geometry.attributes.position, v = new V3(), far = 0;
        for (var i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(p.matrix); far = Math.max(far, v.distanceTo(H)); }
        var B = far * 0.75, A = B * 0.9;   // round 4: 50% longer than the half length (0.75 of his file)
        p.material = Array.isArray(p.material) ? p.material.map(function (m) { return m.clone(); }) : p.material.clone();
        matsOf(p).forEach(function (mm) {
          mm.onBeforeCompile = function (shader) {
            shader.uniforms.uHl = { value: hl }; shader.uniforms.uM3 = { value: m3 }; shader.uniforms.uCutA = { value: A }; shader.uniforms.uCutB = { value: B };
            shader.vertexShader = 'uniform vec3 uHl;\nuniform mat3 uM3;\nvarying vec3 vPoleD;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPoleD = uM3 * (position - uHl);');
            shader.fragmentShader = 'uniform float uCutA;\nuniform float uCutB;\nvarying vec3 vPoleD;\n' +
              shader.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a *= 1.0 - smoothstep(uCutA, uCutB, length(vPoleD));');
          };
          mm.customProgramCacheKey = function () { return 'mahd-pole-cut'; };
          mm.transparent = true; mm.needsUpdate = true;
        });
      });
    })();
    function setOtherPolesOpacity(op) {
      (refs.otherPoles || []).forEach(function (p) {
        p.visible = op > 0.001;
        matsOf(p).forEach(function (m) { m.transparent = true; m.opacity = clamp(op, 0, 1); m.depthWrite = false; });
      });
    }

    // ch1-d framing: push / lift / side so the planes (and the 1.3 line) sit fully inside the bright part of the
    // stage for every pose listed (the head moves inside the frame, never out of it).
    function fitPoints(what) {
      var pts = [];
      root.updateMatrixWorld(true);
      if (what.planes) refs.planes.forEach(function (p) {
        if (!p.geometry.boundingBox) p.geometry.computeBoundingBox();
        var b = p.geometry.boundingBox;
        for (var i = 0; i < 8; i++) pts.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(p.matrixWorld));
      });
      if (what.head && refs.headBoxLocal) {
        var hb = refs.headBoxLocal, M = refs.skullPivot.matrixWorld;
        for (var j = 0; j < 8; j++) pts.push(new THREE.Vector3(j & 1 ? hb.max.x : hb.min.x, j & 2 ? hb.max.y : hb.min.y, j & 4 ? hb.max.z : hb.min.z).applyMatrix4(M));
      }
      if (what.pole && refs.poleFitLocal) refs.poleFitLocal.forEach(function (q) { pts.push(refs.skullPivot.localToWorld(q.clone())); });
      if (what.pull && refs.pullGroup) {
        var pg = refs.pullGroup, dl = (refs.pullDirLocal || new THREE.Vector3(0, 0, -1)).clone().normalize();
        pts.push(pg.localToWorld(new THREE.Vector3()), pg.localToWorld(dl.multiplyScalar(pg.userData.pullLen * 1.06)));
      }
      if (what.yline && refs.yellowLine) {
        var yg = refs.yellowLine;
        pts.push(yg.localToWorld(new THREE.Vector3()), yg.localToWorld(yg.userData.dir.clone().multiplyScalar(yg.userData.len * (what.ylineReach || 1.06))));
      }
      if (what.skin && skin) {
        // real skin vertices (every 23rd), for views where the box corners would overstate the head (spin)
        var sp = skin.geometry.attributes.position, sv = new THREE.Vector3(), minY = what.skinMinY;
        skin.updateMatrixWorld(true);
        for (var si = 0; si < sp.count; si += 23) {
          sv.fromBufferAttribute(sp, si).applyMatrix4(skin.matrixWorld);
          if (minY != null && refs.skullPivot.worldToLocal(sv.clone()).y < minY) continue;
          pts.push(sv.clone());
        }
      }
      if (what.planeLine && refs.planeLine) {
        var g = refs.planeLine;
        pts.push(g.localToWorld(new THREE.Vector3()), g.localToWorld(g.userData.dir.clone().multiplyScalar(g.userData.len * 1.04)));
      }
      return pts;
    }
    function fitFrame(view, poses, what, lim) {
      lim = lim || {};
      var xl = lim.x || 0.84, yt = lim.top != null ? lim.top : 0.74, yb = lim.bottom != null ? lim.bottom : -0.6;
      var hg = root.parent, keepRot = hg.rotation.clone(), keepPose = poseKey;
      var keep = { push: frame.push, lift: frame.lift, side: frame.side };
      var pts = [];
      // ch1-e: view may be a list of views (spin screens: every yaw the head can turn to); each may carry its own poses
      (Array.isArray(view) ? view : [view]).forEach(function (vw) {
        (vw.poses || poses || ['neutral']).forEach(function (pk) {
          setPoseImmediate(pk);
          hg.rotation.set(vw.pitch || 0, vw.yaw, 0);
          hg.updateMatrixWorld(true);
          pts = pts.concat(fitPoints(what || { planes: true }));
        });
      });
      setPoseImmediate(keepPose); hg.rotation.copy(keepRot); hg.updateMatrixWorld(true);
      var f = { push: 1, lift: 0, side: 0 }, vfov = camera.fov * DEG;
      for (var it = 0; it < 6; it++) {
        frame.push = f.push; frame.lift = f.lift; frame.side = f.side; applyFrame(); camera.updateMatrixWorld(true);
        var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
        pts.forEach(function (w) { var q = w.clone().project(camera); minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y); });
        var sc = Math.max((maxX - minX) / (2 * xl), (maxY - minY) / (yt - yb));
        var d = frame.dist * f.push;
        f.lift += ((maxY + minY) / 2 - (yt + yb) / 2) * Math.tan(vfov / 2) * d;
        f.side += ((maxX + minX) / 2) / 2;
        f.push *= sc;
      }
      frame.push = keep.push; frame.lift = keep.lift; frame.side = keep.side; applyFrame();
      return { push: +f.push.toFixed(4), lift: +f.lift.toFixed(4), side: +f.side.toFixed(4) };
    }

    var api = {
      key: 'lines', root: root, homeDist: 0, homeY: 0, refs: refs,
      fit: function () { api.homeDist = fitDistance(skinSize.y * 1.55, skinSize.z * 1.9, 1.0); },
      // Clean slate: upright, nothing extra on the head.
      reset: function () {
        Object.keys(fadeToks).forEach(function (k) { fadeToks[k]++; });
        planeLineTok++;
        hideTeachOverlayImmediate();
        hidePullImmediate();
        setPullModePole();
        setPlaneLineScale(0);
        setPoleOpacity(0); setOtherPolesOpacity(0);
        setPlanesOpacity(0);
        setPoseImmediate('neutral');
        yellowTok++; y45Tok++; refs.yellow45 = false; refs.y45s = 1; setYellowScale(0); refs.yellow90 = false; setYellowOnTop(false);
        setSeeThrough(1);
        setAxisOnPole(false);
        Stage.kick();
      },
      // ch1-e (1.2)
      drawYellow: function (dur) { return drawYellow(dur == null ? PULL_DRAW_MS : dur); },
      yellowOnTop: function (on) { setYellowOnTop(on); Stage.kick(); },
      showYellowNow: function () { yellowTok++; setYellowScale(1); Stage.kick(); },
      yellow90: function (on) { refs.yellow90 = !!on; Stage.kick(); },
      // Dec 2026: all baked poles (X, Y, Z) at once, for the 1.2 intro card
      // Dec 2026 (1.3 recap): set the materials once, then each panel only switches what is visible (no material changes per frame)
      trioSetup: function (planeOp) { setPlanesOpacity(planeOp); setPoleOpacity(1); setOtherPolesOpacity(1); Stage.kick(); },
      trioLook: function (look) {
        refs.planes.forEach(function (p) { p.visible = look === 'planes'; });
        refs.poles.forEach(function (p) { p.visible = look === 'poles'; });
      },
      showAllPoles: function (op) { setPoleOpacity(op); setOtherPolesOpacity(op); Stage.kick(); return (refs.otherPoles || []).length + (refs.verticalPole ? 1 : 0); },
      drawYellow45: function (dur) { return drawYellow45(dur == null ? PULL_DRAW_MS : dur); },
      yellow45: function (on, waitToDraw) { refs.yellow45 = !!on; if (waitToDraw) { y45Tok++; refs.y45s = 0; } setYellowScale(refs.yellowScale); Stage.kick(); },
      seeThrough: function (to, dur) { return fadeValue('see', refs.skinOpacity, to, dur, setSeeThrough); },
      axisOnPole: function (on) { setAxisOnPole(on); Stage.kick(); },
      seeThroughFactor: SEE_THROUGH_FACTOR,
      // QA: the yellow dotted line and the green pole, measured
      yellowInfo: function () {
        var g = refs.yellowLine; if (!g) return null;
        root.updateMatrixWorld(true);
        var rect = canvas.getBoundingClientRect();
        function css(v) { var q = v.clone().project(camera); return [+(rect.left + (q.x + 1) / 2 * rect.width).toFixed(1), +(rect.top + (1 - q.y) / 2 * rect.height).toFixed(1)]; }
        var o = g.localToWorld(new THREE.Vector3()), e = g.localToWorld(g.userData.dir.clone().multiplyScalar(g.userData.len));
        var dW = e.clone().sub(o).normalize();
        var poleW = new THREE.Vector3(0, 1, 0).transformDirection(refs.skullPivot.matrixWorld).normalize();
        var vis = g.userData.dashes.filter(function (m) { return m.visible; }).length;
        var pxPerUnit = Math.hypot(css(e)[0] - css(o)[0], css(e)[1] - css(o)[1]) / g.userData.len;
        return { start: css(o), end: css(e), color: '#' + g.userData.mat.color.getHexString().toUpperCase(), dashes: g.userData.dashes.length, visibleDashes: vis,
          startToPoleAxis: (function () { var vp = refs.verticalPole; if (!vp) return null; var pp = vp.getWorldPosition(new THREE.Vector3()), ax = new THREE.Vector3(0, 1, 0).transformDirection(vp.matrixWorld).normalize();
            var v = o.clone().sub(pp); return +v.sub(ax.multiplyScalar(v.dot(ax))).length().toFixed(5); })(),
          startPoleScreen: (function () { var vp = refs.verticalPole; if (!vp) return null; var pp = vp.getWorldPosition(new THREE.Vector3()), ax = new THREE.Vector3(0, 1, 0).transformDirection(vp.matrixWorld).normalize();
            var v = o.clone().sub(pp); return css(pp.clone().add(ax.multiplyScalar(v.dot(ax)))); })(), onTop: !!refs.yellowOnTop, ext: g.userData.ext,
          scale: refs.yellowScale, tag90: refs.yellow90, angleToPoleDeg: +(Math.acos(Math.min(1, Math.abs(dW.dot(poleW)))) / DEG).toFixed(2),
          dashLen: g.userData.dash, gapLen: g.userData.gap, radius: g.userData.radius, len: g.userData.len, depthTest: g.userData.mat.depthTest };
      },
      poleInfo: function () {
        var vp = refs.verticalPole; if (!vp) return null;
        root.updateMatrixWorld(true);
        var mat = matsOf(vp)[0];
        // pole axis vs head: where the pole axis passes through the head's own top and bottom (skull space)
        var pLocal = refs.skullPivot.worldToLocal(vp.getWorldPosition(new THREE.Vector3()));
        var hb = refs.headBoxLocal;
        var inside = !!hb && pLocal.x > hb.min.x && pLocal.x < hb.max.x && pLocal.z > hb.min.z && pLocal.z < hb.max.z;
        var axisW = new THREE.Vector3(0, 1, 0).transformDirection(vp.matrixWorld).normalize();
        var upW = new THREE.Vector3(0, 1, 0).transformDirection(refs.skullPivot.matrixWorld).normalize();
        var hgInv = new THREE.Matrix4().copy(root.parent.matrixWorld).invert();
        var pHg = vp.getWorldPosition(new THREE.Vector3()).applyMatrix4(hgInv);
        return { node: vp.name, material: mat.name, color: '#' + mat.color.getHexString().toUpperCase(), opacity: +(vp.visible ? mat.opacity : 0).toFixed(3),
          radiusLocal: +(vp.scale.x).toFixed(4), insideHead: inside, poleInSkull: pLocal.toArray().map(function (v) { return +v.toFixed(3); }),
          headBox: hb ? [hb.min.toArray(), hb.max.toArray()].map(function (a) { return a.map(function (v) { return +v.toFixed(2); }); }) : null,
          tiltDeg: +(Math.acos(Math.min(1, Math.abs(axisW.dot(upW)))) / DEG).toFixed(2), offAxis: +Math.hypot(pHg.x, pHg.z).toFixed(4), axisOnPole: !!refs.axisOnPole,
          poles: refs.poles.map(function (p) { return p.name + '/' + matsOf(p)[0].name; }),
          // visible ends of the pole on screen (CSS px), for the in-frame checks
          screen: (refs.poleFitLocal || []).map(function (q) { var w = refs.skullPivot.localToWorld(q.clone()).project(camera), r = canvas.getBoundingClientRect();
            return [+(r.left + (w.x + 1) / 2 * r.width).toFixed(1), +(r.top + (1 - w.y) / 2 * r.height).toFixed(1)]; }) };
      },
      skinOpacity: function () { return refs.skinOpacity; },
      skinMatOpacity: function () { return matsOf(refs.skinMeshes[0])[0].opacity; },
      pose: function (key, dur) { return animateNeckTo(key, dur); },
      flexHold: function () { if (neckAnim && neckAnim.resolve) { var r = neckAnim.resolve; neckAnim = null; r(); } },
      flexBy: function (df) { setFlex(flexValue() + df); Stage.kick(); },
      flexSet: function (f) { setFlex(f); Stage.kick(); },
      flexValue: flexValue,
      flexInfo: function () { root.updateMatrixWorld(true); return { faceUp: +new THREE.Vector3(0, 0, 1).transformDirection(refs.skullPivot.matrixWorld).y.toFixed(4), morph: { pitchDeg: +(refs.morph.pitch / DEG).toFixed(3), rollDeg: +((refs.morph.roll || 0) / DEG).toFixed(3) }, planeWorld: refs.planes[0].getWorldPosition(new THREE.Vector3()).toArray().map(function (v) { return +v.toFixed(4); }) }; },
      flex2: function (f, r) { setFlex2(f, r); Stage.kick(); },
      flexValues: function () { return refs.morph ? { f: pitchToFlex(refs.morph.pitch), r: (refs.morph.roll || 0) / ROLL_FULL } : { f: 0, r: 0 }; },
      poseNow: function (key) { setPoseImmediate(key); Stage.kick(); },
      poseKey: function () { return poseKey; },
      fadePole: function (to, dur) { var from = refs.verticalPole ? matsOf(refs.verticalPole)[0].opacity * (refs.verticalPole.visible ? 1 : 0) : 0; return fadeValue('pole', from, to * refs.poleOrigOpacity, dur, setPoleOpacity); },
      fadePlanes: function (to, dur) { return fadeValue('planes', planeOpacity, to, dur, setPlanesOpacity); },
      drawPull: function (delay) {
        setPullModePole();
        return (delay ? Stage.wait(delay) : Promise.resolve()).then(drawPull);
      },
      showPullNow: function () { setPullLengthScale(1); Stage.kick(); },
      hidePull: function () { hidePullImmediate(); Stage.kick(); },
      captureFloor: captureFloorPullLocal,
      drawPullKeepDir: function () { return drawPull(); },
      setPullPole: setPullModePole,
      teachOverlay: showTeachOverlay,
      hideTeach: hideTeachOverlayImmediate,
      label90: function (on) { setLabel90(on); Stage.kick(); },
      drawPlaneLine: drawPlaneLine,
      fitFrame: fitFrame,
      planeLineInfo: function () {
        var g = refs.planeLine; if (!g) return null;
        root.updateMatrixWorld(true);
        var rect = canvas.getBoundingClientRect();
        function css(v) { var q = v.clone().project(camera); return [rect.left + (q.x + 1) / 2 * rect.width, rect.top + (1 - q.y) / 2 * rect.height]; }
        var o = g.localToWorld(new THREE.Vector3()), e = g.localToWorld(g.userData.dir.clone().multiplyScalar(g.userData.len));
        // 90-degree check in 3D: line direction vs blue-plane normal (both in world space)
        var nW = new THREE.Vector3(1, 0, 0).transformDirection(refs.planes[0].matrixWorld).normalize();
        var dW = e.clone().sub(o).normalize();
        return { start: css(o), end: css(e), lenPx: Math.hypot(css(e)[0] - css(o)[0], css(e)[1] - css(o)[1]),
          angleToPlaneNormalDeg: +(Math.acos(Math.min(1, Math.abs(nW.dot(dW)))) / DEG).toFixed(2), scale: refs.planeLineScale,
          marker: !!(g.userData.marker && g.userData.marker.visible), markerFlag: SHOW_RIGHT_ANGLE_MARKER };
      },
      showPlaneLineNow: function () { setPlaneLineScale(1); Stage.kick(); },
      angle: anglePullToPole,
      pullDir: function () { return refs.pullDirLocal ? refs.pullDirLocal.toArray() : null; },
      state: function () {
        return { pose: poseKey, pullScale: refs.pullLenScale, pullMode: refs.pullMode, angle: anglePullToPole(),
          pole: refs.verticalPole ? +(refs.verticalPole.visible ? matsOf(refs.verticalPole)[0].opacity : 0).toFixed(2) : null,
          planes: +planeOpacity.toFixed(2), planeLine: refs.planeLineScale, ghost: refs.teachForcedGhost,
          yellow: refs.yellowScale, yellow90: refs.yellow90, skinOpacity: refs.skinOpacity, axisOnPole: !!refs.axisOnPole,
          planeNames: refs.planes.map(function (p) { return p.name + '/' + matsOf(p)[0].name; }) };
      }
    };
    api.fit();
    return api;
  }


  /* =================================================================
   * PLANE HEADS (ch1-i, 1.3): Michael's three GLBs (blue vertical plane, green vertical plane, yellow horizontal plane).
   * Each file is a head (same neck bones as head.glb), one plane ("Cube") and a few hundred hair-strand cylinders.
   * The head is flexed with the same CPU neck morph as the lines head (pitch = up / down, roll = right / left); the plane and
   * the strands are cemented to the skull pivot, so they move with the head. The strands are merged into one mesh at load
   * (same material, same shape, no change to the file) so a phone draws one object instead of several hundred.
   * ================================================================= */
  var PLANE_OPACITY = 0.7;      // ch1-i: 30% see-through
  var ROLL_FULL = 40 * DEG;     // right / left slider, same as the tilt poses
  function setupPlaneHead(gltf, key) {
    var model = gltf.scene;
    var root = new THREE.Group(); root.name = 'PlaneHeadRoot_' + key;
    root.add(model);
    headGroup.add(root);
    var refs = { planes: [], strands: [], skinMeshes: [], eyeMeshes: [], neckBone: null, neckBoneTip: null, scalpRoot: null,
      skullPivot: null, morph: null, strandMesh: null };
    var neckNeutralQ = null, tipNeutralQ = null;
    model.traverse(function (obj) {
      var n = normalizeName(obj.name);
      if (n === 'neckbone') refs.neckBone = obj;
      if (n === 'neckbone001') refs.neckBoneTip = obj;
      if (n === 'scalp') refs.scalpRoot = obj;
      if (!obj.isMesh) return;
      var mj = matsOf(obj).map(function (m) { return normalizeName(m && m.name); }).join('|');
      if (mj.indexOf('hair') === 0) refs.strands.push(obj);
      else if (mj.indexOf('eyes') === 0) refs.eyeMeshes.push(obj);
      else if (mj.indexOf('head') === 0) refs.skinMeshes.push(obj);
      else refs.planes.push(obj);   // "Vertical Plane 1" (blue), "Verrtical Plane 2" (green), "Material" (yellow)
    });
    if (refs.scalpRoot) refs.scalpRoot.visible = false;
    refs.skinMeshes.forEach(function (m) {
      matsOf(m).forEach(function (mm) {
        if (!mm || !mm.color) return;
        mm.color.setHex(LINES_SKIN_GREY); mm.roughness = 1.0; mm.metalness = 0.0; mm.needsUpdate = true;
      });
    });
    var skin = refs.skinMeshes[0];
    var skinBox = new THREE.Box3().setFromObject(skin);
    var center = skinBox.getCenter(new THREE.Vector3());
    var skinSize = skinBox.getSize(new THREE.Vector3());
    model.position.sub(center);
    model.updateMatrixWorld(true);
    if (refs.neckBone) neckNeutralQ = refs.neckBone.quaternion.clone();
    if (refs.neckBoneTip) tipNeutralQ = refs.neckBoneTip.quaternion.clone();

    // --- CPU neck morph (same maths as the lines head) ---
    var morph = null, skullPivot = null;
    (function () {
      var mesh = skin;
      mesh.updateWorldMatrix(true, false); refs.neckBone.updateWorldMatrix(true, false); refs.neckBoneTip.updateWorldMatrix(true, false);
      var bw = new THREE.Vector3(), tw = new THREE.Vector3();
      refs.neckBone.getWorldPosition(bw); refs.neckBoneTip.getWorldPosition(tw);
      var inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
      var bl = bw.clone().applyMatrix4(inv), tl = tw.clone().applyMatrix4(inv);
      var cx = (bl.x + tl.x) * 0.5, cz = (bl.z + tl.z) * 0.5, yBase = bl.y, yTip = tl.y, ySpan = Math.max(1e-4, yTip - yBase);
      var g = mesh.geometry; if (!g.attributes.normal) g.computeVertexNormals();
      var joints = []; for (var i = 0; i < CHAIN_COUNT; i++) joints.push(new THREE.Vector3(cx, yBase + ySpan * (i / (CHAIN_COUNT - 1)), cz));
      skullPivot = new THREE.Object3D(); skullPivot.name = 'SkullPivot';
      skullPivot.position.set(cx, yTip, cz);
      mesh.parent.add(skullPivot);
      refs.skullPivot = skullPivot;
      morph = refs.morph = { mesh: mesh, restPos: new Float32Array(g.attributes.position.array), restNrm: new Float32Array(g.attributes.normal.array),
        joints: joints, yBase: yBase, yTip: yTip, ySpan: ySpan, pitch: 0, yaw: 0, roll: 0 };
    })();
    var _q = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'XYZ');
    var _t0 = new THREE.Vector3(), _t1 = new THREE.Vector3(), _n0 = new THREE.Vector3(), _n1 = new THREE.Vector3(), _ro = new THREE.Vector3();
    var jointDef = [], cumQ = [];
    for (var ji = 0; ji < CHAIN_COUNT; ji++) { jointDef.push(new THREE.Vector3()); cumQ.push(new THREE.Quaternion()); }
    function applyMorph(pitch, yaw, roll) {
      var m = morph; m.pitch = pitch; m.yaw = yaw; m.roll = roll || 0;
      var posAttr = m.mesh.geometry.attributes.position, nrmAttr = m.mesh.geometry.attributes.normal;
      var P = posAttr.array, Nn = nrmAttr.array, rp = m.restPos, rn = m.restNrm, joints = m.joints, N = CHAIN_COUNT;
      jointDef[0].copy(joints[0]); _q.identity();
      for (var j = 0; j < N; j++) {
        _e.set(pitch * CHAIN_SHARES[j], yaw * CHAIN_SHARES[j], (roll || 0) * CHAIN_SHARES[j], 'XYZ');
        _dq.setFromEuler(_e); _q.multiply(_dq); cumQ[j].copy(_q);
        if (j < N - 1) { _ro.subVectors(joints[j + 1], joints[j]).applyQuaternion(_q); jointDef[j + 1].copy(jointDef[j]).add(_ro); }
      }
      for (var i = 0, cnt = posAttr.count; i < cnt; i++) {
        var i3 = i * 3, rx = rp[i3], ry = rp[i3 + 1], rz = rp[i3 + 2];
        var h = ry <= m.yBase ? 0 : (ry >= m.yTip ? 1 : (ry - m.yBase) / m.ySpan);
        if (h <= 0.0001) { P[i3] = rx; P[i3 + 1] = ry; P[i3 + 2] = rz; Nn[i3] = rn[i3]; Nn[i3 + 1] = rn[i3 + 1]; Nn[i3 + 2] = rn[i3 + 2]; continue; }
        var he = h * h * (3 - 2 * h), f = he * (N - 1);
        var a0 = Math.min(N - 2, Math.floor(f)), a1 = a0 + 1, w1 = h >= 1 ? 1 : (f - a0), w0 = 1 - w1;
        _t0.set(rx, ry, rz).sub(joints[a0]).applyQuaternion(cumQ[a0]).add(jointDef[a0]);
        _t1.set(rx, ry, rz).sub(joints[a1]).applyQuaternion(cumQ[a1]).add(jointDef[a1]);
        _t0.multiplyScalar(w0).add(_t1.multiplyScalar(w1));
        _n0.set(rn[i3], rn[i3 + 1], rn[i3 + 2]).applyQuaternion(cumQ[a0]);
        _n1.set(rn[i3], rn[i3 + 1], rn[i3 + 2]).applyQuaternion(cumQ[a1]);
        _n0.multiplyScalar(w0).add(_n1.multiplyScalar(w1)).normalize();
        P[i3] = _t0.x; P[i3 + 1] = _t0.y; P[i3 + 2] = _t0.z; Nn[i3] = _n0.x; Nn[i3 + 1] = _n0.y; Nn[i3 + 2] = _n0.z;
      }
      posAttr.needsUpdate = true; nrmAttr.needsUpdate = true;
      m.mesh.geometry.computeBoundingSphere();
      skullPivot.quaternion.copy(cumQ[N - 1]); skullPivot.position.copy(jointDef[N - 1]);
    }
    function attach(child, parent) {
      parent.updateWorldMatrix(true, false); child.updateWorldMatrix(true, false);
      var inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
      var local = new THREE.Matrix4().multiplyMatrices(inv, child.matrixWorld);
      if (child.parent) child.parent.remove(child);
      parent.add(child);
      local.decompose(child.position, child.quaternion, child.scale);
      child.updateMatrix();
    }
    function eq(p, y, r) { _e.set(p || 0, y || 0, r || 0, 'XYZ'); return new THREE.Quaternion().setFromEuler(_e); }
    // f: +1 full Down .. -1 full Up (same range as the 1.2 flex); r: +1 full tilt right .. -1 full tilt left
    var flexF = 0, flexR = 0;
    function setFlex2(f, r) {
      flexF = clamp(f, -1, 1); flexR = clamp(r, -1, 1);
      var p = flexF >= 0 ? flexF * POSES.chinDown.pitch : flexF * -POSES.chinUp.pitch, rl = flexR * ROLL_FULL, bs = CHAIN_SHARES[0], ts = 1 - bs;
      applyMorph(p, 0, rl);
      if (refs.neckBone && neckNeutralQ) refs.neckBone.quaternion.copy(neckNeutralQ).multiply(eq(p * bs, 0, rl * bs));
      if (refs.neckBoneTip && tipNeutralQ) refs.neckBoneTip.quaternion.copy(tipNeutralQ).multiply(eq(p * ts, 0, rl * ts));
      root.updateMatrixWorld(true);
    }
    applyMorph(0, 0, 0);
    model.updateMatrixWorld(true);

    // eyes and the plane follow the skull; the strands are merged into one mesh that follows the skull
    refs.eyeMeshes.forEach(function (m) { if (!m.isSkinnedMesh) attach(m, skullPivot); });
    refs.planes.forEach(function (m) { attach(m, skullPivot); });
    (function mergeStrands() {
      if (!refs.strands.length) return;
      skullPivot.updateMatrixWorld(true);
      var inv = new THREE.Matrix4().copy(skullPivot.matrixWorld).invert(), tmp = new THREE.Matrix4();
      var nv = 0, ni = 0;
      refs.strands.forEach(function (m) { nv += m.geometry.attributes.position.count; ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; });
      var P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), I = new Uint32Array(ni), vo = 0, io = 0;
      var v = new THREE.Vector3(), nm = new THREE.Matrix3();
      var sinfo = [];
      refs.strands.forEach(function (m) {
        m.updateWorldMatrix(true, false);
        tmp.multiplyMatrices(inv, m.matrixWorld); nm.getNormalMatrix(tmp);
        var rec = { v0: vo, i0: io, minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 };
        var g = m.geometry, pa = g.attributes.position, na = g.attributes.normal;
        for (var i = 0; i < pa.count; i++) {
          v.fromBufferAttribute(pa, i).applyMatrix4(tmp); P[(vo + i) * 3] = v.x; P[(vo + i) * 3 + 1] = v.y; P[(vo + i) * 3 + 2] = v.z;
          rec.minX = Math.min(rec.minX, v.x); rec.maxX = Math.max(rec.maxX, v.x); rec.minZ = Math.min(rec.minZ, v.z); rec.maxZ = Math.max(rec.maxZ, v.z);
          if (na) { v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); Nn[(vo + i) * 3] = v.x; Nn[(vo + i) * 3 + 1] = v.y; Nn[(vo + i) * 3 + 2] = v.z; }
        }
        if (g.index) for (var k = 0; k < g.index.count; k++) I[io++] = g.index.getX(k) + vo; else for (var k2 = 0; k2 < pa.count; k2++) I[io++] = vo + k2;
        rec.vn = pa.count; rec.iN = io - rec.i0; rec.cx = (rec.minX + rec.maxX) / 2; rec.cz = (rec.minZ + rec.maxZ) / 2; sinfo.push(rec);
        vo += pa.count;
      });
      refs.strandData = { P: P, N: Nn, I: I, info: sinfo };
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); geo.setIndex(new THREE.BufferAttribute(I, 1));
      geo.computeBoundingBox(); geo.computeBoundingSphere();
      var mat = matsOf(refs.strands[0])[0];
      var merged = new THREE.Mesh(geo, mat); merged.name = 'StrandsMerged'; merged.frustumCulled = false;
      refs.strands.forEach(function (m) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); });
      skullPivot.add(merged); refs.strandMesh = merged;
    })();
    // planes: 30% see-through, seen from both sides, never writing depth (so the head and the strands show through)
    function setPlaneLook(op) {
      refs.planes.forEach(function (p) { matsOf(p).forEach(function (m) { m.transparent = op < 0.999; m.opacity = op; m.depthWrite = op >= 0.999; m.side = THREE.DoubleSide; m.needsUpdate = true; }); });
    }
    setPlaneLook(PLANE_OPACITY);
    refs.planes.forEach(function (p) { p.renderOrder = 3; });
    model.updateMatrixWorld(true);

    // ch1-j (Michael, confirmed): screen 6 shows the hair as two curtains at the SIDES of the face, hanging DOWN from the yellow plane
    // past the ears (his Blender picture). Same strands from a.glb, split by position into a left and a right group, flipped about the
    // plane, shortened and moved out to the ears by code; both groups are children of the skull pivot, so they move with the head.
    var CURT = { xMin: 1.9, zMin: -1.8, zMax: 2.6, shift: 1.4, len: 0.72 };   // strands with |x| >= xMin and z in range; shift = move outward; len = share of the strand length kept (scale)
    var curtains = null, curtainsOn = false;
    function planeLocalY() { var p = refs.planes[0]; if (!p.geometry.boundingBox) p.geometry.computeBoundingBox(); p.updateMatrix(); return p.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(p.matrix).y; }
    function buildCurtains() {
      var D = refs.strandData, mat = refs.strandMesh.material, y0 = planeLocalY(), out = [];
      [-1, 1].forEach(function (side) {
        var sel = D.info.filter(function (r) { return side * r.cx >= CURT.xMin && r.cz >= CURT.zMin && r.cz <= CURT.zMax; });
        var nv = 0, ni = 0; sel.forEach(function (r) { nv += r.vn; ni += r.iN; });
        var P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), I = new Uint32Array(ni), vo = 0, io = 0;
        sel.forEach(function (r) {
          for (var k = 0; k < r.vn * 3; k++) { P[vo * 3 + k] = D.P[r.v0 * 3 + k]; N[vo * 3 + k] = D.N[r.v0 * 3 + k]; }
          for (var j = 0; j < r.iN; j++) I[io + j] = D.I[r.i0 + j] - r.v0 + vo;
          vo += r.vn; io += r.iN;
        });
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
        g.computeBoundingBox(); g.computeBoundingSphere();
        var m = new THREE.Mesh(g, mat); m.name = side < 0 ? 'CurtainLeft' : 'CurtainRight'; m.frustumCulled = false; m.visible = false;
        m.userData.side = side < 0 ? 'left' : 'right'; m.userData.count = sel.length;
        // flip about the plane (y' = y0 - k (y - y0)), keep the first CURT.len of the length, and move out to the ears
        var k = CURT.len; m.scale.set(1, -k, 1); m.position.set(side * CURT.shift, y0 * (1 + k), 0); m.updateMatrix();
        skullPivot.add(m); out.push(m);
      });
      return out;
    }
    function setCurtains(on) {
      curtainsOn = !!on; if (!refs.strandMesh) return;
      if (curtainsOn && !curtains) curtains = buildCurtains();
      refs.strandMesh.visible = !curtainsOn;
      if (curtains) curtains.forEach(function (m) { m.visible = curtainsOn; });
      root.updateMatrixWorld(true);
    }
    var earXc = null;
    function earX() {
      if (earXc == null) { var y0 = planeLocalY(), rp = morph.restPos, mx = 0, oy = skullPivot.position.y; for (var i = 0; i < rp.length; i += 3) { var y = rp[i + 1] - oy; if (y > y0 - 2.5 && y < y0 + 1) mx = Math.max(mx, Math.abs(rp[i])); } earXc = mx; }
      return earXc;
    }
    function strandInfo() {
      var y0 = planeLocalY();
      if (!curtainsOn) { var b = refs.strandMesh.geometry.boundingBox, c = (b.min.y + b.max.y) / 2; return { mode: 'all', side: c > y0 ? 'above' : 'below', planeY: +y0.toFixed(3) }; }
      return { mode: 'curtains', planeY: +y0.toFixed(3), earX: +earX().toFixed(3), groups: curtains.map(function (m) {
        var b = m.geometry.boundingBox.clone().applyMatrix4(m.matrix); return { side: m.userData.side, n: m.userData.count, x: [+b.min.x.toFixed(3), +b.max.x.toFixed(3)], y: [+b.min.y.toFixed(3), +b.max.y.toFixed(3)], z: [+b.min.z.toFixed(3), +b.max.z.toFixed(3)], visible: m.visible }; }) };
    }
    function planeColorHex(p) { return '#' + matsOf(p)[0].color.clone().convertLinearToSRGB().getHexString().toUpperCase(); }
    function fitPoints(what) {
      var pts = [], sv = new THREE.Vector3();
      root.updateMatrixWorld(true);
      refs.planes.forEach(function (p) {
        if (!p.geometry.boundingBox) p.geometry.computeBoundingBox();
        var b = p.geometry.boundingBox;
        for (var i = 0; i < 8; i++) pts.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(p.matrixWorld));
      });
      [refs.strandMesh].concat(curtains || []).forEach(function (sm) { if (!sm || !sm.visible) return; var sb = sm.geometry.boundingBox; for (var j = 0; j < 8; j++) pts.push(new THREE.Vector3(j & 1 ? sb.max.x : sb.min.x, j & 2 ? sb.max.y : sb.min.y, j & 4 ? sb.max.z : sb.min.z).applyMatrix4(sm.matrixWorld)); });
      var sp = skin.geometry.attributes.position; skin.updateMatrixWorld(true);
      for (var si = 0; si < sp.count; si += 29) pts.push(sv.fromBufferAttribute(sp, si).applyMatrix4(skin.matrixWorld).clone());
      return pts;
    }
    function fitFrame(views, poses, what, lim) {
      lim = lim || {};
      var xl = lim.x || 0.8, yt = lim.top != null ? lim.top : 0.72, yb = lim.bottom != null ? lim.bottom : -0.6;
      var hg = root.parent, keepRot = hg.rotation.clone(), keepF = flexF, keepR = flexR, keep = { push: frame.push, lift: frame.lift, side: frame.side };
      var pts = [];
      views.forEach(function (vw) {
        (vw.flex || [[0, 0]]).forEach(function (fr) {
          setFlex2(fr[0], fr[1]); hg.rotation.set(vw.pitch || 0, vw.yaw, 0); hg.updateMatrixWorld(true);
          pts = pts.concat(fitPoints());
        });
      });
      setFlex2(keepF, keepR); hg.rotation.copy(keepRot); hg.updateMatrixWorld(true);
      var f = { push: 1, lift: 0, side: 0 }, vfov = camera.fov * DEG;
      for (var it = 0; it < 6; it++) {
        frame.push = f.push; frame.lift = f.lift; frame.side = f.side; applyFrame(); camera.updateMatrixWorld(true);
        var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
        pts.forEach(function (w) { var q = w.clone().project(camera); minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y); });
        var sc = Math.max((maxX - minX) / (2 * xl), (maxY - minY) / (yt - yb)), d = frame.dist * f.push;
        f.lift += ((maxY + minY) / 2 - (yt + yb) / 2) * Math.tan(vfov / 2) * d; f.side += ((maxX + minX) / 2) / 2; f.push *= sc;
      }
      frame.push = keep.push; frame.lift = keep.lift; frame.side = keep.side; applyFrame();
      return { push: +f.push.toFixed(4), lift: +f.lift.toFixed(4), side: +f.side.toFixed(4) };
    }
    var api = {
      key: key, root: root, homeDist: 0, homeY: 0, refs: refs, isPlaneHead: true,
      fit: function () { api.homeDist = fitDistance(skinSize.y * 1.55, skinSize.z * 1.9, 1.0); },
      reset: function () { setCurtains(false); setFlex2(0, 0); Stage.kick(); },
      curtains: function (on) { setCurtains(on); Stage.kick(); },
      flex2: function (f, r) { setFlex2(f, r); Stage.kick(); },
      flexValues: function () { return { f: flexF, r: flexR }; },
      fitFrame: fitFrame,
      info: function () {
        root.updateMatrixWorld(true);
        return { key: key, faceUp: +new THREE.Vector3(0, 0, 1).transformDirection(refs.skullPivot.matrixWorld).y.toFixed(4), planes: refs.planes.map(function (p) { var mm = matsOf(p)[0]; return { name: p.name, material: mm.name, hex: planeColorHex(p), opacity: +mm.opacity.toFixed(3), transparent: mm.transparent, depthWrite: mm.depthWrite, side: mm.side }; }),
          morph: { pitchDeg: +(morph.pitch / DEG).toFixed(3), rollDeg: +(morph.roll / DEG).toFixed(3) },
          planeWorld: refs.planes[0].getWorldPosition(new THREE.Vector3()).toArray().map(function (v) { return +v.toFixed(4); }),
          strands: strandInfo(),
          strandMeshes: refs.strandMesh ? 1 : 0, strandTris: refs.strandMesh ? refs.strandMesh.geometry.index.count / 3 : 0, flex: { f: flexF, r: flexR },
          skinHex: '#' + matsOf(skin)[0].color.getHexString().toUpperCase() };
      },
      state: function () { return { flex: { f: flexF, r: flexR }, planeOpacity: matsOf(refs.planes[0])[0].opacity }; }
    };
    api.fit();
    return api;
  }

  Stage.refit = function () {
    Object.keys(models).forEach(function (k) { models[k].fit(); });
    if (currentKey) { frame.dist = models[currentKey].homeDist; applyFrame(); Stage.kick(); }
  };

  Stage.wait = function (ms) {
    return new Promise(function (r) { setTimeout(r, reduced ? Math.min(ms, 50) : ms); });
  };

  window.MahdStage = Stage;
})();

