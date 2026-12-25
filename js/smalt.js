/**
 * smalt.js — мозаичный язык страницы: заголовки, крупные даты, кнопки и разделители из смальты.
 *
 * Текст остаётся настоящим: его читают поиск, переводчики и программы экранного доступа, его можно
 * выделить. Поверх кладётся изображение тех же слов, выложенное камешками и освещённое курсором.
 * Мелкий текст намеренно не трогаем: на 16–18 px камешки сделали бы его нечитаемым.
 * Без WebGL2, без JavaScript и в режиме высокой контрастности видны обычные буквы и кнопки.
 */
(function () {
  'use strict';
  var mm = function (q) { return window.matchMedia && matchMedia(q).matches; };
  if (!window.WebGL2RenderingContext || !window.IntersectionObserver || mm('(forced-colors: active)')) return;
  var reduce = mm('(prefers-reduced-motion: reduce)'), S = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  var TEXT = 'main h1, main h2, .panel__day, .panel__month, .panel__big, .way__day, .way__month, .chapter__title, .step__title, .greet.is-enhanced .greet__g, .way__name, .read__title, .day__title, .route-card__church, .timeline-title, .glass-card__title, .schedule-card__title, .notice__title, .footer-brand__name, .lang-card__label';
  var STONE = '.btn, .way__btn, .chip, .greet__toggle, .lang-menu summary, .hamburger, .scroll-top';
  var FRAME = '.lang-menu__list, .lang-card, .day, .route-card, .notice, .schedule-card, .glass-card, .page-photo'; // плиты в мозаичной раме
  var NOW = '.way__day, .way__month', REST = '.way__name'; // название дня — когда рука остановилась; // меняются под рукой: без сборки, сразу
  var PAL = {
    ivory: ['#FFF8E6', '#FFEBC0', '#F8CF7A', '#FFFFFF'], gold: ['#F7C860', '#E6A83E', '#FFE6AC', '#CF8B33'],
    rimGold: ['#FFE9B4', '#D79A3A', '#B3202E', '#F2C566'], rimDark: ['#F0BE5A', '#C98A33', '#8E1E2C', '#FFE2A2'],
    dim: ['#8A6433', '#5E2A2A', '#A67C42', '#6E1F2E'], wall: ['#1E1013', '#211216', '#231317', '#27151A']
  };
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); }

  var gc = document.createElement('canvas'), gl = gc.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return;
  var VS = '#version 300 es\nlayout(location=0) in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = '#version 300 es\nprecision highp float;uniform sampler2D uX;uniform vec2 uZ,uL;uniform float uC,uS,uT,uM,uR,uH,uD,uV;uniform vec3 uP[4],uB;out vec4 o;' +
    'vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5453);}' +
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}' +
    'vec2 wr(vec2 g){return uH<0.?mod(g,-uH):g;}vec2 pt(vec2 g){return vec2(.5+.5*mod(g.y,2.),.5)+(h2(wr(g))-.5)*.42;}' +
    // Камешек под точкой: номер и расстояние до края
    'vec3 cell(vec2 q){vec2 n=floor(q),f=q-n,mg,mr;float md=9.;for(int j=-1;j<2;j++)for(int i=-2;i<2;i++){vec2 g=vec2(i,j),r=g+pt(n+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}md=9.;for(int j=-2;j<3;j++)for(int i=-3;i<3;i++){vec2 g=mg+vec2(i,j),r=g+pt(n+g)-f;if(dot(mr-r,mr-r)>.0001)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return vec3(n+mg,md);}' +
    'vec4 tx(vec2 p){return texture(uX,p/uZ);}' +
    'float box(vec2 p){vec2 b=uZ*.5-uD-1.,q=abs(p-uZ*.5)-b+uR;return uR-length(max(q,0.))-min(max(q.x,q.y),0.);}' +
    'vec3 light(vec3 b,vec3 N,vec2 p,float metal){vec3 L=normalize(vec3(uL-p,150.*uS)),K=normalize(vec3(-.45,-.8,.75)),V=vec3(0,0,1);float d=max(dot(N,K),0.);float near=exp(-dot(uL-p,uL-p)/(uS*uS*30000.))*uV;' +
    'float s=pow(max(dot(N,normalize(K+V)),0.),38.)*.55+pow(max(dot(N,normalize(L+V)),0.),30.)*near*1.1;vec3 R=reflect(-V,N);float e=.62+.5*smoothstep(-.5,.7,-R.y+R.x*.35);return b*(.62+.62*d+near*.45)*mix(1.,e,metal)+vec3(1.,.9,.68)*s;}' +
    'void main(){vec2 p=vec2(gl_FragCoord.x,uZ.y-gl_FragCoord.y);vec3 c=cell(p/uC);c.xy=wr(c.xy);float ed=c.z*uC,hs=h1(c.xy+3.);vec3 b=hs<.44?uP[0]:hs<.76?uP[1]:hs<.93?uP[2]:uP[3];b=pow(b,vec3(2.2))*(.86+.3*h1(c.xy+9.));if(uH>=0.)b*=.88+.24*vn(p/uC*2.6);' +
    'vec2 tl=(h2(c.xy+5.)-.5)*.30;float a,di,H,g=smoothstep(.15*uS,.95*uS,ed);vec3 col;' +
    'if(uM<.5){vec4 t=tx(p);a=t.r;di=t.g*16.*uS;float sm=smoothstep(3.5,8.,uC/uS);H=min(mix(1.9,smoothstep(0.,1.9*uS,ed)*1.9,.45+.55*sm),smoothstep(0.,2.4*uS,di)*2.4)*uS;vec3 N=normalize(vec3(-dFdx(H)*1.15,dFdy(H)*1.15,1.)+vec3(tl,0.));col=light(b*mix(mix(.62,.26,smoothstep(4.,9.,uC/uS)),1.,g),N,p,.55);' +
    // Сборка: камешек вырастает из своей середины и вспыхивает
    'float q=clamp((uT-hs*.55-p.x/uZ.x*.75)/.42,0.,1.);float on=smoothstep(0.,uS,ed-(1.-q)*uC*.55+.35*uS)*step(.001,q);col+=vec3(1.,.72,.3)*(1.-q)*1.3*on;a*=on;' +
    // Толщина букв и тень
    'float sd=0.;for(int i=1;i<7;i++){float k=float(i)/6.*uD;sd=max(sd,tx(p-vec2(k*.35,k)).r);}float settle=smoothstep(.5,1.5,uT-p.x/uZ.x*.75);sd*=settle;float sh=exp(-tx(p-vec2(uD*.8,uD*2.)).b*24./4.5)*.62*settle;' +
    'vec3 side=pow(uP[3],vec3(2.2))*vec3(.26,.17,.14);vec3 pc=mix(side*sd,col,a);float pa=max(a,sd);pc=pow(max(pc,0.),vec3(1./2.2));o=vec4(pc*pa,pa+(1.-pa)*sh);if(a<1.&&sd>0.){vec3 sc=pow(side,vec3(1./2.2));o.rgb=mix(sc*sd,pow(max(col,0.),vec3(1./2.2)),a);}return;}' +
    'if(uM>2.5){H=smoothstep(0.,2.2*uS,ed)*2.2*uS;vec3 N=normalize(vec3(-dFdx(H),dFdy(H),1.)+vec3(tl*.5,0.));vec3 K=normalize(vec3(-.45,-.8,.9));o=vec4(pow(b*mix(.60,1.,g)*(.55+.62*max(dot(N,K),0.)),vec3(1./2.2)),1.);return;}' +
    'if(uM>1.5){H=smoothstep(0.,1.9*uS,min(ed,min(p.y,uZ.y-p.y)))*1.9*uS;vec3 N=normalize(vec3(-dFdx(H),dFdy(H),1.)+vec3(tl,0.));col=light(b*mix(.22,1.,g),N,vec2(-9999.),.7);o=vec4(pow(col,vec3(1./2.2)),1.);return;}' +
    // Кнопка: мозаичная кайма и гладкая полированная плита под надписью
    'float d=box(p),rw=uH*uS;a=clamp(d+.5,0.,1.);float rim=1.-smoothstep(rw-.6*uS,rw+.4*uS,d),pl=smoothstep(rw+.6*uS,rw+1.6*uS,d);float hr=min(smoothstep(0.,1.7*uS,ed)*1.7,min(smoothstep(0.,2.*uS,d)*2.,smoothstep(0.,1.5*uS,rw-d)*1.5))*uS;float hp=smoothstep(rw+.6*uS,rw+4.*uS,d)*2.6*uS;H=mix(hp,hr,step(d,rw));' +
    'vec3 N=normalize(vec3(-dFdx(H)*1.1,dFdy(H)*1.1,1.)+vec3(tl,0.)*rim);vec3 pb=pow(uB,vec3(2.2));float vein=vn(p/uS*.045+vn(p/uS*.02)*3.);pb*=.86+.26*vein;pb*=1.16-.36*p.y/uZ.y;col=light(mix(pb,b*mix(.28,1.,g),rim),N,p,rim*.8);if(uH>8.)col=mix(pb*1.25,col,max(rim,.22));col=mix(col*.18,col,max(rim,pl));o=vec4(pow(max(col,0.),vec3(1./2.2))*a,a);}';
  var prog = gl.createProgram();
  [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) { var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && window.console) console.warn('smalt.js:', gl.getShaderInfoLog(h)); gl.attachShader(prog, h); });
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog); var U = {}; ['uX', 'uZ', 'uL', 'uC', 'uS', 'uT', 'uM', 'uR', 'uH', 'uD', 'uV', 'uP', 'uB'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  var dead = false; gc.addEventListener('webglcontextlost', function () { dead = true; items.slice().forEach(drop); document.documentElement.classList.remove('smalt'); });

  /** Точное расстояние до края буквы (Felzenszwalb), отдельно внутрь и наружу. */
  function distance(on, w, h) {
    var INF = 1e9, g = new Float32Array(w * h), n = Math.max(w, h), f = new Float32Array(n), d = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1), i, x, y;
    for (i = 0; i < g.length; i++) g[i] = on(i) ? 0 : INF;
    function pass(len) { var k = 0, q, s; v[0] = 0; z[0] = -INF; z[1] = INF; for (q = 1; q < len; q++) { do { s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } for (q = 0, k = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; } }
    for (x = 0; x < w; x++) { for (y = 0; y < h; y++) f[y] = g[y * w + x]; pass(h); for (y = 0; y < h; y++) g[y * w + x] = d[y]; }
    for (y = 0; y < h; y++) { for (x = 0; x < w; x++) f[x] = g[y * w + x]; pass(w); for (x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]); }
    return g;
  }

  var items = [], pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function drop(it) { items.splice(items.indexOf(it), 1); if (it.tex) gl.deleteTexture(it.tex); it.cv.remove(); it.el.classList.remove('smalt-text', 'smalt-stone', 'smalt-frame'); see.unobserve(it.el); fit.unobserve(it.el); it.el._smalt = null; }

  /** Слова и их места берём у браузера: переносы строк, шрифт и язык совпадают точно. */
  function words(el) {
    var out = [], SHY = /\u00ad/g, tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), r = document.createRange(), node;
    while ((node = tw.nextNode())) {
      var st = getComputedStyle(node.parentNode), re = /\S+/g, m;
      while ((m = re.exec(node.nodeValue))) { r.setStart(node, m.index); r.setEnd(node, m.index + m[0].length); var q = r.getClientRects(); if (!q.length) continue;
        if (q.length === 1) { out.push({ t: m[0].replace(SHY, ''), r: q[0], st: st }); continue; }
        // Слово разорвано переносом: собираем его части по строкам
        var part = null, from = out.length;
        for (var i = 0; i < m[0].length; i++) { r.setStart(node, m.index + i); r.setEnd(node, m.index + i + 1); var b = Array.from(r.getClientRects()).filter(function (k) { return k.width; }).pop(); if (!b) continue; if (!part || Math.abs(b.top - part.r.top) > 4) { if (part) part.t += '-'; part = { t: '', st: st, r: { left: b.left, right: b.right, top: b.top, bottom: b.bottom, height: b.height } }; out.push(part); } part.t += m[0][i]; part.r.right = Math.max(part.r.right, b.right); part.r.left = Math.min(part.r.left, b.left); }
        for (; from < out.length; from++) out[from].t = out[from].t.replace(SHY, '').replace(/([-\u2010])-$/, '$1');
      }
    }
    return out;
  }
  function buildText(it) {
    var el = it.el, box = el.getBoundingClientRect(), list = words(el);
    if (!list || !list.length || !box.width) { it.ready = false; it.cv.style.display = 'none'; el.classList.remove('smalt-text'); return; }
    var fs = parseFloat(list[0].st.fontSize), pad = Math.ceil(fs * .16 + 8), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    list.forEach(function (w) { x0 = Math.min(x0, w.r.left); y0 = Math.min(y0, w.r.top); x1 = Math.max(x1, w.r.right); y1 = Math.max(y1, w.r.bottom); });
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    var w = Math.min(3600, Math.ceil((x1 - x0) * S)), h = Math.min(2400, Math.ceil((y1 - y0) * S)); pen.canvas.width = w; pen.canvas.height = h; pen.setTransform(S, 0, 0, S, 0, 0); pen.fillStyle = pen.strokeStyle = '#fff'; pen.lineJoin = 'round'; pen.textBaseline = 'alphabetic';
    list.forEach(function (o) {
      var s = o.st, z = parseFloat(s.fontSize); pen.font = s.fontStyle + ' ' + s.fontWeight + ' ' + z + 'px ' + s.fontFamily; if ('letterSpacing' in pen) pen.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing;
      pen.direction = s.direction; pen.textAlign = s.direction === 'rtl' ? 'right' : 'left'; var mt = pen.measureText(o.t), asc = mt.fontBoundingBoxAscent, des = mt.fontBoundingBoxDescent, x = (s.direction === 'rtl' ? o.r.right : o.r.left) - x0, y = o.r.top - y0 + (o.r.height - asc - des) / 2 + asc;
      // Тонким штрихам нужна ширина хотя бы в один камешек
      pen.lineWidth = Math.max(1.1, z * .036); pen.fillText(o.t, x, y); pen.strokeText(o.t, x, y);
    });
    var px = pen.getImageData(0, 0, w, h).data, inn = distance(function (i) { return px[i * 4 + 3] < 128; }, w, h), outd = distance(function (i) { return px[i * 4 + 3] >= 128; }, w, h), tx = new Uint8Array(w * h * 4);
    for (var i = 0; i < w * h; i++) { tx[i * 4] = px[i * 4 + 3]; tx[i * 4 + 1] = Math.min(255, inn[i] / (16 * S) * 255); tx[i * 4 + 2] = Math.min(255, outd[i] / (24 * S) * 255); }
    if (!it.tex) it.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, it.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, tx);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
    it.w = w; it.h = h; it.cell = Math.max(4.2, Math.min(15, fs * .088)) * S; it.depth = Math.max(1.5, Math.min(9, fs * .055)) * S; it.pal = el.matches('.hero__title, .section-title, .page-hero__title, .step__title, .chapter__title, .way__name, .read__title, .day__title, .timeline-title, .glass-card__title, .schedule-card__title, .footer-brand__name, main h2') && !el.matches('.hero__title--greeting') ? 'ivory' : 'gold';
    place(it, x0 - box.left, y0 - box.top); it.ready = true; it.cv.style.display = ''; el.classList.add('smalt-text');
  }
  function buildStone(it) {
    var el = it.el, w = el.offsetWidth, h = el.offsetHeight; if (!w || !h) { it.ready = false; return; }
    var m = 3, fr = el.matches(FRAME); it.w = Math.round((w + m * 2) * S); it.h = Math.round((h + m * 2) * S); it.depth = m * S; it.rad = Math.min(h / 2, w / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) * S;
    var lit = el.matches('.btn--gold, .chip[aria-pressed="true"]'); it.pal = lit ? 'rimGold' : 'rimDark'; it.plate = rgb(lit ? '#E9B550' : '#431722'); it.rim = el.matches('.chip, .greet__toggle, .lang-menu summary, .hamburger, .mobile-lang a') ? 4.6 : fr ? 9 : 7.2; it.cell = (it.rim + .8) * S; if (fr) it.plate = rgb('#2C0F19');
    place(it, -m - el.clientLeft, -m - el.clientTop); it.ready = true; el.classList.add(fr ? 'smalt-frame' : 'smalt-stone');
  }
  function place(it, x, y) { var c = it.cv; if (c.width !== it.w || c.height !== it.h) { c.width = it.w; c.height = it.h; } c.style.width = it.w / S + 'px'; c.style.height = it.h / S + 'px'; c.style.left = x + 'px'; c.style.top = y + 'px'; if (it.kind === 'text' && getComputedStyle(it.el).position === 'static') it.el.style.position = 'relative'; }

  function paint(it, time, lx, ly, near) {
    if (!it.ready || dead) return;
    if (gc.width < it.w || gc.height < it.h) { gc.width = Math.max(gc.width, it.w); gc.height = Math.max(gc.height, it.h); }
    gl.viewport(0, 0, it.w, it.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (it.tex) gl.bindTexture(gl.TEXTURE_2D, it.tex);
    var pal = []; PAL[it.pal].forEach(function (h) { pal = pal.concat(rgb(h)); }); gl.uniform3fv(U.uP, pal); gl.uniform3fv(U.uB, it.plate || [0, 0, 0]);
    gl.uniform2f(U.uZ, it.w, it.h); gl.uniform2f(U.uL, lx, ly); gl.uniform1f(U.uV, near); gl.uniform1f(U.uC, it.cell); gl.uniform1f(U.uS, S); gl.uniform1f(U.uT, time); gl.uniform1f(U.uM, it.kind === 'text' ? 0 : it.kind === 'strip' ? 2 : it.kind === 'wall' ? 3 : 1); gl.uniform1f(U.uR, it.rad || 0); gl.uniform1f(U.uH, it.rim || 0); gl.uniform1f(U.uD, it.depth || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    var c = it.cv.getContext('2d'); c.clearRect(0, 0, it.w, it.h); c.drawImage(gc, 0, gc.height - it.h, it.w, it.h, 0, 0, it.w, it.h);
  }

  /* Свет идёт за курсором; рисуем только то, что собирается или освещено */
  var ptr = null, raf = 0, power = 0, seen = 0, DONE = 9;
  function tick(ms) {
    raf = 0; var more = false; power += ((ptr && ms - seen < 2600 ? 1 : 0) - power) * .12; if (power < .01) power = 0;
    items.forEach(function (it) {
      if (!it.vis || !it.ready) return; var t = DONE;
      if (it.t0 !== null) { t = (ms - it.t0) / 1000; if (t > 2.2) { it.t0 = null; it.dirty = true; t = DONE; } else more = true; }
      var lx = -9999, ly = -9999, near = 0;
      if (ptr && power) { var r = it.cv.getBoundingClientRect(), dx = Math.max(r.left - ptr[0], 0, ptr[0] - r.right), dy = Math.max(r.top - ptr[1], 0, ptr[1] - r.bottom); if (dx * dx + dy * dy < 90000) { lx = (ptr[0] - r.left) * S; ly = (ptr[1] - r.top) * S; near = power; } }
      if (t !== DONE || near || it.lit || it.dirty) { paint(it, t, lx, ly, near); it.lit = near > 0; it.dirty = false; }
      if (it.lit) more = true;
    });
    if (more || power) wake();
  }
  function wake() { if (!raf && !dead) raf = requestAnimationFrame(tick); }
  if (!reduce) addEventListener('pointermove', function (e) { ptr = [e.clientX, e.clientY]; seen = performance.now(); wake(); }, { passive: true });

  function make(it) { if (it.kind === 'text') buildText(it); else buildStone(it); it.dirty = true; }
  var see = new IntersectionObserver(function (es) { es.forEach(function (e) { var it = e.target._smalt; if (!it) return; it.vis = e.isIntersecting; if (it.vis) { if (!it.ready) make(it); if (it.first) { it.first = false; if (it.kind === 'text' && !reduce) it.t0 = performance.now() + (it.el.matches('.hero__title') ? 500 : 60); } it.dirty = true; wake(); } }); }, { rootMargin: '60px' });
  var fit = new ResizeObserver(function (es) { es.forEach(function (e) { var it = e.target._smalt; if (it && it.ready) { make(it); wake(); } }); });
  function scan() {
    items.slice().forEach(function (it) { if (!it.el.isConnected) drop(it); });
    document.querySelectorAll(TEXT + ',' + STONE + ',' + FRAME).forEach(function (el) {
      if (el._smalt || el.closest('.quickbar, noscript')) return;
      var it = { el: el, kind: el.matches(STONE + ',' + FRAME) ? 'stone' : 'text', cv: document.createElement('canvas'), t0: null, first: true, vis: false, ready: false, dirty: true };
      it.cv.width = it.cv.height = 0; it.cv.className = 'smalt-cv'; it.cv.setAttribute('aria-hidden', 'true'); el._smalt = it; el.appendChild(it.cv); items.push(it);
      if (el.matches(NOW)) { it.first = false; it.vis = true; make(it); paint(it, DONE, -9999, -9999, 0); }
      if (el.matches(REST)) { it.first = false; setTimeout(function () { if (el.isConnected) { see.observe(el); fit.observe(el); } }, 180); return; }
      see.observe(el); fit.observe(el);
    });
  }
  /** Полосы, тонкие ряды и стена смальты — один раз, как фоновые рисунки страницы. */
  function strip() {
    var root = document.documentElement;
    function put(name, cv) { cv.toBlob(function (b) { if (!b) return; root.style.setProperty(name, 'url("' + URL.createObjectURL(b) + '")'); if (name === '--smalt') root.classList.add('smalt'); }); }
    function row(kind, w, h, cell, pal, loop) { var it = { kind: kind, cv: document.createElement('canvas'), ready: true, w: Math.round(w * S), h: Math.round(h * S), cell: cell * S, pal: pal, rim: loop }; it.cv.width = it.w; it.cv.height = it.h; paint(it, DONE, 0, 0, 0); return it.cv; }
    function copy(w, h, f) { var c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return c; }
    var band = row('strip', 720, 9, 8.4, 'rimDark');
    put('--smalt', band); put('--smalt-row', row('strip', 720, 4, 4.6, 'dim'));
    put('--smalt-v', copy(band.height, band.width, function (g) { g.rotate(Math.PI / 2); g.drawImage(band, 0, -band.height); }));
    // Стена повторяется каждые 24 камня; номера камней замкнуты в кольцо, поэтому шва нет
    put('--wall', row('wall', 624, 624, 26, 'wall', -24));
  }
  function start() {
    strip(); scan();
    new MutationObserver(function (ms) {
      var hit = false; ms.forEach(function (m) {
        var host = (m.target.nodeType === 3 ? m.target.parentNode : m.target), own = host && host.closest && host.closest('.smalt-text, .smalt-stone');
        if (m.type === 'attributes') { if (m.target._smalt && m.target._smalt.ready) make(m.target._smalt); else if (m.attributeName === 'class') hit = true; }
        else if (own && own._smalt) { var ch = [].concat(Array.from(m.addedNodes), Array.from(m.removedNodes)); if (m.type === 'characterData' || ch.some(function (n) { return n !== own._smalt.cv; })) { if (!own.contains(own._smalt.cv)) own.appendChild(own._smalt.cv); make(own._smalt); } }
        else hit = hit || Array.from(m.addedNodes).some(function (n) { return n.nodeType === 1 && n.className !== 'smalt-cv'; }) || m.removedNodes.length > 0;
      });
      if (hit) scan(); wake();
    }).observe(document.querySelector('main') || document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-pressed'] });
    // Приветствие переключается атрибутом hidden: каждое новое собирается заново
    document.addEventListener('pasha:render', function () { scan(); wake(); });
  }
  function boot() { (document.fonts && document.fonts.ready ? Promise.all([document.fonts.load('300 40px Spectral'), document.fonts.load('400 40px Spectral'), document.fonts.load('italic 300 40px Spectral')]).catch(function () {}).then(function () { return document.fonts.ready; }) : Promise.resolve()).then(start); }
  if (document.readyState === 'complete') boot(); else addEventListener('load', boot);
})();
