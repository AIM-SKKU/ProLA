
(function () {
  var fig = document.querySelector('.radar');
  if (!fig) return;
  var svg = fig.querySelector('svg');
  var NS = 'http://www.w3.org/2000/svg';

  var AXES = [
    'DiT-flow', 'DiT-flow, larger budget', 'Diffusion Policy', 'LIBERO-Plus',
    'LIBERO-Plus, larger budget', 'Joint training', 'Single view'
  ];
  var DATA = {
    LoRA:     [57.2, 62.4, 60.5, 19.4, 22.6, 36.7, 51.7],
    GraLoRA:  [54.0, 65.1, 58.9, 19.3, 24.6, 37.9, 50.5],
    RandLoRA: [57.5, 64.4, 61.7, 17.4, 20.1, 39.7, 54.6],
    MokA:     [58.7, 64.7, 63.4, 20.3, 23.4, 43.3, 53.1],
    ABBA:     [60.0, 63.5, 62.1, 23.2, 24.7, 45.6, 53.9],
    ProLA:    [62.8, 67.7, 67.4, 23.6, 27.5, 46.3, 57.7]
  };
  var ORDER = ['GraLoRA', 'RandLoRA', 'MokA', 'ABBA', 'LoRA', 'ProLA'];

  var CX = 300, CY = 270, R = 200, INNER = 0.22;
  var n = AXES.length;
  var lo = [], hi = [];
  for (var a = 0; a < n; a++) {
    var col = Object.keys(DATA).map(function (k) { return DATA[k][a]; });
    lo.push(Math.min.apply(null, col)); hi.push(Math.max.apply(null, col));
  }
  function angle(i) { return -Math.PI / 2 + i * 2 * Math.PI / n; }
  function radius(i, v) { return R * (INNER + (1 - INNER) * (v - lo[i]) / (hi[i] - lo[i])); }
  function pt(i, r) { return [CX + r * Math.cos(angle(i)), CY + r * Math.sin(angle(i))]; }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(e);
    return e;
  }

  var grid = el('g', { class: 'r-grid' });
  [INNER, 0.48, 0.74, 1].forEach(function (f) {
    var pts = [];
    for (var i = 0; i < n; i++) pts.push(pt(i, R * f).join(','));
    el('polygon', { points: pts.join(' '), class: f === 1 ? 'ring outer' : 'ring' }, grid);
  });
  for (var i = 0; i < n; i++) {
    var p = pt(i, R);
    el('line', { x1: CX, y1: CY, x2: p[0], y2: p[1], class: 'spoke' }, grid);
  }

  var labels = el('g', { class: 'r-labels' });
  for (var j = 0; j < n; j++) {
    var lp = pt(j, R + 34), c = Math.cos(angle(j));
    var anchor = Math.abs(c) < 0.2 ? 'middle' : (c > 0 ? 'start' : 'end');
    var t = el('text', { x: lp[0], y: lp[1], 'text-anchor': anchor, 'dominant-baseline': 'middle', class: 'axis-label' }, labels);
    t.textContent = AXES[j];
  }

  var COLOR = {
    ProLA: '#243a7c', LoRA: '#ec4647', GraLoRA: '#00b894',
    RandLoRA: '#f2a600', MokA: '#008a17', ABBA: '#6a4ce2'
  };

  var shapes = {};
  var layer = el('g', { class: 'r-shapes' });
  ORDER.forEach(function (m, idx) {
    var pts = DATA[m].map(function (v, k) { return pt(k, radius(k, v)).join(','); }).join(' ');
    var g = el('g', { class: 'shape m-' + m.toLowerCase(), style: '--d:' + idx * 90 + 'ms; --c:' + COLOR[m] }, layer);
    el('polygon', { points: pts }, g);
    shapes[m] = g;
  });

  var values = el('g', { class: 'r-values' });
  function overlaps(a, b) {
    return !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
  }
  function drawValues(list) {
    while (values.firstChild) values.removeChild(values.firstChild);
    list.forEach(function (m) {
      DATA[m].forEach(function (v, k) {
        var q = pt(k, radius(k, v));
        el('circle', { cx: q[0], cy: q[1], r: 4, class: 'dot', style: 'stroke:' + COLOR[m] }, values);
      });
    });
    var multi = list.length > 1;

    var placed = [];
    Array.prototype.forEach.call(labels.querySelectorAll('text'), function (t) {
      var b = t.getBBox(); placed.push({ x: b.x - 4, y: b.y - 2, w: b.width + 8, h: b.height + 4 });
    });
    list.forEach(function (m) {
      DATA[m].forEach(function (v, k) { var q = pt(k, radius(k, v)); placed.push({ x: q[0] - 5, y: q[1] - 5, w: 10, h: 10 }); });
    });

    var order = list.indexOf('ProLA') !== -1 ? ['ProLA'].concat(list.filter(function (m) { return m !== 'ProLA'; })) : list;
    order.forEach(function (m) {
      DATA[m].forEach(function (v, k) {
        var r0 = radius(k, v), a = angle(k);
        var ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux;
        var g = el('g', { class: 'val-g' + (multi ? ' is-pill' : '') + (m === 'ProLA' ? ' is-prola' : ''), style: '--c:' + COLOR[m] }, values);
        var rect = multi ? el('rect', { rx: 4, ry: 4 }, g) : null;
        var t = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'val' + (m === 'ProLA' ? ' is-prola' : '') }, g);
        t.textContent = v.toFixed(1);
        if (!multi) {
          var o = pt(k, r0 - 18);
          t.setAttribute('x', o[0]); t.setAttribute('y', o[1]);
          return;
        }
        var tb = t.getBBox(), w = tb.width + 10, h = tb.height + 4;

        var cands = [], lat = [0, w / 2 + 8, -(w / 2 + 8), w + 12, -(w + 12)];
        for (var ro = -120; ro <= 42; ro += 6) {
          lat.forEach(function (lo) {
            if (lo === 0 && Math.abs(ro) < 16) return;
            cands.push({ ro: ro, lo: lo, d: Math.hypot(ro, lo) + (ro > 0 ? 4 : 0) });
          });
        }
        cands.sort(function (p, q) { return p.d - q.d; });
        var spot = null, first = null;
        for (var i = 0; i < cands.length; i++) {
          var cx = CX + (r0 + cands[i].ro) * ux + cands[i].lo * px;
          var cy = CY + (r0 + cands[i].ro) * uy + cands[i].lo * py;
          var box = { x: cx - w / 2, y: cy - h / 2, w: w, h: h };
          if (box.x < 0 || box.y < 0 || box.x + w > 600 || box.y + h > 540) continue;
          if (!first) first = { c: [cx, cy], box: box };
          if (!placed.some(function (p) { return overlaps(p, box); })) { spot = { c: [cx, cy], box: box }; break; }
        }
        spot = spot || first;
        placed.push(spot.box);
        t.setAttribute('x', spot.c[0]); t.setAttribute('y', spot.c[1]);
        if (rect) {
          rect.setAttribute('x', spot.box.x); rect.setAttribute('y', spot.box.y);
          rect.setAttribute('width', spot.box.w); rect.setAttribute('height', spot.box.h);
        }
      });
    });
  }

  var buttons = Array.prototype.slice.call(document.querySelectorAll('.radar-legend button'));
  buttons.forEach(function (b) { b.style.setProperty('--c', COLOR[b.dataset.m]); });
  var LEGEND_ORDER = buttons.map(function (b) { return b.dataset.m; });
  var selected = ['ProLA'];
  function render() {
    var list = LEGEND_ORDER.filter(function (m) { return selected.indexOf(m) !== -1; });
    Object.keys(shapes).forEach(function (k) {
      var on = list.indexOf(k) !== -1;
      shapes[k].classList.toggle('is-on', on);
      shapes[k].classList.toggle('is-dim', !on && list.length > 0);
    });

    ORDER.forEach(function (m) { if (list.indexOf(m) === -1) layer.appendChild(shapes[m]); });
    ORDER.forEach(function (m) { if (list.indexOf(m) !== -1) layer.appendChild(shapes[m]); });
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', list.indexOf(b.dataset.m) !== -1 ? 'true' : 'false'); });
    drawValues(list);
  }
  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      var m = b.dataset.m, i = selected.indexOf(m);
      if (i === -1) selected.push(m); else selected.splice(i, 1);
      render();
    });
    b.addEventListener('mouseenter', function () { shapes[b.dataset.m].classList.add('is-hover'); });
    b.addEventListener('mouseleave', function () { shapes[b.dataset.m].classList.remove('is-hover'); });
  });
  render();

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { fig.classList.add('is-visible'); io.disconnect(); } });
    }, { threshold: 0.3 });
    io.observe(fig);
  } else { fig.classList.add('is-visible'); }
})();
