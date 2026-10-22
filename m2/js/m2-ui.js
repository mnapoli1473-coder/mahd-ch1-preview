/* Shared parts: top bar, eyebrow, CTA, placeholders, toggles, answer feedback (A8). Strings in, HTML strings out. */
(function () {
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function phText(p) { return typeof p === 'string' ? p : p.text; }
  var U = {
    esc: esc,
    // dashed placeholder naming what goes there and whose it is
    ph: function (p, cls, style) { return '<div class="ph ' + (cls || '') + '" data-ph="1"' + (style ? ' style="' + style + '"' : '') + '>' + esc(phText(p)) + '</div>'; },
    text: function (v) { return v && v.ph ? '<span class="ph-inline red" data-ph="1">' + esc(v.text) + '</span>' : esc(v); },
    // Compass s1: 4 segments; earlier full, current fills k/n, later empty. No bar on path, 2.3 start, completes.
    top: function (id, noBar) {
      var b = window.M2.BARS[id], bar = '';
      if (b && !noBar) {
        for (var i = 1; i <= 4; i++) {
          var f = i < b[0] ? 1 : (i === b[0] ? b[1] : 0);
          bar += '<i><b style="width:' + Math.round(f * 10000) / 100 + '%"></b></i>';
        }
        bar = '<div class="bar" role="progressbar" aria-label="Lesson progress" aria-valuemin="0" aria-valuemax="4" aria-valuenow="' + (b[0] - 1 + b[1]).toFixed(2) + '">' + bar + '</div>';
      } else bar = '<div class="bar"></div>';
      return '<header class="top"><button class="x" data-act="exit" aria-label="Exit and save your place">×</button>' + bar + '</header>';
    },
    eyebrow: function (t) { return '<div class="eyebrow">' + esc(t) + '</div>'; },
    title: function (t) { return '<h1 class="title">' + esc(t) + '</h1>'; },
    cta: function (label, attrs, opt) {
      opt = opt || {};
      return '<button class="cta ' + (opt.cls || '') + '" ' + (attrs || '') + (opt.disabled ? ' aria-disabled="true"' : '') + '>' + esc(label) + '</button>';
    },
    foot: function (inner) { return '<footer class="foot">' + inner + '</footer>'; },
    toggles: function (items, cur, act, cls) {
      return '<div class="tog ' + (cls || '') + '" role="group">' + items.map(function (it) {
        return '<button class="btn' + (it[0] === cur ? ' on' : '') + '" aria-pressed="' + (it[0] === cur) + '" data-act="' + act + '" data-v="' + esc(it[0]) + '">' + esc(it[1]) + '</button>';
      }).join('') + '</div>';
    },
    seg: function (items, cur, act) {
      return '<div class="seg" role="group">' + items.map(function (it) {
        return '<button class="btn' + (it[0] === cur ? ' on' : '') + '" aria-pressed="' + (it[0] === cur) + '" data-act="' + act + '" data-v="' + esc(it[0]) + '">' + esc(it[1]) + '</button>';
      }).join('') + '</div>';
    },
    // A8 feedback panel. Right: Paper/Gray05 panel, Scarlet top line, check. Wrong: #FBE3E4 panel, Charcoal "!" marker, no red line.
    feedback: function (ok, head, body) {
      return '<div class="fb ' + (ok ? 'yes' : 'no') + '" role="status"><div class="h2"><span class="mk">' + (ok ? '✓' : '!') + '</span> ' + esc(head) + '</div>' +
        (body && body.ph ? U.ph(body) : '<p class="p">' + esc(body || '') + '</p>') + '</div>';
    }
  };
  window.M2UI = U;
})();
