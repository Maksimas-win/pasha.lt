/**
 * scene.js — живые сцены главной страницы.
 *   1. «Путь к Пасхе»: 135 свечей, по одной на день; огонь ведётся ползунком.
 *   2. Пасхальная ночь: храм меняется вместе со службой — от полунощницы до утра.
 * Первый экран — отдельно, в art.js. Это надстройка: без JavaScript видны фотографии, все даты и тексты.
 * Рисование идёт, только пока сцена на экране; при prefers-reduced-motion кадр неподвижен.
 */
(function () {
  'use strict';
  var C = window.PashaCore, D = window.PASHA_DATA;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var smooth = function (x, a, b) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5);

  /* ── Огонь: готовое свечение и язычок пламени ── */
  var glow = document.createElement('canvas'); glow.width = glow.height = 128;
  (function () {
    var g = glow.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,214,140,.95)'); r.addColorStop(.12, 'rgba(255,176,84,.55)');
    r.addColorStop(.4, 'rgba(240,120,40,.14)'); r.addColorStop(1, 'rgba(220,90,20,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  })();
  function flame(g, x, y, h, a, sway) {
    g.globalAlpha = a; g.fillStyle = '#FFE9B8';
    g.beginPath(); g.moveTo(x + sway * h * .35, y - h);
    g.quadraticCurveTo(x + h * .34, y - h * .28, x, y);
    g.quadraticCurveTo(x - h * .34, y - h * .28, x + sway * h * .35, y - h); g.fill();
  }

  /* ── Дорожки огней в координатах фотографии: x, y земли, скрыт ли за храмом ── */
  var SETS = {
    church: { w: 1600, h: 858, horizon: 330, unit: 1 / 520, lift: .17, n: 64, speed: .010, loop: true,
      pts: [[640, 672, 1], [585, 712], [440, 772], [470, 838], [690, 872], [900, 856], [1080, 798], [1230, 728], [1285, 688], [1240, 652], [1190, 640, 1], [900, 620, 1], [640, 672, 1]] }
  };
  /** Равные шаги «в мире», а не на снимке: вдали огни стоят теснее. */
  function track(set) {
    var fine = [], out = [], total = 0;
    for (var i = 0; i < set.pts.length - 1; i++) {
      var p0 = set.pts[Math.max(0, i - 1)], p1 = set.pts[i], p2 = set.pts[i + 1], p3 = set.pts[Math.min(set.pts.length - 1, i + 2)];
      for (var k = 0; k < 40; k++) {
        var t = k / 40, t2 = t * t, t3 = t2 * t, f = function (j) {
          return .5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3);
        };
        var q = { x: f(0), y: f(1), hide: (p1[2] || 0) * (1 - t) + (p2[2] || 0) * t };
        q.s = Math.max(.03, (q.y - set.horizon) * set.unit);
        var last = fine[fine.length - 1];
        if (last) total += Math.hypot(q.x - last.x, (q.y - last.y) * 1.6) / q.s;
        q.d = total; fine.push(q);
      }
    }
    for (var m = 0, c = 0; m < 400; m++) { var want = total * m / 399; while (c < fine.length - 1 && fine[c + 1].d < want) c++; out.push(fine[c]); }
    return out;
  }

  function Procession(stage, name) {
    var set = SETS[name], line = track(set), cv = stage.querySelector('.stage__fx'), g = cv.getContext('2d');
    var frame = stage.querySelector('.stage__frame'), W = 0, H = 0, folk = [];
    for (var i = 0; i < set.n; i++) folk.push({ t: (i + Math.random() * .7) / set.n, side: Math.random() * 2 - 1, ph: Math.random() * 9, sz: .8 + Math.random() * .45 });
    this.size = function () { W = frame.clientWidth; H = frame.clientHeight; cv.width = W * DPR; cv.height = H * DPR; };
    this.draw = function (time, amount, alpha) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      if (alpha < .01 || !W) return;
      var k = W / set.w; g.setTransform(DPR * k, 0, 0, DPR * k, 0, 0);
      g.globalCompositeOperation = 'lighter';
      for (var i = 0; i < folk.length; i++) {
        var p = folk[i], order = i / folk.length;
        var show = smooth(amount * 1.15 - order, 0, .15) * alpha;
        if (show <= 0) continue;
        var t = (p.t + (reduce ? 0 : time * set.speed)) % 1, q = line[Math.floor(t * 399)];
        var edge = set.loop ? 1 : smooth(t, 0, .05) * (1 - smooth(t, .93, 1));
        var a = show * edge * (1 - smooth(q.hide, .2, .7)) * (.82 + .18 * Math.sin(time * 7 + p.ph) * Math.sin(time * 3.1 + p.ph));
        if (a < .02) continue;
        var s = q.s * p.sz, x = q.x + p.side * 34 * q.s, y = q.y - (q.y - set.horizon) * set.lift + Math.sin(time * 3 + p.ph) * 2 * q.s;
        var R = 84 * s + 7;
        g.globalAlpha = a * .2; g.drawImage(glow, x - R * 1.25, q.y - R * .32, R * 2.5, R * .64);
        g.globalAlpha = a * .55; g.drawImage(glow, x - R, y - R, R * 2, R * 2);
        flame(g, x, y + 6 * s, Math.max(3.4, 21 * s), a, Math.sin(time * 4 + p.ph) * .5);
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    };
  }

  /** Цикл рисования, который работает только на видимом экране. */
  function loop(el, resize, draw) {
    var on = false, raf = 0;
    function tick(ms) { draw(ms / 1000); if (on && !reduce) raf = requestAnimationFrame(tick); }
    function start() { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
    new ResizeObserver(function () { resize(); draw(performance.now() / 1000); }).observe(el);
    new IntersectionObserver(function (e) { on = e[0].isIntersecting && !document.hidden; if (on) start(); else cancelAnimationFrame(raf); }).observe(el);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { on = false; cancelAnimationFrame(raf); } else { var r = el.getBoundingClientRect(); on = r.bottom > 0 && r.top < innerHeight; if (on) start(); } });
    return start;
  }

  /* ── Пасхальная ночь ── */
  function night() {
    var sec = document.querySelector('.night'), stage = sec && sec.querySelector('[data-stage]');
    if (!stage) return;
    var run = new Procession(stage, 'church'), steps = sec.querySelectorAll('.night__step');
    var warm = stage.querySelector('.stage__img--candles'), day = stage.querySelector('.stage__img--day'), p = 0, first = true;
    /** Сколько шагов пройдено: 0 — заголовок, 1 — полунощница … 4 — литургия. */
    function where() {
      var mid = innerHeight * .62, v = 0;
      for (var i = 0; i < steps.length; i++) { var r = steps[i].getBoundingClientRect(); v += clamp((mid - r.top) / r.height, 0, 1); }
      return v;
    }
    var start = loop(stage, run.size, function (t) {
      if (stage.classList.contains('has-art')) return; // ночь показывает трёхмерная модель (art.js)
      var w = where(); p = first || reduce ? w : p + (w - p) * .12; first = false;
      var walk = smooth(p, 1.0, 1.7), feast = smooth(p, 2.0, 2.6), dawn = smooth(p, 3.0, 3.75);
      warm.style.opacity = (Math.min(1, walk * .85 + feast * .15) * (reduce ? 1 : .96 + .04 * Math.sin(t * 5))).toFixed(3);
      warm.style.filter = 'brightness(' + (1 + feast * .45).toFixed(2) + ')';
      day.style.opacity = dawn.toFixed(3);
      run.draw(t, walk, 1 - smooth(p, 3.0, 3.5));
    });
    if (reduce) addEventListener('scroll', start, { passive: true });
  }

  /* ── Путь к Пасхе ── */
  var WAX = { prep: '#C9B3B8', lent: '#9C6BD6', holy: '#C23A52', after: '#FFF3D6', green: '#7FCB95' };
  var stopWay = null, kept = null;
  function way() {
    var box = document.querySelector('[data-way]');
    if (!box || box.dataset.ready || !C || !D) return;
    var path = C.getPath(D.site, window.PASHA_NOW ? window.PASHA_NOW() : Date.now());
    if (!path) return;
    if (stopWay) stopWay();
    box.dataset.ready = '1'; box.hidden = false;
    var cv = box.querySelector('canvas'), g = cv.getContext('2d'), range = box.querySelector('.way__range'), card = box.querySelector('[data-way-card]');
    var t = D.t.path, L = D.site.languages[D.lang].locale, W = 0, H = 0, pad = 20, alive = true, swept = false, lit = path.first - 1, sel;
    var stops = path.items.map(function (i) { return i.offset; }).filter(function (o, k, a) { return a.indexOf(o) === k; }).sort(function (a, b) { return a - b; });
    var home = path.now >= path.first && path.now <= path.last ? path.now : 0;
    function periodOf(d) { return d < -48 ? 'prep' : d < -6 ? 'lent' : d < 0 ? 'holy' : 'after'; }
    function wax(d) { return d >= 48 && d <= 56 ? WAX.green : WAX[periodOf(d)]; }

    function show(d) {
      sel = kept = d; range.value = d;
      var date = C.addDays(path.pascha, d), hit = C.pathItemAt(path, d), it = hit.item, tx = it && t.items[it.id];
      var name = tx ? tx.name : t.periods[periodOf(d)];
      var count = d < 0 ? C.fmt(t.before, { n: C.days(-d, L) }) : d === 0 ? '' : C.fmt(t.after, { n: d + 1 });
      if (d >= -48 && d < 0) count = C.fmt(t.lentDay, { n: d + 49 }) + ' · ' + count;
      var html = '<p class="way__date"><span class="way__day">' + C.esc(C.dayMonth(date, L).day) + '</span> <span class="way__month">' + C.esc(C.dayMonth(date, L).month) + '</span><span class="way__wd">' + C.esc(C.weekday(date, L)) + '</span></p>' +
        '<div class="way__what"><p class="way__period">' + C.esc(t.periods[periodOf(d)]) + (d === path.now ? ' · ' + C.esc(t.today) : '') + '</p><p class="way__name">' + C.esc(name) + '</p>' +
        (tx ? '<p class="way__text">' + C.esc(tx.text) + '</p>' : '') + (count ? '<p class="way__count">' + C.esc(count) + '</p>' : '') + '</div>';
      card.innerHTML = html; card.style.setProperty('--wax', wax(d));
      range.setAttribute('aria-valuetext', C.dateWeekday(date, L) + '. ' + name);
      if (reduce) { lit = d; draw(0); }
    }
    function X(d) { return pad + (d - path.first) / (path.last - path.first) * (W - 2 * pad); }
    function ground(d) { var h = d <= 0 ? Math.pow((d - path.first) / -path.first, 2.1) : 1 - .5 * smooth(d, 0, path.last); return H * .9 - h * H * .34; }
    function size() { W = box.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; pad = Math.max(16, Math.min(W * .04, 60)); range.style.left = pad + 'px'; range.style.width = (W - 2 * pad) + 'px'; }
    /** Камешек: освещённая левая грань, тень справа и снизу. */
    function stone(x, y, w, h, c, a) {
      g.globalAlpha = a; g.fillStyle = c; g.fillRect(x, y, w, h); if (w < 2.4) return;
      g.globalAlpha = a * .5; g.fillStyle = '#fff'; g.fillRect(x, y, w * .26, h); g.fillRect(x, y, w, Math.min(1, h * .2));
      g.globalAlpha = a * .42; g.fillStyle = '#1A0508'; g.fillRect(x + w * .7, y, w * .3, h); g.fillRect(x, y + h - Math.min(1.2, h * .2), w, Math.min(1.2, h * .2));
    }
    function draw(time) {
      if (!W) return;
      if (reduce) lit = sel;
      g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
      var gap = (W - 2 * pad) / (path.last - path.first), d, burst = smooth(lit, -2, 1);
      // Зарево Пасхи
      if (burst > 0) { g.globalAlpha = burst * .75; var R = Math.min(W * .5, H * .6); g.drawImage(glow, X(0) - R, ground(0) - H * .2 - R, R * 2, R * 2); }
      // Дорога из смальты: на каждый день свой ряд камней
      var by = clamp(gap * .5, 2.4, 6);
      for (d = path.first; d <= path.last; d += .5) {
        var gx = X(d), gy = ground(d), sl = Math.atan2(ground(d + .5) - ground(d - .5), gap), was = d <= lit;
        for (var ro = 0; ro < 2; ro++) {
          var hs = Math.abs(Math.sin(d * 127.1 + ro * 311.7) * 43758.5) % 1; g.save(); g.translate(gx + (ro ? gap * .25 : 0), gy + 3 + ro * (by + 1)); g.rotate(sl);
          stone(-gap * .25 + .4, 0, gap * .5 - .8, by, hs > .8 ? '#FFE6AC' : hs > .4 ? '#D79A3A' : hs > .2 ? '#B3202E' : wax(Math.floor(d)), was ? .95 : .34); g.restore();
        }
      }
      for (d = path.first; d <= path.last; d++) {
        var sun = ((d % 7) + 7) % 7 === 0, near = Math.exp(-Math.pow((d - lit) / 3.2, 2));
        var h = (d === 0 ? H * .3 : H * (sun ? .125 : .07)) + near * H * .045, x = X(d), y = ground(d) + 3, on = smooth(lit - d, -1, 0);
        var th = d === 0 ? clamp(gap * 2.1, 9, 22) : clamp(gap * (sun ? .8 : .62), 1.8, 9);
        // Свеча сложена из камней; пасхальная — с красными и золотыми поясами
        var n = Math.max(2, Math.round(h / clamp(th * 1.05, 5, 15))), st = h / n;
        for (var i = 0; i < n; i++) { var tone = d === 0 ? (i % 4 === 1 ? '#C22737' : i % 4 === 3 ? '#E6A83E' : '#FFF3D6') : wax(d); stone(x - th / 2, y - st * (i + 1), th, st - (th > 3 ? 1 : .5), tone, .30 + .7 * on); }
        if (on > 0) {
          var fl = reduce ? 1 : .85 + .15 * Math.sin(time * 6 + d * 1.7), fh = (d === 0 ? 30 : sun ? 12 : 9) * (W < 700 ? .8 : 1) * fl, r = (d === 0 ? 120 : sun ? 30 : 17) * (1 + near * .7);
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = on * (d === 0 ? .9 : .55) * fl; g.drawImage(glow, x - r, y - h - fh * .4 - r, r * 2, r * 2);
          g.globalCompositeOperation = 'source-over'; flame(g, x, y - h + 1, fh, on, reduce ? 0 : Math.sin(time * 3 + d) * .4);
        }
      }
      g.globalAlpha = 1;
      if (path.now >= path.first) { g.fillStyle = '#F0616F'; g.beginPath(); g.arc(X(path.now), ground(path.now) + 24, 4, 0, 7); g.fill(); }
      var sx = X(sel), sy = ground(sel); g.strokeStyle = '#EDCD8E'; g.beginPath(); g.moveTo(sx, sy + 20); g.lineTo(sx, H - 18); g.stroke();
      // Ползунок — золотой самоцвет
      var gem = g.createRadialGradient(sx - 3, H - 14, 1, sx, H - 11, 10); gem.addColorStop(0, '#FFF6DC'); gem.addColorStop(.35, '#F2C566'); gem.addColorStop(1, '#8A5518');
      g.fillStyle = '#3F250B'; g.beginPath(); g.arc(sx, H - 9, 10, 0, 7); g.fill(); g.fillStyle = gem; g.beginPath(); g.arc(sx, H - 11, 9, 0, 7); g.fill();
    }
    show(kept === null || kept < path.first ? home : kept);
    var sweep = null;
    loop(box, size, function (time) {
      if (!alive) return;
      if (!swept && !reduce) { var b = cv.getBoundingClientRect(); if (b.top < innerHeight * .7) { swept = true; sweep = time; } }
      if (sweep !== null) { var k = clamp((time - sweep) / 3.2, 0, 1); lit = path.first - 1 + (sel - path.first + 1) * (1 - Math.pow(1 - k, 2.4)); if (k === 1) sweep = null; }
      else if (swept) lit += (sel - lit) * .16;
      draw(time);
    });
    range.addEventListener('input', function () { swept = true; sweep = null; show(+range.value); });
    Array.prototype.forEach.call(box.querySelectorAll('[data-way-step]'), function (b) {
      b.addEventListener('click', function () {
        var dir = +b.getAttribute('data-way-step');
        var to = dir > 0 ? stops.filter(function (o) { return o > sel; })[0] : stops.filter(function (o) { return o < sel; }).pop();
        if (to !== undefined) { swept = true; sweep = null; show(to); }
      });
    });
    stopWay = function () { alive = false; };
    // На телефоне открыта только текущая глава: список не растягивает страницу
    if (matchMedia('(max-width: 760px)').matches) Array.prototype.forEach.call(document.querySelectorAll('.chapter'), function (c) { c.open = c.hasAttribute('data-active'); });
  }

  function init() { night(); way(); document.addEventListener('pasha:render', way); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
