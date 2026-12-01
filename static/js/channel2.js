
(function () {
  var SANS = '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif';
  var W = 1000, H = 380;
  var PORT_X = 190, LABEL_X = 168;
  var AD = { x0: 440, x1: 600, t0: 78, b0: 302, t1: 138, b1: 242, r: 14 };
  var OUT = { x: 846, y: 190 };
  var PORT_Y = { vision: 92, language: 190, proprio: 288 };
  var BAND = 70;

  var THEMES = {
    ribbon: {
      ink: '#1b1f24', muted: '#6b737d', faint: '#e7eaee',
      vision: '#8c9dc6', language: '#e0b456', proprio: '#4f9e44', prola: '#243a7c',
      ribbonAlpha: 0.16, dotAlpha: 0.85, adFill: '#f3f4f7', adFillProla: '#e8ebf5', adStroke: 'rgba(27,31,36,0.18)', adStrokeProla: 'rgba(36,58,124,0.55)',
      glow: false, particles: true, dashes: false
    },
    dark: {
      ink: '#f4f6fb', muted: '#9aa6c4', faint: 'rgba(255,255,255,0.10)',
      vision: '#93a7e6', language: '#f0c76a', proprio: '#7fe37a', prola: '#b9c8ff',
      ribbonAlpha: 0.10, dotAlpha: 1, adFill: 'rgba(255,255,255,0.05)', adFillProla: 'rgba(150,175,255,0.12)', adStroke: 'rgba(255,255,255,0.22)', adStrokeProla: 'rgba(185,200,255,0.75)',
      glow: true, particles: true, dashes: false
    },
    dash: {
      ink: '#1b1f24', muted: '#6b737d', faint: '#eceef1',
      vision: '#8c9dc6', language: '#e0b456', proprio: '#4f9e44', prola: '#243a7c',
      ribbonAlpha: 0, dotAlpha: 0, adFill: '#ffffff', adFillProla: '#f1f3fa', adStroke: 'rgba(27,31,36,0.28)', adStrokeProla: 'rgba(36,58,124,0.7)',
      glow: false, particles: false, dashes: true
    }
  };

  function bez(a, b, c, d, t) {
    var u = 1 - t;
    return { x: u*u*u*a.x + 3*u*u*t*b.x + 3*u*t*t*c.x + t*t*t*d.x, y: u*u*u*a.y + 3*u*u*t*b.y + 3*u*t*t*c.y + t*t*t*d.y };
  }

  function init(fig) {
    var T = THEMES[fig.dataset.style] || THEMES.ribbon;
    var canvas = fig.querySelector('canvas');
    var ctx = canvas.getContext('2d');
    var buttons = Array.prototype.slice.call(fig.querySelectorAll('.m-btn'));
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var live = fig.querySelector('[aria-live]');

    var st = { name: 'LoRA', use: 0.4, gain: 0.6, prola: false };
    var shown = { use: 0.4, gain: 0.6, w: 0.4 };
    var parts = [], acc = { vl: 0, p: 0 }, clock = 0;
    var RATE = 70, TRAVEL = 3.2;

    function widths() {
      var p = shown.w / 100;
      return { vision: BAND * (1 - p) / 2, language: BAND * (1 - p) / 2, proprio: Math.max(BAND * p, 0.9) };
    }

    function entryY() {
      var w = widths(), gap = 10, total = w.vision + w.language + w.proprio + 2 * gap, top = 190 - total / 2;
      return { vision: top + w.vision / 2, language: top + w.vision + gap + w.language / 2, proprio: top + w.vision + w.language + 2 * gap + w.proprio / 2 };
    }
    function exitY() {
      var w = widths(), s = 0.55, total = (w.vision + w.language + w.proprio) * s, top = 190 - total / 2;
      return { vision: top + w.vision * s / 2, language: top + w.vision * s + w.language * s / 2, proprio: top + (w.vision + w.language) * s + w.proprio * s / 2 };
    }

    var S1 = 0.44, S2 = 0.16;
    function point(key, t, off) {
      var ey = entryY()[key], xy = exitY()[key];
      var a = { x: PORT_X, y: PORT_Y[key] }, b = { x: AD.x0, y: ey }, c = { x: AD.x1, y: xy }, d = { x: OUT.x - 16, y: OUT.y };
      off = off || 0;
      if (t < S1) { var q = bez(a, { x: a.x + 150, y: a.y }, { x: b.x - 130, y: b.y }, b, t / S1); q.y += off; return q; }
      if (t < S1 + S2) { var k = (t - S1) / S2; return { x: b.x + (c.x - b.x) * k, y: b.y + (c.y - b.y) * k + off * (1 - 0.45 * k), inside: true }; }
      var k3 = (t - S1 - S2) / (1 - S1 - S2), q3 = bez(c, { x: c.x + 100, y: c.y }, { x: d.x - 120, y: d.y }, d, k3);
      q3.y += off * 0.55 * (1 - k3); return q3;
    }

    function spawn(key, t0) {
      var w = widths()[key];
      parts.push({ key: key, t: t0 || 0, off: (Math.random() - 0.5) * Math.max(w - 3, 0), v: (0.9 + Math.random() * 0.2) / TRAVEL });
    }
    function warm() {
      parts = [];
      var p = st.use / 100, n = Math.round(RATE * TRAVEL);
      for (var i = 0; i < n * (1 - p); i++) spawn(Math.random() < 0.5 ? 'vision' : 'language', Math.random());
      for (var j = 0; j < Math.round(n * p); j++) spawn('proprio', Math.random());
    }

    function step(dt) {
      clock += dt;
      var e = Math.min(1, dt * 5);
      shown.use += (st.use - shown.use) * e;
      shown.gain += (st.gain - shown.gain) * e;
      shown.w += (st.use - shown.w) * Math.min(1, dt * 3);
      if (!T.particles) return;
      var p = st.use / 100;
      acc.vl += RATE * (1 - p) * dt; acc.p += RATE * p * dt;
      while (acc.vl >= 1) { acc.vl--; spawn(Math.random() < 0.5 ? 'vision' : 'language'); }
      while (acc.p >= 1) { acc.p--; spawn('proprio'); }
      for (var i = parts.length - 1; i >= 0; i--) { parts[i].t += parts[i].v * dt; if (parts[i].t >= 1) parts.splice(i, 1); }
    }

    function txt(s, x, y, o) {
      ctx.font = (o.w || 500) + ' ' + (o.s || 14) + 'px ' + SANS;
      ctx.fillStyle = o.c || T.ink; ctx.textAlign = o.a || 'left'; ctx.textBaseline = o.b || 'alphabetic';
      if (o.ls) { try { ctx.letterSpacing = o.ls; } catch (e) {} }
      ctx.fillText(s, x, y);
      try { ctx.letterSpacing = '0px'; } catch (e) {}
    }
    function fmtUse(v) { var s = v < 1 ? v.toFixed(2) : v.toFixed(1); return s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') + '%'; }
    function fmtGain(v) { var r = Math.round(v * 10) / 10; return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toFixed(1) + '%p'; }

    function strokePath(key, from, to) {
      ctx.beginPath();
      for (var t = from; t <= to + 1e-6; t += 0.01) { var q = point(key, Math.min(t, to)); if (t === from) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); }
    }

    function roundTrap() {
      var r = AD.r;
      ctx.beginPath();
      ctx.moveTo(AD.x0 + r, AD.t0 + r * 0.37);
      ctx.lineTo(AD.x1 - r, AD.t1 - r * 0.37);
      ctx.quadraticCurveTo(AD.x1, AD.t1, AD.x1, AD.t1 + r);
      ctx.lineTo(AD.x1, AD.b1 - r);
      ctx.quadraticCurveTo(AD.x1, AD.b1, AD.x1 - r, AD.b1 + r * 0.37);
      ctx.lineTo(AD.x0 + r, AD.b0 - r * 0.37);
      ctx.quadraticCurveTo(AD.x0, AD.b0, AD.x0, AD.b0 - r);
      ctx.lineTo(AD.x0, AD.t0 + r);
      ctx.quadraticCurveTo(AD.x0, AD.t0, AD.x0 + r, AD.t0 + r * 0.37);
      ctx.closePath();
    }

    function render() {
      ctx.clearRect(0, 0, W, H);
      var w = widths();
      var keys = ['vision', 'language', 'proprio'];

      keys.forEach(function (k) {
        if (T.ribbonAlpha > 0) {
          ctx.globalAlpha = k === 'proprio' ? Math.min(0.5, T.ribbonAlpha * 2.2) : T.ribbonAlpha;
          ctx.strokeStyle = T[k]; ctx.lineCap = 'round';
          ctx.lineWidth = w[k]; strokePath(k, 0, S1); ctx.stroke();
          ctx.lineWidth = w[k] * 0.55; strokePath(k, S1 + S2, 1); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (T.dashes) {
          ctx.strokeStyle = T[k]; ctx.lineCap = 'butt';
          ctx.setLineDash(k === 'proprio' ? [2, 6] : [10, 7]);
          ctx.lineDashOffset = -clock * 38;
          ctx.globalAlpha = k === 'proprio' ? 1 : 0.75;
          ctx.lineWidth = w[k]; strokePath(k, 0, S1); ctx.stroke();
          ctx.lineWidth = Math.max(w[k] * 0.55, 0.9); strokePath(k, S1 + S2, 1); ctx.stroke();
          ctx.setLineDash([]); ctx.globalAlpha = 1;
        }
      });

      if (T.particles) {
        if (T.glow) ctx.globalCompositeOperation = 'lighter';
        parts.forEach(function (p) {
          var q = point(p.key, p.t, p.off);
          var big = p.key === 'proprio';
          ctx.beginPath(); ctx.arc(q.x, q.y, big ? 3.4 : 1.9, 0, Math.PI * 2);
          ctx.fillStyle = T[p.key];
          ctx.globalAlpha = (q.inside ? 0.25 : 1) * (big ? 1 : T.dotAlpha);
          if (T.glow) { ctx.shadowColor = T[p.key]; ctx.shadowBlur = big ? 12 : 6; }
          ctx.fill();
        });
        ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }

      roundTrap();
      ctx.fillStyle = st.prola ? T.adFillProla : T.adFill; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = st.prola ? T.adStrokeProla : T.adStroke; ctx.stroke();
      txt(st.name, (AD.x0 + AD.x1) / 2, 186, { s: 20, w: 700, a: 'center', c: st.prola ? T.prola : T.ink });
      txt('adapter', (AD.x0 + AD.x1) / 2, 208, { s: 12.5, w: 500, a: 'center', c: T.muted });

      keys.forEach(function (k) {
        ctx.beginPath(); ctx.arc(PORT_X, PORT_Y[k], 5, 0, Math.PI * 2); ctx.fillStyle = T[k]; ctx.fill();
        var lab = { vision: 'Vision', language: 'Language', proprio: 'Proprioception' }[k];
        txt(lab, LABEL_X, PORT_Y[k], { s: 15, w: 600, a: 'right', b: 'middle', c: k === 'proprio' ? T.proprio : T.ink });
      });

      txt(fmtUse(shown.use), LABEL_X, PORT_Y.proprio + 44, { s: 28, w: 750, a: 'right', c: T.proprio });
      txt('of the adapter output', LABEL_X, PORT_Y.proprio + 64, { s: 12.5, w: 500, a: 'right', c: T.muted });

      ctx.beginPath(); ctx.arc(OUT.x, OUT.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = T.ink; ctx.fill();
      txt('Action', OUT.x + 22, OUT.y, { s: 15, w: 600, b: 'middle' });
      txt(fmtGain(shown.gain), OUT.x + 22, OUT.y + 50, { s: 28, w: 750, c: st.prola ? T.prola : T.ink });
      txt('success gain', OUT.x + 22, OUT.y + 70, { s: 12.5, w: 500, c: T.muted });
    }

    function resize() {
      var cw = canvas.parentElement.clientWidth, sc = cw / W, dpr = window.devicePixelRatio || 1;
      canvas.style.width = cw + 'px'; canvas.style.height = H * sc + 'px';
      canvas.width = Math.round(cw * dpr); canvas.height = Math.round(H * sc * dpr);
      ctx.setTransform(sc * dpr, 0, 0, sc * dpr, 0, 0); render();
    }

    var running = false, last = 0;
    function frame(ts) { if (!running) return; var dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; step(dt); render(); requestAnimationFrame(frame); }
    function start() { if (running || reduced) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) start(); else running = false; }); }, { threshold: 0.1 }).observe(canvas);
    else start();

    function select(btn) {
      buttons.forEach(function (b) { var on = b === btn; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
      st.name = btn.dataset.name; st.use = +btn.dataset.use; st.gain = +btn.dataset.gain; st.prola = btn.classList.contains('is-prola');
      if (reduced) { shown.use = st.use; shown.gain = st.gain; shown.w = st.use; render(); }
      if (live) live.textContent = st.name + '. ' + st.use + '% of the adapter output comes from proprioception. Adding proprioception changes success by ' + fmtGain(st.gain).replace('%p', ' percentage points') + '.';
    }
    buttons.forEach(function (btn, i) {
      btn.addEventListener('click', function () { select(btn); });
      btn.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' ? buttons[(i + 1) % buttons.length] : e.key === 'ArrowLeft' ? buttons[(i - 1 + buttons.length) % buttons.length] : null;
        if (n) { e.preventDefault(); select(n); n.focus(); }
      });
    });

    window.addEventListener('resize', resize);
    warm(); resize();
    fig._select = function (name) { var b = buttons.filter(function (x) { return x.dataset.name === name; })[0]; if (b) select(b); };
  }

  Array.prototype.forEach.call(document.querySelectorAll('.channel2'), init);
})();
