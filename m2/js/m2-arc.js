/* Elevation diagram: a clean schematic redraw (no "Discourages ..." lettering), Glide A1 sweep + A2 slide.
   Michael's head image / Glass's 3D head is a dashed placeholder inside the drawing until Glass re-letters the asset. */
(function () {
  var M = window.M2, MO = window.M2_MOTION, U = window.M2UI;
  var CX = 150, CY = 150, R = 118, LAY = CY - 108, LGY = CY + 132, LBX = 206;  // m2-b: label baselines / hit-box left edge (outside the arm's reach)
  function kind(a) { return a <= 0 ? 'lines' : (a < 90 ? 'graduation' : 'layers'); }
  function tip(a) { var r = a * Math.PI / 180; return [CX + R * Math.sin(r), CY + R * Math.cos(r)]; }
  function wedge(a0, a1) { var p0 = tip(a0), p1 = tip(a1); return 'M' + CX + ' ' + CY + ' L' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + ' A' + R + ' ' + R + ' 0 0 0 ' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1) + ' Z'; }
  var A = window.M2Arc = {
    kind: kind,
    svg: function (o) {
      o = o || {};
      var a = o.angle || 0, t = tip(a), k = o.lit || kind(a), tap = o.interactive;
      var book = window.M2_CONFIG.elevationDiagram === 'book';
      if (book) return A.bookSvg(o, a, t, k, tap);
      var zl = k === 'layers' ? .32 : .08, zg = k === 'graduation' ? .32 : .08;
      return '<svg class="diag" viewBox="0 0 342 300" role="img" aria-label="Elevation diagram, ' + (o.angle != null ? a + ' degrees, ' : '') + k + '">' +
        '<path id="zL" d="' + wedge(90, 180) + '" fill="#7B6CF0" fill-opacity="' + zl + '"' + (tap ? ' data-act="zone" data-v="layers" style="cursor:pointer"' : '') + '/>' +
        '<path id="zG" d="' + wedge(0, 90) + '" fill="#D4A92A" fill-opacity="' + zg + '"' + (tap ? ' data-act="zone" data-v="graduation" style="cursor:pointer"' : '') + '/>' +
        '<line x1="' + CX + '" y1="' + (CY - R - 6) + '" x2="' + CX + '" y2="' + (CY + R + 6) + '" stroke="#EE4B2B" stroke-width="3"/>' +
        '<line x1="' + CX + '" y1="' + CY + '" x2="' + (CX + R + 8) + '" y2="' + CY + '" stroke="#EE4B2B" stroke-width="3"/>' +
        '<text x="' + (CX - 14) + '" y="' + (CY - R - 8) + '" font-size="17" fill="#EE4B2B" text-anchor="end">180°</text>' +
        '<text x="' + (CX + R + 12) + '" y="' + (CY + 6) + '" font-size="17" fill="#EE4B2B">90°</text>' +
        '<text x="' + (CX - 14) + '" y="' + (CY + R + 4) + '" font-size="17" fill="#EE4B2B" text-anchor="end">0°</text>' +
        '<text x="' + (CX + 48) + '" y="' + (CY - R + 30) + '" font-size="18" fill="#7B6CF0" fill-opacity="' + (k === 'layers' ? 1 : .45) + '" id="tL"' + (tap ? ' data-act="zone" data-v="layers"' : '') + '>Layers</text>' +
        '<text x="' + (CX + 30) + '" y="' + (CY + R - 14) + '" font-size="18" fill="#D4A92A" fill-opacity="' + (k === 'graduation' ? 1 : .45) + '" id="tG"' + (tap ? ' data-act="zone" data-v="graduation"' : '') + '>Graduation</text>' +
        (tap ? '<rect x="' + (CX - 40) + '" y="' + (CY + R - 20) + '" width="80" height="44" fill="#FFFFFF" fill-opacity="0" data-act="zone" data-v="lines" style="cursor:pointer"/>' : '') +
        '<rect x="8" y="' + (CY - 56) + '" width="' + (CX - 30) + '" height="112" fill="#FFFFFF" stroke="#DA1F26" stroke-dasharray="5 4" data-ph="1"/>' +
        '<text x="' + (8 + (CX - 30) / 2) + '" y="' + (CY - 6) + '" font-size="17" fill="#DA1F26" text-anchor="middle">[ GLASS:</text>' +
        '<text x="' + (8 + (CX - 30) / 2) + '" y="' + (CY + 16) + '" font-size="17" fill="#DA1F26" text-anchor="middle">head ]</text>' +
        (o.angle != null ? '<line id="arm" x1="' + CX + '" y1="' + CY + '" x2="' + t[0].toFixed(1) + '" y2="' + t[1].toFixed(1) + '" stroke="#28272D" stroke-width="4"/>' +
          '<rect id="tip" x="' + (t[0] - 7).toFixed(1) + '" y="' + (t[1] - 7).toFixed(1) + '" width="14" height="14" fill="#DA1F26"/>' : '') +
        '<rect x="' + (CX - 4) + '" y="' + (CY - 4) + '" width="8" height="8" fill="#28272D"/></svg>';
    },
    /* Glass's clean book diagram (droppedImage-63, 528x403): centre (299.5,194), radius 126 px, scaled so its arc = R. */
    bookSvg: function (o, a, t, k, tap) {
      var sc = R / 126, ix = CX - 299.5 * sc, iy = CY - 194 * sc;
      var vl = k === 'layers' ? 0 : .62, vg = k === 'graduation' ? 0 : .62;
      return '<svg class="diag" viewBox="0 -26 342 362" role="img" aria-label="Elevation diagram, ' + (o.angle != null ? a + ' degrees, ' : '') + k + '">' +
        '<image href="assets/img/elev/elevation-diagram-flat__droppedImage-63.png" x="' + ix.toFixed(1) + '" y="' + iy.toFixed(1) + '" width="' + (528 * sc).toFixed(1) + '" height="' + (403 * sc).toFixed(1) + '"/>' +
        '<path id="zL" d="' + wedge(90, 180) + '" fill="#FFFFFF" fill-opacity="' + vl + '" data-veil="1"' + (tap ? ' data-act="zone" data-v="layers" style="cursor:pointer"' : '') + '/>' +
        '<path id="zG" d="' + wedge(0, 90) + '" fill="#FFFFFF" fill-opacity="' + vg + '" data-veil="1"' + (tap ? ' data-act="zone" data-v="graduation" style="cursor:pointer"' : '') + '/>' +
        // m2-b (Proof #2, #13): zone labels sit OUTSIDE the arc (beyond the arm's reach at every angle), 23 units so they stay >= 16px when the diagram is capped; 48-unit invisible hit boxes
        (tap ? '<rect id="hL" x="' + LBX + '" y="' + (LAY - 34) + '" width="' + (342 - LBX) + '" height="48" fill="#FFFFFF" fill-opacity="0" data-act="zone" data-v="layers" style="cursor:pointer"/>' +
          '<rect id="hG" x="' + LBX + '" y="' + (LGY - 34) + '" width="' + (342 - LBX) + '" height="48" fill="#FFFFFF" fill-opacity="0" data-act="zone" data-v="graduation" style="cursor:pointer"/>' : '') +
        '<text x="338" y="' + LAY + '" font-size="23" font-weight="700" text-anchor="end" fill="#28272D" fill-opacity="' + (k === 'layers' ? 1 : .45) + '" id="tL" pointer-events="none">Layers</text>' +
        '<text x="338" y="' + LGY + '" font-size="23" font-weight="700" text-anchor="end" fill="#28272D" fill-opacity="' + (k === 'graduation' ? 1 : .45) + '" id="tG" pointer-events="none">Graduation</text>' +
        (tap ? '<rect id="hN" x="' + (CX - 40) + '" y="' + (CY + R - 20) + '" width="80" height="60" fill="#FFFFFF" fill-opacity="0" data-act="zone" data-v="lines" style="cursor:pointer"/>' : '') +
        (o.angle != null ? '<line id="arm" x1="' + CX + '" y1="' + CY + '" x2="' + t[0].toFixed(1) + '" y2="' + t[1].toFixed(1) + '" stroke="#28272D" stroke-width="4"/>' +
          '<rect id="tip" x="' + (t[0] - 7).toFixed(1) + '" y="' + (t[1] - 7).toFixed(1) + '" width="14" height="14" fill="#DA1F26"/>' : '') +
        '<rect x="' + (CX - 4) + '" y="' + (CY - 4) + '" width="8" height="8" fill="#28272D"/></svg>';
    },
    /* m2-c (Proof #13): the label text is pointer-events:none, so a tap lands on its hit box behind it. Size the labels and tap boxes in RENDERED px. The diagram is capped on short screens, so
       labels get >= 16.6 px and every tap box >= 46 x 46 CSS px whatever the scale. Graduation drops lower as it grows, to stay clear of the arm. */
    fit: function (svg) {
      var m = svg.getScreenCTM && svg.getScreenCTM(); if (!m || !m.a) return;
      var sc = m.a, fs = Math.max(23, 16.6 / sc), min = 46 / sc;
      var tL = svg.querySelector('#tL'), tG = svg.querySelector('#tG'), lgy = LGY + (fs - 23) * 2.6, lay = LAY;
      if (tL) { tL.setAttribute('font-size', fs.toFixed(2)); tL.setAttribute('y', lay.toFixed(1)); }
      if (tG) { tG.setAttribute('font-size', fs.toFixed(2)); tG.setAttribute('y', lgy.toFixed(1)); }
      // m2-d (Proof S2): keep >= 6 px (we aim for 8 px) between each label's box and the arm + tip at every angle 0-180°:
      // Graduation moves down, Layers moves up, by whatever is missing (measured on the label's own bounding box).
      var need = 8 / sc;
      function gap(t) {
        var bb; try { bb = t.getBBox(); } catch (e) { return 1e9; }
        var x0 = bb.x, x1 = bb.x + bb.width, y0 = bb.y, y1 = bb.y + bb.height, best = 1e9;
        function d(px, py, pad) { var dx = Math.max(x0 - px, 0, px - x1), dy = Math.max(y0 - py, 0, py - y1); return Math.max(dx, dy) > 0 ? Math.sqrt(dx * dx + dy * dy) - pad : -pad; }
        for (var a = 0; a <= 180; a++) {
          var p = tip(a);
          // tip square (14 units): nearest gap between two axis-aligned boxes
          var gx = Math.max(x0 - (p[0] + 7), 0, (p[0] - 7) - x1), gy = Math.max(y0 - (p[1] + 7), 0, (p[1] - 7) - y1);
          best = Math.min(best, (gx > 0 || gy > 0) ? Math.sqrt(gx * gx + gy * gy) : -1);
          for (var i = 1; i <= 12; i++) best = Math.min(best, d(CX + (p[0] - CX) * i / 12, CY + (p[1] - CY) * i / 12, 2));   // arm, 4 wide
        }
        return best;
      }
      for (var it = 0; it < 4; it++) {
        var gG = tG ? gap(tG) : 1e9, gL = tL ? gap(tL) : 1e9;
        if (gG < need) { lgy = lgy + (need - gG) + 0.5; try { var gb = tG.getBBox(); lgy = Math.min(lgy, lgy - (gb.y + gb.height + (need - gG) + 0.5 - 335)); } catch (e) {} tG.setAttribute('y', lgy.toFixed(1)); }
        if (gL < need) { lay = Math.max(lay - (need - gL) - 0.5, -26 + fs); tL.setAttribute('y', lay.toFixed(1)); }
        if (gG >= need && gL >= need) break;
      }
      function box(id, cx, cy, w, h) { var r = svg.querySelector(id); if (!r) return; w = Math.max(w, min); h = Math.max(h, min); r.setAttribute('x', (cx - w / 2).toFixed(1)); r.setAttribute('y', (cy - h / 2).toFixed(1)); r.setAttribute('width', w.toFixed(1)); r.setAttribute('height', h.toFixed(1)); }
      // tap boxes stay inside the viewBox (-26..336) so all of each box can really be tapped
      // each label box covers its label's own bounding box (a bigger label can reach left of LBX), stays inside the viewBox,
      // and the Lines box (bottom centre) ends just left of the Graduation box so no two boxes overlap
      function mid(t, y) { try { var bb = t.getBBox(); return [bb.y + bb.height / 2, bb.height + 4, bb.x - 3]; } catch (e) { return [y - fs * 0.35, 48, LBX]; } }
      var mL = tL ? mid(tL, lay) : [lay, 48, LBX], mG = tG ? mid(tG, lgy) : [lgy, 48, LBX], hL = Math.max(48, min, mL[1]), hG = Math.max(48, min, mG[1]);
      var xL = Math.min(LBX, mL[2]), xG = Math.min(LBX, mG[2]);
      box('#hL', (xL + 342) / 2, Math.max(mL[0], -26 + hL / 2), 342 - xL, hL);
      box('#hG', (xG + 342) / 2, Math.min(mG[0], 336 - hG / 2), 342 - xG, hG);
      var wN = Math.max(80, min); box('#hN', Math.min(CX, xG - 1 - wN / 2), CY + R + 10, 80, 60);
    },
    fitAll: function (root) { [].forEach.call((root || document).querySelectorAll('svg.diag'), A.fit); },
    legend: function (k) {
      var z = M.ZONE[k]; if (!z) return '';
      return '<p class="cap" id="legend"><b>' + U.esc(z[0]) + '</b><br>' + U.esc(z[1]) + '</p>';
    },
    slider: function (a) {
      return '<div class="row" style="display:flex;justify-content:space-between;align-items:baseline"><span class="lbl" style="margin:8px 0 0">Elevation</span><b id="deg" style="font-family:Roboto;font-size:20px;font-variant-numeric:tabular-nums">' + a + '°</b></div>' +
        '<input class="range" id="rng" type="range" min="0" max="180" step="1" value="' + a + '" aria-label="Elevation">' +
        '<div style="display:flex;justify-content:space-between" class="cap" aria-hidden="true"><span>0°</span><span>90°</span><span>180°</span></div>';
    },
    // live controller: paints arm, zones, number, slider; runs the A1 sweep; A2 slides
    mount: function (root, o) {
      var angle = o.angle, raf = 0, auto = false, dead = false;
      var arm = root.querySelector('#arm'), tp = root.querySelector('#tip'), deg = root.querySelector('#deg'), rng = root.querySelector('#rng');
      var zL = root.querySelector('#zL'), zG = root.querySelector('#zG'), tL = root.querySelector('#tL'), tG = root.querySelector('#tG');
      var lastK = null;
      function paint(a) {
        angle = Math.max(0, Math.min(180, a));
        var t = tip(angle), k = kind(Math.round(angle));
        if (arm) { arm.setAttribute('x2', t[0].toFixed(1)); arm.setAttribute('y2', t[1].toFixed(1)); }
        if (tp) { tp.setAttribute('x', (t[0] - 7).toFixed(1)); tp.setAttribute('y', (t[1] - 7).toFixed(1)); }
        if (deg) deg.textContent = Math.round(angle) + '°';
        if (rng && document.activeElement !== rng) rng.value = Math.round(angle);
        if (k !== lastK) {
          if (zL.getAttribute('data-veil')) { zL.setAttribute('fill-opacity', k === 'layers' ? 0 : .62); zG.setAttribute('fill-opacity', k === 'graduation' ? 0 : .62); }
          else { zL.setAttribute('fill-opacity', k === 'layers' ? .32 : .08); zG.setAttribute('fill-opacity', k === 'graduation' ? .32 : .08); }
          tL.setAttribute('fill-opacity', k === 'layers' ? 1 : .45); tG.setAttribute('fill-opacity', k === 'graduation' ? 1 : .45);
        }
        o.onAngle(Math.round(angle), k, k !== lastK);
        lastK = k;
      }
      function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; auto = false; }
      function sweepCurve(x) { return .5 - .5 * Math.cos(Math.PI * x); }
      function settle(x) { return 1 - Math.pow(1 - x, 4); }
      function runSweep() {
        var sw = MO.sweep, pass = sw.hold + sw.travel, t0 = performance.now(); auto = true;
        (function f(now) {
          if (!auto || dead) return;
          var t = now - t0, p = Math.floor(t / pass), a;
          if (p < sw.passes) { var w = t - p * pass; a = w < sw.hold ? 0 : 180 * sweepCurve((w - sw.hold) / sw.travel); }
          else { var w2 = t - sw.passes * pass; a = w2 < sw.hold ? 0 : sw.rest * settle(Math.min(1, (w2 - sw.hold) / sw.settle)); if (w2 >= sw.hold + sw.settle) { paint(sw.rest); auto = false; return; } }
          paint(a); raf = requestAnimationFrame(f);
        })(t0);
      }
      function slideTo(b) {
        stop(); var from = angle, d = window.M2App.reduce ? 0 : MO.slide, t0 = performance.now();
        if (!d) return paint(b);
        (function f(now) { var x = Math.min(1, (now - t0) / d); paint(from + (b - from) * settle(x)); if (x < 1) raf = requestAnimationFrame(f); else raf = 0; })(t0);
      }
      // first touch stops the sweep for good (freeze where it is)
      root.addEventListener('pointerdown', function (e) { if (auto && e.target.closest('#rng,[data-act="zone"],[data-act="preset"]')) stop(); }, true);
      if (rng) rng.addEventListener('input', function () { stop(); paint(Number(rng.value)); });
      // m2-b (Proof #4): the diagram is touch-action:pan-y, so a vertical swipe scrolls the page.
      // Only a clearly horizontal drag (> 10 px, mostly sideways) moves the arm: 1 diagram width = 180°.
      var dg = root.querySelector('svg.diag'), drag = null, dragged = false;
      if (dg && o.dragDiagram !== false) {
        dg.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, a: angle, on: false, id: e.pointerId }; dragged = false; });
        dg.addEventListener('pointermove', function (e) {
          if (!drag || e.pointerId !== drag.id) return;
          var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
          if (!drag.on) { if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.5) { drag.on = true; dragged = true; stop(); try { dg.setPointerCapture(e.pointerId); } catch (x) {} } else return; }
          paint(drag.a + dx * 180 / dg.getBoundingClientRect().width);
        });
        var end = function () { if (drag && drag.on && o.onDragEnd) o.onDragEnd(Math.round(angle)); drag = null; };
        dg.addEventListener('pointerup', end); dg.addEventListener('pointercancel', function () { drag = null; });
        dg.addEventListener('click', function (e) { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
      }
      paint(angle);
      return {
        start: function () { if (o.autoplay && !window.M2App.reduce) runSweep(); else if (o.autoplay) paint(MO.sweep.rest); },
        slideTo: slideTo, stop: function () { dead = true; stop(); }, get angle() { return angle; }, get auto() { return auto; }
      };
    }
  };
})();
