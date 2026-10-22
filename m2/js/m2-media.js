/* Glass media (build m2-a, step 3). Byte copies from from-glass/ (sha256 in module2/ASSET-SHA256.txt).
   3D: three r128 + GLTFLoader + OrbitControls (copied from Chapter 1 js/vendor) are loaded on demand,
   and each GLB is fetched only when its 3D view is on screen. m2-c: slow auto-spin (Chapter 1 values). m2-d: one viewer per view kept per screen; touch = pan-y + sideways turn. */
(function () {
  var C = window.M2_CONFIG, U = window.M2UI, B = 'assets/';
  var SQ = C.squareModels === 'book' ? { vertical: '90FromVerticalBACK.glb', verticalSides: '90FromVertical_SIDES.glb', horizontal: '90FromHorizontalTOP.glb' } : null;
  var X = window.M2Media = {
    // 9 silhouettes: book diagram + phone photo + model (Glass README table 4)
    SIL: {
      'square:lines': { d: 'square-lines__droppedImage-15.png', p: 'square-lines.jpg', m: 'SqrLinePlane.glb' },
      'round:lines': { d: 'round-lines__droppedImage-16.png', p: 'round-lines.jpg', m: 'round.glb' },
      'triangle:lines': { d: 'triangle-lines__droppedImage-17.png', p: 'triangle-lines.jpg', m: 'triangle.glb' },
      'square:graduation': { d: 'square-graduation__droppedImage-22.png', p: 'square-graduation.jpg', m: 'VGradSqr.glb' },
      'round:graduation': { d: 'round-graduation__droppedImage-1.png', p: 'round-graduation.jpg', m: 'Sil_Sec_Dir_CONE.glb' },
      'triangle:graduation': { d: 'triangle-graduation__droppedImage-14.png', p: 'triangle-graduation.jpg', m: null },
      'square:layers': { d: 'square-layers__droppedImage-19.png', p: 'square-layers.jpg', m: 'Cube_Full.quantized-no-decoder.glb' },
      'round:layers': { d: 'round-layers__droppedImage-20.png', p: 'round-layers.jpg', m: 'Sphere_Full.glb' },
      'triangle:layers': { d: 'triangle-layers__droppedImage-23.png', p: 'triangle-layers.jpg', m: 'Prism_Dir_Sil.glb' }
    },
    // 2.3 Understand: [3D views], [animation clips]
    U23: {
      '2.3-03': { m: [C.outFromTheHead === 'original' ? 'OutFromTheHead.glb' : 'OutFromTheHead_light.glb', 'Sphere_Full.glb'], a: ['round-layers-2d-side.m4v', 'round-layers-2d-back.m4v'] },
      '2.3-04': { m: SQ ? [SQ.vertical, SQ.horizontal] : [null, null], a: ['vertical-layers-2d.m4v', 'horizontal-layers-2d.m4v'] },
      '2.3-05': { m: ['DwnOutFromDiag.glb', 'Prism_Dir_Sil.glb'], a: ['prism-layers-2d-side.m4v'] }
    },
    EXP23: { round: ['round-layers-2d-side.m4v', 'round-layers-2d-back.m4v'], square: ['horizontal-layers-2d.m4v', 'vertical-layers-2d.m4v'], triangle: ['prism-layers-2d-side.m4v'] },
    KC23: { 0: 'vertical-layers-2d.m4v' },
    img: function (f, alt, cls) { return '<img class="' + (cls || 'mimg') + '" src="' + B + 'img/' + f + '" alt="' + U.esc(alt) + '" loading="lazy" decoding="async">'; },
    // m2-b (Proof #11): a photo carries its elevation colour as a border (diagram colours stay off the UI)
    sil: function (k, which, alt, elev) { var s = X.SIL[k]; return X.img((which === 'p' ? 'photo/' : 'sil/') + s[which], alt, which === 'p' ? 'mimg photo' + (elev ? ' eb eb-' + elev : '') : 'mimg'); },
    clip: function (f, label, cls) {
      return '<video class="media video clip ' + (cls || '') + '" src="' + B + 'clips/' + f + '" muted playsinline controls preload="metadata" aria-label="' + U.esc(label) + '"></video>';
    },
    // a 3D slot: the GLB loads when this is mounted; missing model -> dashed placeholder
    glb: function (f, label, ph, cls) {
      if (!f) return U.ph(ph || ('[ GLASS: 3D model · ' + label + ' ]'), 'media ' + (cls || 'tall'));
      return '<div class="media m3d ' + (cls || 'tall') + '" data-glb="' + f + '" role="img" aria-label="3D model: ' + U.esc(label) + '. Drag to rotate, pinch to zoom."><span class="m3d-msg">Loading 3D…</span></div>';
    },
    bob: function (lit, all) {
      var L = ['fringe', 'faceframe', 'length'];
      return '<div class="bob" role="img" aria-label="Michael\'s bob drawing' + (lit ? ', ' + lit + ' lit' : '') + '">' + X.img('bob/base-drawing.png', '', 'bob-base') +
        L.map(function (k) { var on = all || lit === null || lit === k; return '<img class="bob-l' + (on ? '' : ' off') + '" src="' + B + 'img/bob/layer-' + k + '.png" alt="" decoding="async">'; }).join('') + '</div>';
    },
    /* ---------- 3D viewer (on demand) ---------- */
    _three: null, _cache: {}, _live: [],
    loadThree: function () {
      if (X._three) return X._three;
      function s(src) { return new Promise(function (ok, no) { var e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = function () { no(new Error('load ' + src)); }; document.head.appendChild(e); }); }
      return (X._three = s('js/vendor/three.r128.min.js').then(function () { return Promise.all([s('js/vendor/GLTFLoader.js'), s('js/vendor/OrbitControls.js')]); }));
    },
    getModel: function (f) {
      return X._cache[f] || (X._cache[f] = new Promise(function (ok, no) { new THREE.GLTFLoader().load(B + 'models/' + f, function (g) { ok(g.scene); }, null, no); }));
    },
    disposeAll: function () { X._live.forEach(function (v) { try { v.stop(); } catch (e) {} }); X._live = []; X._stash = {}; X._touched = {}; },
    // m2-b (Proof #3): keep a viewer alive across re-renders of the same screen. Key = model file + its order on the screen.
    // m2-d (Proof S1): viewers that a view switch takes off the page wait in a per-screen stash (camera, head turn and
    // 'stopped' intact) and come back on switching back. The stash is cleared when the screen changes.
    _stash: {}, _touched: {}, _scr: null, STASH_MAX: 8,
    _keys: function (root) { var n = {}; return [].map.call(root.querySelectorAll('[data-glb]'), function (el) { var f = el.getAttribute('data-glb'); n[f] = (n[f] || 0) + 1; return [f + '#' + n[f], el]; }); },
    collect: function (root) { X._keys(root).forEach(function (p) { if (p[1].getAttribute('data-mounted')) { delete X._stash[p[0]]; X._stash[p[0]] = p[1]; } }); return X._stash; },
    reuse: function (root, m) { X._keys(root).forEach(function (p) { var old = m[p[0]]; if (old && old !== p[1]) { p[1].replaceWith(old); old.className = p[1].className; if (old.__wake) old.__wake(); } }); },
    screen: function (id) { if (id !== X._scr) { X.disposeAll(); X._scr = id; } },
    mountAll: function (root) {
      // dispose only viewers that left the page and are not stashed; mount only new slots
      var keep = Object.keys(X._stash).map(function (k) { return X._stash[k]; });
      if (keep.length > X.STASH_MAX) { Object.keys(X._stash).some(function (k) { var e = X._stash[k]; if (!e.isConnected) { delete X._stash[k]; return Object.keys(X._stash).length <= X.STASH_MAX; } }); keep = Object.keys(X._stash).map(function (k) { return X._stash[k]; }); }
      X._live = X._live.filter(function (v) { if (v.el && (v.el.isConnected || keep.indexOf(v.el) >= 0)) return true; try { v.stop(); } catch (e) {} return false; });
      [].forEach.call(root.querySelectorAll('[data-glb]'), function (el) { if (!el.getAttribute('data-mounted')) X.mount3d(el, el.getAttribute('data-glb')); });
    },
    // the first touch on any head of this screen stops every head on it, including ones mounted later
    halt: function () { X._touched[X._scr] = true; X._live.forEach(function (v) { if (v.halt) v.halt(); }); },
    mount3d: function (el, f) {
      el.setAttribute('data-mounted', '1');
      var alive = true, raf = 0, rec = { el: el, stop: function () { alive = false; if (raf) cancelAnimationFrame(raf); if (rec.r) { rec.r.dispose(); rec.r.forceContextLoss && rec.r.forceContextLoss(); } if (rec.ro) rec.ro.disconnect(); } };
      X._live.push(rec);
      X.loadThree().then(function () { return X.getModel(f); }).then(function (scene) {
        if (!alive) return;
        if (el.isConnected) build(scene); else el.__wake = function () { el.__wake = null; if (alive) build(scene); };   // stashed before it loaded
      }).catch(function (e) { if (!alive) return; el.innerHTML = '<span class="m3d-msg">3D could not load (' + U.esc(f) + ')</span>'; el.setAttribute('data-ready', 'err'); });
      function build(scene) {
        var w = el.clientWidth, h = el.clientHeight, T = THREE;
        var r = rec.r = new T.WebGLRenderer({ antialias: true, alpha: false }); r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.setSize(w, h); r.setClearColor(0xF2F2F3);
        r.outputEncoding = T.sRGBEncoding;
        var sc = new T.Scene(), obj = scene.clone(true);
        obj.traverse(function (n) { if (n.material && n.material.transparent) n.material.depthWrite = false; });
        // m2-c: the model sits in a pivot at its centre, so the auto-spin turns the head in place (camera untouched)
        var box0 = new T.Box3().setFromObject(obj), c0 = box0.getCenter(new T.Vector3()), pivot = new T.Group();
        pivot.position.copy(c0); obj.position.sub(c0); pivot.add(obj);
        sc.add(pivot); sc.add(new T.HemisphereLight(0xffffff, 0x9a9aa0, 1.1)); var dl = new T.DirectionalLight(0xffffff, .7); dl.position.set(1, 2, 3); sc.add(dl);
        var box = new T.Box3().setFromObject(pivot), size = box.getSize(new T.Vector3()), ctr = box.getCenter(new T.Vector3()), rad = size.length() / 2;
        var cam = new T.PerspectiveCamera(35, w / h, rad / 100, rad * 100), dist = rad / Math.sin(T.MathUtils.degToRad(35 / 2)) * (w < h ? h / w : 1) * 0.9;
        cam.position.set(ctr.x + dist * 0.35, ctr.y + dist * 0.15, ctr.z + dist * 0.92); cam.lookAt(ctr);
        var oc = new T.OrbitControls(cam, r.domElement); oc.target.copy(ctr); oc.enablePan = false; oc.minDistance = dist * 0.4; oc.maxDistance = dist * 2; oc.update();
        // m2-c: slow auto-spin, Chapter 1 values (js/stage.js spinSpeed 0.6 rad/s, yaw only, 1.1 rule: no ramp). Reduce Motion = no spin.
        // m2-d: once any head on this screen was touched, every head on it stays stopped (X._touched).
        var spin = !!C.spin3d && !X._touched[X._scr] && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), last = 0, SPIN = 0.6;
        el.__m2 = { cam: cam, controls: oc, canvas: r.domElement, pivot: pivot, spinning: function () { return spin; }, frames: 0 };   // QA hooks
        function draw() { if (alive) r.render(sc, cam); }
        function loop(t) {
          raf = 0; if (!alive || !spin) return;
          if (!el.isConnected) { last = 0; return; }   // stashed: pause, resume on wake
          var dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t;
          pivot.rotation.y += SPIN * dt; if (pivot.rotation.y > Math.PI * 2) pivot.rotation.y -= Math.PI * 2;
          draw(); el.__m2.frames++; raf = requestAnimationFrame(loop);
        }
        rec.halt = function () { if (spin) { spin = false; if (raf) cancelAnimationFrame(raf); raf = 0; if (el.isConnected) draw(); } };
        el.__wake = function () { if (spin && !raf) { last = 0; raf = requestAnimationFrame(loop); } else draw(); };
        // mouse / pen: the first press stops the spin (OrbitControls turns the head)
        r.domElement.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch') X.halt(); }, true);
        // m2-d (Proof S5): touch works like the arc. touch-action pan-y: a vertical swipe scrolls the page (and is not a touch
        // on the head); a clearly sideways drag (> 10 px, mostly horizontal) turns it; a tap stops the spin. Two fingers = OrbitControls pinch.
        var tg = null, SPEED = 2 * Math.PI;   // OrbitControls default rotateSpeed: one canvas height = one full turn
        function yaw(a) { var off = cam.position.clone().sub(oc.target); off.applyAxisAngle(new T.Vector3(0, 1, 0), a); cam.position.copy(oc.target).add(off); cam.lookAt(oc.target); oc.update(); }
        el.addEventListener('touchstart', function (e) {
          if (e.touches.length !== 1) { tg = null; return; }
          e.stopPropagation(); var t = e.touches[0]; tg = { x: t.clientX, y: t.clientY, lx: t.clientX, on: false, off: false };
        }, { capture: true, passive: true });
        el.addEventListener('touchmove', function (e) {
          if (!tg || e.touches.length !== 1) return;
          e.stopPropagation(); var t = e.touches[0], dx = t.clientX - tg.x, dy = t.clientY - tg.y;
          if (tg.off) return;
          if (!tg.on) { if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { tg.off = true; return; } if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.5) { tg.on = true; tg.lx = t.clientX; X.halt(); } else return; }
          if (e.cancelable) e.preventDefault();
          yaw(-SPEED * (t.clientX - tg.lx) / (r.domElement.clientHeight || 1)); tg.lx = t.clientX;
        }, { capture: true, passive: false });
        el.addEventListener('touchend', function (e) { if (!tg) return; e.stopPropagation(); if (!tg.on && !tg.off) X.halt(); if (!e.touches.length) tg = null; }, { capture: true, passive: true });
        el.addEventListener('touchcancel', function () { tg = null; }, { capture: true, passive: true });
        if (spin) raf = requestAnimationFrame(loop);
        oc.addEventListener('change', draw);
        oc.addEventListener('start', function () { X.halt(); });   // pinch / mouse turn
        el.innerHTML = ''; el.appendChild(r.domElement); r.domElement.style.touchAction = 'pan-y'; el.style.touchAction = 'pan-y'; draw(); el.setAttribute('data-ready', '1');
        if (window.ResizeObserver) { rec.ro = new ResizeObserver(function () { var W = el.clientWidth, H = el.clientHeight; if (!W || !H) return; r.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); draw(); }); rec.ro.observe(el); }
      }
    }
  };
})();
