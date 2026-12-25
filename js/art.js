/**
 * art.js — первый экран: трёхмерная пасхальная мозаика (WebGL2, без библиотек).
 *
 * Храм построен в объёме по приходской фотографии: притвор со щипцом, четверик с закомарами,
 * световой барабан, пять глав. Каждый кусочек смальты — отдельный камень с фаской, бликом и тенью.
 * Небо — кубистические плоскости на разной глубине, расходящиеся от Креста. Ночь сменяется утром от Креста наружу.
 * Курсор или палец — это свет: камни под ним приподнимаются и вспыхивают.
 * Крест (images/cross.svg) — цельная форма: не дробится, не разлетается и не наклоняется.
 * Та же модель проходит через пасхальную ночь: полунощница, крестный ход вокруг храма, утреня, рассвет.
 * Дерево расцветает к Пасхе. Без WebGL2 или JavaScript видна готовая картинка morning-1600.webp.
 */
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CROSS = 'M32 1a6 6 0 0 1 6 6v1.1a6 6 0 1 1-1 11.6V30h7.3a6 6 0 1 1 11.6-1H57a6 6 0 0 1 0 12h-1.1a6 6 0 1 1-11.6-1H37v36.3a6 6 0 1 1 1 11.6V89a6 6 0 0 1-12 0v-1.1a6 6 0 1 1 1-11.6V40h-7.3a6 6 0 1 1-11.6 1H7a6 6 0 0 1 0-12h1.1a6 6 0 1 1 11.6 1H27V19.7a6 6 0 1 1-1-11.6V7a6 6 0 0 1 6-6Z';
  var PI = Math.PI, clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  /* Материалы: 0 смальта, 1 золото, 2 окно, 3 блестящее стекло, 4 затирка */
  var FLAME = [-262, 218, 330];

  /**
   * Мастерская модели. Самостоятельна: её текст целиком передаётся в фоновый поток (Worker),
   * поэтому страница не подвисает, пока выкладываются тысячи камней.
   */
  function workshop() {
    var PI = Math.PI, clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  function rnd(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function crs(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function nrm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }

  /* ── Модель ── */
  function build(bloom, cp, FLAME) {
    var r = rnd(2027), GROUT = [34, 14, 20], N = 0, cap = 420000, buf = new ArrayBuffer(cap * 36), f32, i8, u8;
    function views() { f32 = new Float32Array(buf); i8 = new Int8Array(buf); u8 = new Uint8Array(buf); } views();
    /** Вершина в 36 байт: положение, центр камня, нормаль, цвет с материалом, случайное число. */
    function vert(p, n, c, col, mat, seed) {
      if (N === cap) { var old = u8; cap *= 1.4; cap |= 0; buf = new ArrayBuffer(cap * 36); views(); u8.set(old); }
      var d = N * 9, b = N++ * 36;
      f32[d] = p[0]; f32[d + 1] = p[1]; f32[d + 2] = p[2]; f32[d + 3] = c[0]; f32[d + 4] = c[1]; f32[d + 5] = c[2]; f32[d + 8] = seed;
      i8[b + 24] = n[0] * 127; i8[b + 25] = n[1] * 127; i8[b + 26] = n[2] * 127; u8[b + 28] = col[0]; u8[b + 29] = col[1]; u8[b + 30] = col[2]; u8[b + 31] = mat;
    }
    /** Камень: многоугольник pts (против часовой стрелки со стороны нормали n), толщина th. */
    function stone(pts, n, th, col, mat, o) {
      o = o || {}; var m = pts.length, c = [0, 0, 0], i; pts.forEach(function (p) { c = add(c, p, 1 / m); });
      var seed = o.seed !== undefined ? o.seed : r(), gap = o.gap === undefined ? 1.3 : o.gap, bev = o.bev === undefined ? 2.2 : o.bev, v = 1 + (r() - .5) * (o.vary === undefined ? .2 : o.vary);
      var tone = [clamp(col[0] * v, 0, 255), clamp(col[1] * v, 0, 255), clamp(col[2] * v, 0, 255)];
      function inset(p, g) { var d = sub(c, p), l = Math.hypot(d[0], d[1], d[2]) || 1; return add(p, d, Math.min(.42, g / l)); }
      var low = pts.map(function (p) { return inset(p, gap); }), top = pts.map(function (p) { return add(inset(p, gap + bev), n, th); });
      var j = o.jit === undefined ? .1 : o.jit, tn = nrm([n[0] + (r() - .5) * j * 2, n[1] + (r() - .5) * j * 2, n[2] + (r() - .5) * j * 2]);
      for (i = 1; i < m - 1; i++) {
        if (!o.open) { vert(pts[0], n, c, GROUT, 4, seed); vert(pts[i], n, c, GROUT, 4, seed); vert(pts[i + 1], n, c, GROUT, 4, seed); }
        vert(top[0], tn, c, tone, mat, seed); vert(top[i], tn, c, tone, mat, seed); vert(top[i + 1], tn, c, tone, mat, seed);
      }
      for (i = 0; i < m; i++) {
        var k = (i + 1) % m, sn = nrm(crs(sub(low[k], low[i]), sub(top[i], low[i])));
        [low[i], low[k], top[k], low[i], top[k], top[i]].forEach(function (p) { vert(p, sn, c, tone, mat, seed); });
      }
    }
    /** Криволинейная поверхность f(u,v) из рядов камней. */
    function surface(f, nu, nv, th, colf, mat, o) {
      for (var j = 0; j < nv; j++) for (var i = 0; i < nu; i++) {
        var s = o && o.brick && j % 2 ? .5 : 0, a = clamp((i + s) / nu, 0, 1), b = clamp((i + 1 + s) / nu, 0, 1); if (b - a < .01) continue;
        var p = [f(a, j / nv), f(b, j / nv), f(b, (j + 1) / nv), f(a, (j + 1) / nv)], n = nrm(crs(sub(p[2], p[0]), sub(p[3], p[1])));
        var q = [p[0]]; for (var k = 1; k < 4; k++) if (Math.hypot.apply(null, sub(p[k], q[q.length - 1])) > .6) q.push(p[k]);
        if (q.length > 2) stone(q, n, th, colf((a + b) / 2, (j + .5) / nv, i, j), mat, o);
      }
    }
    /** Плоская стена: выпуклый контур shape заполняется кладкой cw × ch. */
    function clip(sq, shape) {
      var out = sq;
      for (var i = 0; i < shape.length && out.length; i++) {
        var a = shape[i], b = shape[(i + 1) % shape.length], inp = out; out = [];
        var side = function (p) { return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); };
        for (var k = 0; k < inp.length; k++) { var p = inp[k], q = inp[(k + 1) % inp.length], d0 = side(p), d1 = side(q); if (d0 >= 0) out.push(p); if ((d0 >= 0) !== (d1 >= 0)) { var t = d0 / (d0 - d1); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
      }
      return out;
    }
    function wall(place, n, shape, cw, ch, th, colf, mat, o) {
      var xs = shape.map(function (p) { return p[0]; }), ys = shape.map(function (p) { return p[1]; }), x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
      for (var j = 0; y0 + j * ch < y1 - .1; j++) for (var x = x0 - (j % 2 ? cw / 2 : 0); x < x1; x += cw) {
        var y = y0 + j * ch, c = clip([[x, y], [x + cw, y], [x + cw, y + ch], [x, y + ch]], shape), ar = 0;
        c.forEach(function (p, i) { var q = c[(i + 1) % c.length]; ar += p[0] * q[1] - q[0] * p[1]; }); if (c.length < 3 || ar / 2 < Math.min(14, cw * ch * .1)) continue;
        stone(c.map(place), n, th, colf(x + cw / 2, y + ch / 2), mat, o);
      }
    }
    function arch(x, y, w, h) { var p = [[x - w, y], [x + w, y]]; for (var i = 0; i <= 8; i++) p.push([x + Math.cos(i / 8 * PI) * w, y + h - w + Math.sin(i / 8 * PI) * w]); return p; }

    /* Палитра весеннего утра */
    var K = {}; var src = { cream: '#F6DFA9', cream2: '#EFD293', cream3: '#FBEBC4', brick: '#D3A06A', stone: '#8A7A74', roof: '#B62D2A', roof2: '#8E1E26', blue: '#1F63B4', blue2: '#2F80D0', blue3: '#164A8E', wood: '#7A1F26', frame: '#6A2320', win: '#F2A63A', gold: '#F0AC3C', path: '#D98A72', path2: '#BE6A58', g1: '#7FB04A', g2: '#4E9145', g3: '#A9C654', g4: '#2F7347', pine: '#2F7A52', pine2: '#1F5B44', trunk: '#6B3732', petal: '#FFC9D2', petal2: '#F48FA3', petal3: '#FFE6E6', leaf: '#6FB04C', egg: '#D3222F', egg2: '#A8121F', wax: '#FFF0CC', wax2: '#F0D49A' };
    Object.keys(src).forEach(function (k) { K[k] = hex(src[k]); });
    var SKY = ['#FFDFA0', '#F5AE3A', '#EE7C62', '#FFC96A', '#62B4C8', '#F6B49C', '#DD5344', '#9CD0C8', '#FFE9BE', '#EC9230'].map(hex);
    function pick(a) { return a[r() * a.length | 0]; }

    /* Небо: ряды смальты расходятся от купола; крупные клинья лежат на разной глубине */
    var sc = [0, 520, -430], q = rnd(41), wedge = [], bands = [150, 236, 352, 500, 700, 1500];
    bands.forEach(function (b, i) { var n = 8 + i * 2, w = []; for (var k = 0; k < n; k++) w.push({ c: SKY[(k * 3 + i * 2 + (q() * 3 | 0)) % SKY.length], z: q() * 150, a: (q() - .5) * .7, b: (q() - .5) * .7 }); wedge.push({ n: n, off: q() * 6, w: w }); });
    for (var R = 14; R < 1330; R += (R < 480 ? 26 : 38)) {
      var step = R < 480 ? 26 : 38, cnt = Math.max(8, Math.round(2 * PI * (R + step / 2) / (step * 1.25))), bi = 0; while (R >= bands[bi]) bi++;
      for (var i = 0; i < cnt; i++) {
        var a0 = i / cnt * 2 * PI + R * .013, a1 = a0 + 2 * PI / cnt, am = (a0 + a1) / 2, mx = Math.cos(am) * (R + step / 2), my = Math.sin(am) * (R + step / 2);
        if (mx < -960 || mx > 1000 || my + sc[1] < -60 || my > 660) continue;
        var W = wedge[bi], w = W.w[Math.floor((((am + W.off) / (2 * PI)) % 1) * W.n) % W.n], z = sc[2] + (R < 144 ? 60 : w.z);
        var spark = R >= 144 && r() < .09; var pt = function (an, ra) { return [sc[0] + Math.cos(an) * ra, sc[1] + Math.sin(an) * ra, z]; };
        stone([pt(a0, R), pt(a1, R), pt(a1, R + step), pt(a0, R + step)], nrm([w.a, w.b, 1]), 9, R < 118 ? pick([K.egg, K.egg2, K.egg2]) : R < 144 ? K.gold : spark ? K.gold : w.c, R < 118 ? 3 : R < 144 || spark ? 1 : 0, { vary: .24, jit: .13 });
      }
    }
    var hub = []; for (i = 0; i < 9; i++) hub.push([sc[0] + Math.cos(i / 9 * 2 * PI) * 15, sc[1] + Math.sin(i / 9 * 2 * PI) * 15, sc[2] + 60]); stone(hub, [0, 0, 1], 9, K.gold, 1);
    /* Земля: мощёная дорожка вокруг храма и луг */
    for (R = 120; R < 1000; R += 34) { cnt = Math.round(2 * PI * R / 44); for (i = 0; i < cnt; i++) { a0 = i / cnt * 2 * PI + R; a1 = a0 + 2 * PI / cnt; am = (a0 + a1) / 2; mx = Math.cos(am) * R; var mz = Math.sin(am) * R; if (mz < -400 || mz > 620) continue;
      var lane = Math.abs(mx + mz * .62) < 62 && mz > 100, gp = function (an, ra) { return [Math.cos(an) * ra, 0, Math.sin(an) * ra]; };
      var col = R < 330 || lane ? pick([K.path, K.path2, K.path]) : [K.g1, K.g2, K.g3, K.g4, K.g1, K.g3, K.g2][Math.floor(((am + R * .0011) % 6.283) / 6.283 * 21) % 7];
      stone([gp(a1, R), gp(a0, R), gp(a0, R + 34), gp(a1, R + 34)], [0, 1, 0], 6, col, 0, { vary: .22 }); } }

    /* Храм. Местные оси: x — вдоль фасада, z — к зрителю; поворот как на фотографии */
    var th = -.62, ca = Math.cos(th), sa = Math.sin(th);
    function T(p) { return [p[0] * ca + p[2] * sa, p[1], -p[0] * sa + p[2] * ca]; }
    function face(dir, dist, cx) { // dir: 0 фасад (+z), 1 правая сторона (+x), 2 левая
      var n = T(dir === 0 ? [0, 0, 1] : dir === 1 ? [1, 0, 0] : [-1, 0, 0]);
      return { n: n, at: function (lift) { return function (p) { return T(dir === 0 ? [cx + p[0], p[1], dist + lift] : dir === 1 ? [dist + lift, p[1], cx - p[0]] : [-dist - lift, p[1], cx + p[0]]); }; } };
    }
    function bricks(top) { return function (x, y) { return y < 20 ? K.stone : y < 58 && r() < .22 ? K.brick : top && Math.abs(y - top) < 8 ? K.cream3 : pick([K.cream, K.cream2, K.cream, K.cream3]); }; }
    var WL = { vary: .1, gap: .9, bev: 1.7, jit: .07 };
    function windowAt(F, x, y, w, h) { wall(F.at(3), F.n, arch(x, y - 3, w + 4.5, h + 7), 200, 200, 4, function () { return K.frame; }, 0, { gap: 0, bev: 1.5 }); wall(F.at(7), F.n, arch(x, y, w, h), w, h / 4 + .01, 2.5, function () { return K.win; }, 2, { gap: .8, bev: .8, jit: .05 }); }
    var A = 96, HN = 168, GN = 252, Z0 = 120, Z1 = 262, M = 128, HM = 214, RZ = 78; // притвор и четверик
    // притвор
    var Fr = face(0, Z1, 0); wall(Fr.at(0), Fr.n, [[-A, 0], [A, 0], [A, HN], [0, GN], [-A, HN]], 17, 10, 4, bricks(HN), 0, WL);
    var Ns = face(1, A, (Z0 + Z1) / 2); wall(Ns.at(0), Ns.n, [[-(Z1 - Z0) / 2, 0], [(Z1 - Z0) / 2, 0], [(Z1 - Z0) / 2, HN], [-(Z1 - Z0) / 2, HN]], 17, 10, 4, bricks(HN - 6), 0, WL);
    var Nl = face(2, A, (Z0 + Z1) / 2); wall(Nl.at(0), Nl.n, [[-(Z1 - Z0) / 2, 0], [(Z1 - Z0) / 2, 0], [(Z1 - Z0) / 2, HN], [-(Z1 - Z0) / 2, HN]], 17, 10, 4, bricks(HN - 6), 0, WL);
    surface(function (u, v) { return T([12 + (A + 2) * (1 - v) - 12, HN - 8 + (GN - HN + 14) * v, Z1 + 12 - (Z1 - Z0 + 12) * u]); }, 15, 6, 5, function (u, v, i) { return i % 2 ? K.roof : K.roof2; }, 3, { vary: .16 });
    surface(function (u, v) { return T([-(A + 2) * (1 - v), HN - 8 + (GN - HN + 14) * v, Z0 + (Z1 - Z0 + 12) * u]); }, 15, 6, 5, function (u, v, i) { return i % 2 ? K.roof : K.roof2; }, 3, { vary: .16 });
    windowAt(Fr, -40, 116, 11, 46); windowAt(Fr, 0, 116, 12, 64); windowAt(Fr, 40, 116, 11, 46); windowAt(Ns, 0, 62, 11, 48);
    wall(Fr.at(3), Fr.n, arch(0, 0, 31, 92), 200, 200, 5, function () { return K.cream3; }, 0, { gap: 0, bev: 2 }); wall(Fr.at(8), Fr.n, arch(0, 0, 24, 84), 12, 21, 3, function () { return K.wood; }, 3, { gap: .8, bev: 1 });
    surface(function (u, v) { return T([-46 + 92 * u, 7, Z1 + 44 - 40 * v]); }, 6, 2, 4, function () { return K.path2; }, 0); surface(function (u, v) { return T([-46 + 92 * u, 7 * v, Z1 + 44]); }, 6, 1, 3, function () { return K.path2; }, 0);
    // четверик: стены, закомары, своды
    [0, 1, 2].forEach(function (d) {
      var F = face(d, M, 0); wall(F.at(0), F.n, [[-M, 0], [M, 0], [M, HM], [-M, HM]], 17, 10, 4, bricks(HM - 12), 0, WL);
      var z = []; for (var i = 0; i <= 14; i++) z.push([Math.cos(i / 14 * PI) * RZ, HM + Math.sin(i / 14 * PI) * RZ]); wall(F.at(6), F.n, z, 17, 10, 4, bricks(0), 0, WL);
      surface(function (u, v) { var a = (1 - u) * PI, R = RZ + 11 * v, p = [Math.cos(a) * R, HM + Math.sin(a) * R]; return F.at(10)(p); }, 16, 1, 7, function (u, v, i) { return i % 2 ? K.cream3 : K.cream2; }, 0, { vary: .08 });
      surface(function (u, v) { var a = (1 - u) * PI, p = [Math.cos(a) * (RZ + 10), HM + Math.sin(a) * (RZ + 10)]; return F.at(9 - (M + 9) * v)(p); }, 14, 7, 5, function (u, v, i, j) { return (i + j) % 2 ? K.roof : K.roof2; }, 3, { vary: .14 });
      if (d) { windowAt(F, -25, 96, 9, 72); windowAt(F, 0, 96, 10, 96); windowAt(F, 25, 96, 9, 72); var o = []; for (i = 0; i < 12; i++) o.push([Math.cos(i / 12 * 2 * PI) * 13, HM + 34 + Math.sin(i / 12 * 2 * PI) * 13]); wall(F.at(9), F.n, o, 200, 200, 4, function () { return K.frame; }, 0, { gap: 0 }); wall(F.at(13), F.n, o.map(function (p) { return [p[0] * .7, HM + 34 + (p[1] - HM - 34) * .7]; }), 9, 9, 2, function () { return K.win; }, 2, { gap: .5, bev: .6 }); }
      [-1, 1].forEach(function (s) { wall(F.at(4), F.n, [[s * 104 - 21, 0], [s * 104 + 21, 0], [s * 104 + 21, HM + 12], [s * 104 - 21, HM + 12]], 14, 10, 5, bricks(HM), 0, WL); });
    });
    /* Тела вращения: главы, барабаны, свеча, яйцо, сосны */
    function lathe(x, z, prof, nu, nv, th, colf, mat, o) { surface(function (u, v) { var p = prof(v), a = u * 2 * PI; return [x + Math.sin(a) * p[0], p[1], z + Math.cos(a) * p[0]]; }, nu, nv, th, colf, mat, o); }
    function onion(R, y) { return function (v) { var t = v, w = t < .42 ? .68 + .37 * Math.sin(t / .42 * PI / 2) : 1.05 * Math.pow(Math.cos((t - .42) / .58 * PI / 2), 1.25) * (1 - .1 * Math.sin((t - .42) / .58 * PI)) + .035; return [R * w, y + R * 2.15 * t]; }; }
    function head(x, z, y, R, dr, dh) {
      lathe(x, z, function (v) { return [dr, y + dh * v]; }, Math.max(12, Math.round(dr / 2.6)), Math.max(3, Math.round(dh / 11)), 3, function (u, v, i, j) { return R > 40 ? (i % 2 ? K.wood : K.cream) : pick([K.roof, K.roof2]); }, 0, { vary: .12 });
      lathe(x, z, function (v) { return [dr + 5, y + dh - 4 + 7 * v]; }, Math.max(12, Math.round(dr / 2.6)), 1, 3, function () { return K.gold; }, 1);
      lathe(x, z, onion(R, y + dh), R > 40 ? 26 : 16, R > 40 ? 13 : 8, R > 40 ? 3.4 : 2.4, function (u, v, i, j) { return (i + (j >> 1)) % 3 === 0 ? K.blue2 : i % 2 ? K.blue : K.blue3; }, 3, { vary: .18, jit: .07, bev: R > 40 ? 2 : 1.4, gap: 1 });
      lathe(x, z, function (v) { var a = (v - .5) * PI; return [Math.cos(a) * R * .15 + .3, y + dh + R * 2.18 + Math.sin(a) * R * .15]; }, 10, 5, 1, function () { return K.gold; }, 1, { gap: .3, bev: .4 });
      return y + dh + R * 2.24;
    }
    var tops = [], C0 = T([0, 0, 0]); tops.push([C0[0], head(C0[0], C0[2], HM + 64, 60, 41, 62), C0[2], 1.02, -1]);
    for (i = 0; i < 12; i++) if (i % 2 === 0) { var wa = i / 12 * 2 * PI, wn = [Math.sin(wa), 0, Math.cos(wa)], wx = [Math.cos(wa), 0, -Math.sin(wa)]; (function (n, u) { wall(function (p) { return add(add([n[0] * 45, p[1], n[2] * 45], u, p[0]), n, 0); }, n, arch(0, HM + 76, 7.5, 40), 7.5, 13, 2, function () { return K.win; }, 2, { gap: .6, bev: .6 }); })(wn, wx); }
    [[-104, 104], [104, 104], [104, -104], [-104, -104]].forEach(function (c) { var p = T([c[0], 0, c[1]]); lathe(p[0], p[2], function (v) { return [32 - 13 * v, HM + 10 + 34 * v]; }, 12, 4, 3, function () { return pick([K.roof, K.roof2]); }, 3); tops.push([p[0], head(p[0], p[2], HM + 42, 25, 14, 12), p[2], .5, -2]); });

    /* Кресты: цельная золотая форма, всегда прямо */
    var NP = cp.length, i;
    var area = 0; cp.forEach(function (p, i) { var q = cp[(i + 1) % NP]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) cp.reverse();
    var tri = ears(cp), ns = cp.map(function (p, i) { var a = cp[(i + NP - 1) % NP], b = cp[(i + 1) % NP]; return nrm([b[1] - a[1], a[0] - b[0], 0]); });
    tops.forEach(function (t) {
      var s = t[3], c = [t[0], t[1] + 45 * s, t[2]], P = function (i, inn, z) { return [t[0] + (cp[i][0] - ns[i][0] * inn) * s, t[1] + (cp[i][1] - ns[i][1] * inn) * s, t[2] + z * s]; };
      tri.forEach(function (f) { f.forEach(function (i) { vert(P(i, 1.6, 6), [0, 0, 1], c, K.gold, 1, t[4]); }); });
      for (var i = 0; i < NP; i++) { var k = (i + 1) % NP; [[4, 0, 6, 1.6], [-5, 0, 4, 0]].forEach(function (b, bi) { var A0 = P(i, b[1], b[0]), A1 = P(k, b[1], b[0]), B0 = P(i, b[3], b[2]), B1 = P(k, b[3], b[2]), n0 = nrm([ns[i][0], ns[i][1], bi ? 0 : .9]), n1 = nrm([ns[k][0], ns[k][1], bi ? 0 : .9]); [[A0, n0], [A1, n1], [B1, n1], [A0, n0], [B1, n1], [B0, n0]].forEach(function (z) { vert(z[0], z[1], c, K.gold, 1, t[4]); }); }); }
    });

    /* Сосны */
    [[-330, -150, 1.25], [-410, 10, 1.05], [-250, -290, 1.1], [-520, -170, 1.4], [420, -300, 1.2], [560, -230, 1.35], [-640, 20, 1.2]].forEach(function (t) { for (var k = 0; k < 4; k++) (function (k) { lathe(t[0], t[1], function (v) { return [(82 - k * 17) * t[2] * (1 - v) + .5, (24 + k * 54 + 92 * v) * t[2]]; }, 13 - k * 2, 4, 4, function (u, v, i) { return i % 2 ? K.pine : K.pine2; }, 0, { vary: .3 }); })(k); });
    /* Цветущее дерево */
    var tips = [], qb = rnd(77);
    function limb(a, b, c, w0, w1) { var f = function (t) { return add(add([a[0] * (1 - t) * (1 - t), a[1] * (1 - t) * (1 - t), a[2] * (1 - t) * (1 - t)], b, 2 * t * (1 - t)), c, t * t); }; surface(function (u, v) { var p = f(v), w = w0 + (w1 - w0) * v, an = u * 2 * PI, d = nrm(sub(f(Math.min(1, v + .05)), f(Math.max(0, v - .05)))), sx = nrm(crs(d, [0, 0, 1])), sz = crs(sx, d); return add(add(p, sx, Math.sin(an) * w), sz, Math.cos(an) * w); }, 7, Math.max(4, Math.round(Math.hypot.apply(0, sub(a, c)) / 24)), 2.5, function () { return K.trunk; }, 0, { vary: .3 }); for (var k = 3; k <= 10; k++) tips.push(f(k / 10)); }
    var tx = 352, tz = 120; limb([tx, 0, tz], [tx - 22, 90, tz], [tx - 4, 178, tz], 17, 11); [[-120, 330, 40], [-52, 410, -20], [46, 430, 30], [128, 350, -10], [96, 262, 60], [-92, 246, 70]].forEach(function (b) { limb([tx - 5, 160, tz], [tx + b[0] * .28, 160 + (b[1] - 160) * .62, tz + b[2] * .4], [tx + b[0], b[1], tz + b[2]], 8, 2.4); });
    for (i = 0; i < 150; i++) {
      var b0 = tips[8 + (qb() * (tips.length - 8) | 0)], c1 = [b0[0] + (qb() - .5) * 74, b0[1] + (qb() - .5) * 66, b0[2] + (qb() - .3) * 74], fn = nrm([(qb() - .5) * 1.1, (qb() - .4) * .9, 1]), ux = nrm(crs([0, 1, 0], fn)), uy = crs(fn, ux), sz = 11 + qb() * 9, open = qb() < bloom, sd = qb();
      if (i % 3 === 0) { var la = qb() * 6.28, lv = function (a, l) { return add(add(add(c1, fn, -6), ux, Math.cos(a) * l), uy, Math.sin(a) * l); }; stone([lv(la, 4), lv(la - .35, 20), lv(la, 34), lv(la + .35, 20)], fn, 2, K.leaf, 0, { open: 1, seed: sd }); }
      if (!open) { sz = 5; }
      for (var m = 0; m < 5; m++) { var pa = m / 5 * 2 * PI + sd * 6, pp = function (a, l, h) { return add(add(add(c1, ux, Math.cos(a) * l), uy, Math.sin(a) * l), fn, h); }; stone([pp(pa, sz * .14, 0), pp(pa - .52, sz * .8, 3), pp(pa - .2, sz * 1.15, 5), pp(pa + .2, sz * 1.15, 5), pp(pa + .52, sz * .8, 3)], nrm(add(fn, add([ux[0] * Math.cos(pa), ux[1] * Math.cos(pa), ux[2] * Math.cos(pa)], uy, Math.sin(pa)), -.35)), 2, [K.petal, K.petal2, K.petal3][(m + i) % 3], 0, { open: 1, gap: .4, bev: 1.2, seed: sd, vary: .1 }); }
      if (open) { var hc = []; for (m = 0; m < 6; m++) hc.push(add(add(add(c1, ux, Math.cos(m / 6 * 6.283) * sz * .24), uy, Math.sin(m / 6 * 6.283) * sz * .24), fn, 4)); stone(hc, fn, 2.5, K.gold, 1, { open: 1, gap: 0, bev: 1, seed: sd }); }
    }
    /* Свеча и красное яйцо */
    lathe(FLAME[0], FLAME[2], function (v) { return [21, 196 * v]; }, 13, 10, 3, function (u, v, i, j) { return (i * 2 + j) % 5 ? K.wax : K.wax2; }, 3, { vary: .06, gap: .5, bev: 1.6 }); lathe(FLAME[0], FLAME[2], function (v) { return [21 * (1 - v) + .5, 196 + 5 * v]; }, 15, 2, 1.5, function () { return K.wax; }, 0, { vary: .06 });
    lathe(212, 318, function (v) { var a = v * PI; return [Math.sin(a) * 50 * (1 - .1 * Math.cos(a + PI)) + .4, 66 - Math.cos(a) * 66]; }, 24, 15, 2.6, function (u, v, i, j) { return j === 6 || j === 9 ? K.gold : j > 6 && j < 9 ? ((i + j) % 4 ? K.egg2 : K.gold) : j === 3 || j === 12 ? K.egg2 : K.egg; }, 3, { vary: .12, jit: .05, gap: 1 });
    return buf.slice(0, N * 36);
  }
  /** Триангуляция простого многоугольника (для Креста). */
  function ears(p) {
    var idx = p.map(function (_, i) { return i; }), out = [], guard = 0;
    function o(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
    while (idx.length > 3 && guard++ < 9000) {
      for (var i = 0, cut = false; i < idx.length; i++) {
        var a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length]; if (o(p[a], p[b], p[c]) <= 1e-6) continue;
        if (idx.some(function (k) { return k !== a && k !== b && k !== c && o(p[a], p[b], p[k]) >= 0 && o(p[b], p[c], p[k]) >= 0 && o(p[c], p[a], p[k]) >= 0; })) continue;
        out.push([a, b, c]); idx.splice(i, 1); cut = true; break;
      }
      if (!cut) idx.splice(0, 1);
    }
    out.push(idx); return out;
  }

  return build;
  }

  /* ── Шейдеры ── */
  var MOVE = 'layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;layout(location=3) in vec4 aK;layout(location=4) in float aS;' +
    'uniform mat4 uVP;uniform float uT,uOut,uDay;uniform vec4 uPt;uniform vec2 uShift;const vec3 HEART=vec3(0.,520.,0.);' +
    'mat3 rot(vec3 a,float t){float c=cos(t),s=sin(t),k=1.-c;return mat3(c+a.x*a.x*k,a.x*a.y*k+a.z*s,a.x*a.z*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.y*a.z*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);}' +
    'vec4 clipOf(vec3 p){vec4 c=uVP*vec4(p,1.);c.xy+=uShift*c.w;return c;}' +
    'vec3 move(out vec3 n,out float dawn){float d=distance(aC,HEART);n=aN;dawn=uDay<0.?smoothstep(0.,1.,(uT-2.3-d/360.)/1.3):smoothstep(0.,1.,(uDay*4.4-d/360.)/1.3);' +
    'if(aS<-1.5){float g=smoothstep(0.,1.,(uT-1.)/1.);return aC+(aP-aC)*max(.001,g*(1.-uOut));}if(aS<0.)return aP;' +
    'vec3 q=fract(vec3(aS*127.1,aS*311.7,aS*74.7))*2.-1.;float s=fract(aS*53.3);float k=1.-smoothstep(0.,1.,(uT-.15-d/760.-s*.35)/1.5);k=max(k,smoothstep(0.,1.,uOut*1.7-s*.5-.05));' +
    'vec4 c=clipOf(aC);vec2 h=(c.xy/c.w-uPt.xy)*vec2(uPt.z,1.);float l=exp(-dot(h,h)*26.)*uPt.w;' +
    'mat3 m=rot(normalize(q+.01),k*4.6+l*.13*(s-.5));n=m*aN;vec3 away=normalize(aC-vec3(0.,300.,-200.));return aC+m*(aP-aC)*(1.-k*.55)+(away*340.+q*170.+vec3(0.,60.,260.))*k+(aN*.5+vec3(0.,.1,.8))*l*(5.+s*8.);}';
  var VS = '#version 300 es\nprecision highp float;' + MOVE + 'uniform mat4 uL;out vec3 vN,vW,vS;out vec4 vK;out float vD,vR;void main(){vec3 n;float d;vec3 p=move(n,d);vW=p;vN=n;vK=vec4(aK.rgb/255.,aK.a);vD=d;vR=fract(aS*17.3);vec4 s=uL*vec4(p+n*3.,1.);vS=s.xyz*.5+.5;gl_Position=clipOf(p);}';
  var VZ = '#version 300 es\nprecision highp float;' + MOVE + 'uniform mat4 uL;void main(){vec3 n;float d;gl_Position=uL*vec4(move(n,d),1.);}';
  var FZ = '#version 300 es\nprecision mediump float;void main(){}';
  var FS = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;in vec3 vN,vW,vS;in vec4 vK;in float vD,vR;uniform vec3 uEye,uSun,uLamp,uFl;uniform float uFlick,uNear,uWin;uniform vec2 uRing;uniform sampler2DShadow uZ;out vec4 o;' +
    'float h3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}' +
    'float shade(){if(vS.z>1.||vS.x<0.||vS.x>1.||vS.y<0.||vS.y>1.)return 1.;float s=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=texture(uZ,vec3(vS.xy+vec2(x,y)*.00085,vS.z-.0016));return s/9.;}' +
    'vec3 env(vec3 r,float day){float h=r.y*.5+.5;vec3 d=mix(vec3(.34,.13,.07),vec3(1.15,.86,.50),smoothstep(.25,.8,h))+vec3(1.5,1.1,.6)*pow(max(dot(r,uSun),0.),14.);vec3 n=mix(vec3(.10,.03,.04),vec3(.34,.12,.12),h);return mix(n,d,day)*(.72+.5*smoothstep(-.2,.3,sin(r.x*7.+r.y*5.)));}' +
    'void main(){vec3 N=normalize(vN),V=normalize(uEye-vW);if(dot(N,V)<0.)N=-N;float m=vK.a;vec3 b=pow(vK.rgb,vec3(2.2));float day=vD;' +
    'float g=ns(vW*.16+vR*40.)*.6+ns(vW*.55+vR*9.)*.4;b*=.80+.42*g;' +
    'float gloss=m>2.5&&m<3.5?110.:m>.5&&m<1.5?70.:46.,ks=m>3.5?0.:m>2.5?1.1:m>.5&&m<1.5?1.5:.62;float sh=shade();' +
    'float nl=max(dot(N,uSun),0.);vec3 H=normalize(uSun+V);vec3 sun=vec3(1.30,1.04,.74);vec3 amb=mix(vec3(.20,.13,.14),vec3(.34,.33,.37),N.y*.5+.5);float pl0=sign(dot(vW.xy,vec2(.83,.55))-150.)*sign(dot(vW.xy,vec2(-.42,.91))-330.)*sign(dot(vW.xy,vec2(.97,-.26))+190.)*sign(dot(vW.xy,vec2(.35,.94))-520.);sun*=1.+pl0*.17;amb*=1.+pl0*.14;' +
    'vec3 lit=b*(amb+sun*nl*sh)+sun*ks*pow(max(dot(N,H),0.),gloss)*sh;' +
    'float lum=dot(b,vec3(.3,.5,.2));vec3 nb=mix(vec3(lum),b,.55)*vec3(1.,.52,.60);vec3 dark=nb*mix(vec3(.10,.05,.065),vec3(.17,.075,.10),N.y*.5+.5);' +
    'vec3 F=uFl-vW;float fd=length(F);F/=fd;float fa=uFlick/(1.+fd*fd*.000028);vec3 fc=vec3(1.9,.92,.34);vec3 fl=(b*max(dot(N,F),0.)+ks*.6*pow(max(dot(N,normalize(F+V)),0.),gloss))*fc*fa;float wx=(1.-smoothstep(20.,27.,length(vW.xz-uFl.xz)))*step(vW.y,204.);dark+=pow(vK.rgb,vec3(2.2))*vec3(1.25,.62,.24)*wx*(.10+exp((vW.y-204.)/62.))*uFlick;dark+=fl*1.25;lit+=fl*.22;' +
    'vec2 rg=vW.xz-vec2(-46.,65.);float rr=length(rg);vec3 od=normalize(vec3(rg.x,-40.,rg.y));float side=rr<262.?1.:-1.;float ra=uRing.x*exp(-max(vW.y-20.,0.)/130.)*(.74+.26*sin(atan(rg.y,rg.x)*11.+uRing.y*1.6))/(1.+(rr-262.)*(rr-262.)/14000.);vec3 rl=b*vec3(1.9,.86,.30)*ra*(max(dot(N,vec3(od.x*side,-.1,od.z*side)),0.)*1.15+.34*max(N.y,0.));dark+=rl;' +
    'vec3 P=uLamp-vW;float pd=length(P);P/=pd;float pa=uNear*1.5/(1.+pd*pd*.00005);vec3 pl=(b*max(dot(N,P),0.)*1.1+ks*2.2*pow(max(dot(N,normalize(P+V)),0.),gloss))*vec3(1.5,1.15,.72)*pa;dark+=pl;lit+=pl*.75;' +
    'if(m>.5&&m<1.5){vec3 R=reflect(-V,N);lit=b*(env(R,1.)*1.15+.25*nl*sh)+lit*.35;dark=b*env(R,0.)*2.2+dark*.7;}' +
    'if(m>2.5&&m<3.5){vec3 R=reflect(-V,N);float f=.05+.5*pow(1.-max(dot(N,V),0.),4.);lit+=env(R,1.)*f;dark+=env(R,0.)*f;}' +
    'if(m>1.5&&m<2.5){vec3 w=vec3(1.7,.92,.30)*(.72+.5*g);dark=w*(.9+.1*uFlick)*uWin;lit=mix(vec3(.012,.022,.060)+env(reflect(-V,N),1.)*.13,w*.34,.22+.45*g);}' +
    'if(m>3.5){lit=vec3(.030,.011,.016);dark=vec3(.007,.003,.004);}' +
    'vec3 c=mix(dark,lit,day);float seam=day*(1.-day)*4.;c+=vec3(1.5,.80,.28)*seam*(m>3.5?vec3(0.):.035+b*.55);' +
    'c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}';
  var VG = '#version 300 es\nprecision highp float;layout(location=0) in vec2 aQ;uniform mat4 uVP;uniform vec2 uShift;uniform vec3 uO,uR,uU;out vec2 q;void main(){q=aQ;vec4 c=uVP*vec4(uO+uR*aQ.x+uU*aQ.y,1.);c.xy+=uShift*c.w;gl_Position=c;}';
  var FG = '#version 300 es\nprecision highp float;in vec2 q;uniform float uT,uM,uA;out vec4 o;void main(){vec3 c;if(uM<.5){float g=exp(-dot(q,q)*5.);float y=(q.y+.34)*3.1;float w=.125*sqrt(clamp(y,0.,1.4))*(1.-smoothstep(.1,1.35,y))+.0005;float x=q.x+sin(uT*3.+y*2.6)*.018*y;float f=(1.-smoothstep(w*.35,w,abs(x)))*step(0.,y)*step(y,1.35);float i=(1.-smoothstep(0.,w*.62,abs(x)))*(1.-smoothstep(.05,1.,y))*step(0.,y);c=vec3(1.,.5,.14)*g*.55+f*vec3(1.4,.62,.16)+i*vec3(1.,.95,.6);}' +
    'else{float r=length(q),a=atan(q.y,q.x);float ray=.55+.45*sin(a*13.+uT*.10)*sin(a*7.-uT*.07);c=vec3(1.,.78,.42)*(exp(-r*4.2)*.75+ray*exp(-r*2.6)*.36)*(1.-smoothstep(.55,1.,r));}o=vec4(c*uA,(uM<.5?clamp(max(c.r*.75-.12,0.),0.,1.):0.)*uA);}';

  function persp(f, a, n, z) { var t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]; }
  function look(e, c) { var z = nrm(sub(e, c)), x = nrm(crs([0, 1, 0], z)), y = crs(z, x), d = function (a) { return -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]); }; return { m: [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1], x: x, y: y, z: z }; }
  function mul(a, b) { var o = []; for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o.push(a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]); return o; }

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function crs(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function nrm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  function Art(stage, buf) {
    var cv = stage.querySelector('canvas'), mode = 'hero', gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    function prog(v, f) { var p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) { var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p: p, u: u }; }
    var main = prog(VS, FS), zed = prog(VZ, FZ), spr = prog(VG, FG), count = buf.byteLength / 36;
    stage.setAttribute('data-stones', count);
    var vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 24], [2, 3, gl.FLOAT, false, 12], [3, 4, gl.UNSIGNED_BYTE, false, 28], [4, 1, gl.FLOAT, false, 32]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], a[2], a[3], 36, a[4]); });
    var qv = gl.createVertexArray(); gl.bindVertexArray(qv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var SZ = innerWidth > 900 ? 2048 : 1024, zt = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, zt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, zt, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    var sun = nrm([-.62, .74, .72]), sv = look([sun[0] * 1500, 250 + sun[1] * 1500, sun[2] * 1500], [0, 250, 0]), e = 760, SL = mul([1 / e, 0, 0, 0, 0, 1 / e, 0, 0, 0, 0, -1 / 1500, 0, 0, 0, -1, 1], sv.m);
    var W = 0, H = 0, FOV = .5, k = 1, dist = 1, sx = 0, wide = true, ptr = [0, 0], cam = [0, 0], near = 0, want = 0, aim = [0, 0], zAt = -1;
    var q = 1; this.lower = function () { if (q < .6) return false; q *= .7; this.size(); return true; };
    /** Один холст на обе сцены: он переезжает туда, где зритель. */
    this.attach = function (el, m) { if (mode === m) return; mode = m; stage = el; el.appendChild(cv); zAt = -1; near = want = 0; cam = [0, 0]; this.size(); };
    this.size = function () { W = stage.clientWidth; H = stage.clientHeight; if (!W) return; wide = W > 900; var D = Math.min(window.devicePixelRatio || 1, wide ? 1.5 : 2); D *= q; cv.width = Math.round(W * D); cv.height = Math.round(H * D); k = wide ? Math.max(H / 950, W / 1800) : Math.max(H / 830, W / 660); dist = H / k / 2 / Math.tan(FOV / 2); sx = wide ? .44 : .06; if (mode === 'night') { k = wide ? Math.max(H / 830, W / 1900) : W / 610; sx = wide ? .36 : .04; } dist = H / k / 2 / Math.tan(FOV / 2); };
    this.point = function (x, y) { aim = [x / W * 2 - 1, 1 - y / H * 2]; want = 1; }; this.leave = function () { want = 0; };
    /** t — секунды от начала, out — доля прокрутки первого экрана. */
    this.draw = function (t, out, n) {
      if (!W) return; var soft = reduce ? 1 : .07; near += (want - near) * soft; ptr[0] += (aim[0] - ptr[0]) * (reduce ? 1 : .14); ptr[1] += (aim[1] - ptr[1]) * (reduce ? 1 : .14); cam[0] += ((want ? aim[0] - sx : 0) - cam[0]) * soft * .7; cam[1] += ((want ? aim[1] : 0) - cam[1]) * soft * .7;
      var intro = reduce || n ? 0 : 1 - ease(t / 5), sway = reduce ? 0 : Math.sin(t * .27) * .055, yaw = cam[0] * .21 + sway + intro * -.42, pit = .135 - cam[1] * .055 + intro * .10, r = dist * (1 - intro * .16 - out * .22), cy = wide ? 262 : 268;
      if (n) { yaw = cam[0] * .16 + sway - .34 + n.p * .15; pit = .16 - cam[1] * .04; r = dist * (1.04 - n.feast * .12 + n.dawn * .10); }
     
      var c = [0, cy, 0], eye = [Math.sin(yaw) * Math.cos(pit) * r, cy + Math.sin(pit) * r, Math.cos(yaw) * Math.cos(pit) * r], V = look(eye, c), VP = mul(persp(FOV, W / H, 60, 6000), V.m), shift = [sx, n ? (wide ? -.02 : .27) : wide ? .15 : .06];
      // Луч курсора: свет висит перед мозаикой
      var th = Math.tan(FOV / 2), rx = (ptr[0] - shift[0]) * th * W / H, ry = (ptr[1] - shift[1]) * th, dir = nrm(add(add([-V.z[0], -V.z[1], -V.z[2]], V.x, rx), V.y, ry)), lamp = add(eye, dir, r * .74), flick = reduce ? 1 : 1 + Math.sin(t * 9) * .06 + Math.sin(t * 23) * .04, T = reduce || n ? 99 : t, pt = [ptr[0], ptr[1], W / H, near];
      function common(P) { gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, VP); gl.uniform1f(P.u.uT, T); gl.uniform1f(P.u.uOut, out); gl.uniform1f(P.u.uDay, n ? n.dawn : -1); gl.uniform4fv(P.u.uPt, pt); gl.uniform2fv(P.u.uShift, shift); gl.uniformMatrix4fv(P.u.uL, false, SL); }
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(vao);
      // Тени пересчитываются, только пока камни движутся
      if (T < 7.5 || near > .01 || out > 0 || zAt < 0) { common(zed); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); gl.drawArrays(gl.TRIANGLES, 0, count); gl.disable(gl.POLYGON_OFFSET_FILL); zAt = T >= 7.5 && near <= .01 && !out ? 1 : -1; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      common(main); gl.bindTexture(gl.TEXTURE_2D, zt); gl.uniform1i(main.u.uZ, 0); gl.uniform3fv(main.u.uEye, eye); gl.uniform3fv(main.u.uSun, sun); gl.uniform3fv(main.u.uLamp, lamp); gl.uniform3fv(main.u.uFl, FLAME); gl.uniform1f(main.u.uFlick, flick * (1 - out)); gl.uniform1f(main.u.uNear, near); gl.uniform1f(main.u.uWin, n ? .30 + n.walk * .25 + n.feast * 1.15 : 1); gl.uniform2f(main.u.uRing, n ? n.walk * 1.15 : 0, reduce ? 0 : t); gl.drawArrays(gl.TRIANGLES, 0, count);
      // Сияние за куполом и пламя свечи
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.useProgram(spr.p); gl.bindVertexArray(qv); gl.uniformMatrix4fv(spr.u.uVP, false, VP); gl.uniform2fv(spr.u.uShift, shift); gl.uniform1f(spr.u.uT, reduce ? 0 : t);
      var lights = [[1, [0, 520, -200], 640, n ? n.feast * .10 + n.dawn * .26 : ease((T - 2.4) / 2.4) * .30 + .06], [0, [FLAME[0], FLAME[1] + 14, FLAME[2]], 92, flick * ease(T / 1.2)]];
      // Крестный ход: огни обходят храм против солнца и скрываются за ним
      if (n && n.walk > .01) for (var i = 0; i < 54; i++) { var an = i / 54 * 6.2832 + (reduce ? 0 : t * .055) + Math.sin(i * 7.3) * .03, rad = 262 + Math.sin(i * 12.9) * 20, on = ease(n.walk * 1.25 * 54 / 8 - i / 8) * (1 - n.dawn); if (on > .01) lights.push([0, [-46 + Math.sin(an) * rad, 64 + Math.sin(i * 5.1) * 6 + (reduce ? 0 : Math.sin(t * 3 + i) * 1.5), 65 + Math.cos(an) * rad], 62, on * 1.15 * (reduce ? 1 : .88 + .12 * Math.sin(t * 8 + i * 2))]); }
      lights.forEach(function (g) { gl.uniform1f(spr.u.uM, g[0]); gl.uniform3fv(spr.u.uO, g[1]); gl.uniform3fv(spr.u.uR, [V.x[0] * g[2], V.x[1] * g[2], V.x[2] * g[2]]); gl.uniform3fv(spr.u.uU, [V.y[0] * g[2], V.y[1] * g[2], V.y[2] * g[2]]); gl.uniform1f(spr.u.uA, g[3] * (1 - out)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
      gl.depthMask(true);
    };
    this.busy = function (t) { return t < 8 || near > .01 || want; };
  }

  function init() {
    var stage = document.querySelector('[data-art]'); if (!stage) return;
    var bloom = .5, C = window.PashaCore, Q = window.PASHA_DATA, art = null;
    if (C && Q) { var p = C.getPath(Q.site, window.PASHA_NOW ? window.PASHA_NOW() : Date.now()); if (p) bloom = p.now >= 0 ? 1 : p.now < p.first ? .5 : .5 + .5 * (1 - p.now / p.first); }
    function still(e) { stage.classList.add('is-still'); if (e && window.console) console.warn('art.js:', e.message || e); }
    if (!window.WebGL2RenderingContext) { still(); return; }
    // Контур Креста снимается с утверждённого SVG-пути; дальше модель строит фоновый поток
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path'), cp = []; path.setAttribute('d', CROSS);
    for (var i = 0, len = path.getTotalLength(); i < 168; i++) { var pt = path.getPointAtLength(i / 168 * len); cp.push([pt.x - 32, 95 - pt.y]); }
    function begin(buf) { try { art = new Art(stage, buf); if (!art.draw) throw new Error('WebGL2'); start(); } catch (e) { art = null; still(e); } }
    function here() { setTimeout(function () { begin(workshop()(bloom, cp, FLAME)); }, 60); }
    try {
      var url = URL.createObjectURL(new Blob(['onmessage=function(e){var b=(' + workshop + ')()(e.data[0],e.data[1],e.data[2]);postMessage(b,[b])}'], { type: 'text/javascript' })), job = new Worker(url);
      job.onmessage = function (e) { job.terminate(); URL.revokeObjectURL(url); begin(e.data); }; job.onerror = function (e) { e.preventDefault(); job.terminate(); here(); }; job.postMessage([bloom, cp, FLAME]);
    } catch (e) { here(); }
    var host = stage.parentNode, clock = 0, prev = 0, raf = 0, on = false, last = 0, slow = 0, rest = false;
    var nightSec = document.querySelector('.night'), nightEl = nightSec && nightSec.querySelector('[data-stage]'), steps = nightSec ? nightSec.querySelectorAll('.night__step') : [], np = null, place = 'hero', shown = { hero: false, night: false };
    /** Пройденные шаги ночи: 0 — заголовок, 1 — полунощница, 2 — ход, 3 — утреня, 4 — литургия. */
    function night() {
      var mid = innerHeight * .62, v = 0; for (var i = 0; i < steps.length; i++) { var r = steps[i].getBoundingClientRect(); v += clamp((mid - r.top) / r.height, 0, 1); }
      np = np === null || reduce ? v : np + (v - np) * .10; return { p: np, walk: ease((np - .95) / .75), feast: ease((np - 2) / .6), dawn: ease((np - 2.95) / .85) };
    }
    function out() { return reduce || place === 'night' ? 0 : clamp(-host.getBoundingClientRect().top / host.offsetHeight * 1.25 - .15, 0, 1); }
    function tick(ms) {
      // Время идёт только на экране; пока картина спокойна, хватает 30 кадров в секунду
      var o = out(); if (prev) { var dt = ms - prev; clock += Math.min(.1, dt / 1000); if (dt < 400) slow += (dt - slow) * .06; if (slow > 42 && clock > 1) { slow = 0; if (!art.lower()) rest = true; } } prev = ms;
      // На слабом устройстве спокойная картина замирает совсем
      if (reduce || art.busy(clock) || o > 0 || (!rest && ms - last > 30)) { last = ms; art.draw(clock, o, place === 'night' ? night() : null); }
      if (on && !reduce) raf = requestAnimationFrame(tick);
    }
    function wake() { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
    function move(e) { if (!art) return; var r = stage.getBoundingClientRect(); art.point(e.clientX - r.left, e.clientY - r.top); if (reduce) wake(); }
    host.addEventListener('pointermove', move, { passive: true }); host.addEventListener('pointerdown', move, { passive: true });
    ['pointerleave', 'pointercancel'].forEach(function (n) { host.addEventListener(n, function () { if (!art) return; art.leave(); if (reduce) wake(); }); });
    stage.querySelector('canvas').addEventListener('webglcontextlost', function (e) { e.preventDefault(); on = false; cancelAnimationFrame(raf); stage.classList.add('is-still'); });
    function start() {
      art.size();
      if (nightEl) { nightEl.classList.add('has-art'); nightSec.addEventListener('pointermove', function (e) { if (place !== 'night') return; var r = nightEl.getBoundingClientRect(); art.point(e.clientX - r.left, e.clientY - r.top); if (reduce) wake(); }, { passive: true }); nightSec.addEventListener('pointerleave', function () { art.leave(); }); }
      function choose() {
        var next = shown.night && (!shown.hero || nightEl.getBoundingClientRect().top < innerHeight * .5) ? 'night' : 'hero';
        if (next !== place && shown[next]) { place = next; np = null; art.attach(next === 'night' ? nightEl : stage, next); }
        on = shown.hero || shown.night; prev = 0; if (on) wake(); else cancelAnimationFrame(raf);
      }
      [stage, nightEl].forEach(function (el, i) { if (!el) return; new ResizeObserver(function () { art.size(); wake(); }).observe(el); new IntersectionObserver(function (e) { shown[i ? 'night' : 'hero'] = e[0].isIntersecting; choose(); }, { rootMargin: '30px' }).observe(el); });
      if (reduce) addEventListener('scroll', function () { if (place === 'night') wake(); }, { passive: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
