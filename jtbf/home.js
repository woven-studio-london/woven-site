/* JTBF landing page: the scroll stage. Runs only in motion mode (html.motion, set in the head unless the visitor
   asks for reduced motion); otherwise the stage stays as three plain bands and this file only wires the reveals off.
   One pinned screen, one scroll progress p from 0 to 1:
   0 to SPLIT   the orbit: logos fly past, the logo's red dot grows into the statement, then shrinks onto the tall bar
   SPLIT to 1   the climb: two bars become four steps and the dot hops from one to the next. */
(function () {
  var root = document.documentElement, stage = document.querySelector('.o-stage');
  // Every "Join the waitlist" link goes to the form at the top: once pinned, #email is not where the browser thinks.
  [].forEach.call(document.querySelectorAll('a[href="#email"]'), function (a) {
    a.addEventListener('click', function (e) {
      if (!root.classList.contains('motion')) return;
      e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' });
      var i = document.getElementById('email'); if (i) setTimeout(function () { i.focus({ preventScroll: true }); }, 700);
    });
  });
  if (!stage || !root.classList.contains('motion')) return;

  var $ = function (s) { return stage.querySelector(s); };
  var sticky = $('.o-sticky'), hero = $('.o-hero'), copy = $('.o-copy'), mk = $('.o-mk svg'), cue = $('.o-cue'), red = $('.o-red'),
    green = $('.o-green'), chart = $('.o-chart'), nav = $('.o-nav'), brand = $('.o-brand');
  var chips = [].slice.call(stage.querySelectorAll('.o-chip')), words = [].slice.call($('.o-say').children),
    panels = [].slice.call(stage.querySelectorAll('.o-panel'));
  var clamp = function (v) { return Math.min(1, Math.max(0, v)); }, lerp = function (a, b, t) { return a + (b - a) * t; },
    seg = function (p, a, b) { return clamp((p - a) / (b - a)); },
    ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    easeOut = function (t) { return 1 - Math.pow(1 - t, 3); }, easeIn = function (t) { return t * t * t; };

  var bars = (chart.getAttribute('data-labels') || '').split('|').map(function (label) {
    var b = document.createElement('div'), s = document.createElement('span'); b.className = 'o-bar'; s.textContent = label; b.appendChild(s); chart.appendChild(b); return b;
  });
  var dot = document.createElement('div'); dot.className = 'o-dot'; chart.appendChild(dot);

  var GA = 2.39996323, SPLIT = 0.42, CUTS = [0.13, 0.34, 0.52, 0.7, 0.88],
    HOPS = [[0.08, 0.2, 1, 0], [0.31, 0.39, 0, 1], [0.49, 0.57, 1, 2], [0.67, 0.75, 2, 3]];
  var W, H, dot1, logo, copyW = 0, copyH = 0, mx = 0, my = 0, tx = 0, ty = 0, t0 = performance.now(), running = false;

  function measure() {
    W = sticky.clientWidth; H = sticky.clientHeight;
    var t = copy.style.transform; copy.style.transform = '';
    copyW = copy.offsetWidth; copyH = copy.offsetHeight;
    var r = mk.getBoundingClientRect(), s = r.width / 640, o = sticky.getBoundingClientRect();
    dot1 = { x: r.left - o.left + 490 * s, y: r.top - o.top + 150 * s, r: 150 * s }; copy.style.transform = t;
    var l = brand.firstElementChild.getBoundingClientRect(); logo = { x: l.left - o.left + l.width / 2, y: l.top - o.top + l.height / 2, w: l.width, h: l.height };
  }
  // The chart at climb progress u: where each bar stands, how wide the bars are, and where the dot rests above bar i.
  function chartGeo(u) {
    var mob = W <= 860, aL = mob ? 20 : Math.max(W * 0.47, 420), aR = W - (mob ? 20 : Math.max(40, W * 0.05)), aW = aR - aL, maxH = mob ? H * 0.42 : H * 0.8;
    var wH = Math.min(mob ? W * 0.3 : W * 0.19, 250, maxH / 2.8), gH = wH * 0.133, off = mob ? (aW - 2 * wH - gH) / 2 : 0;
    var gC = Math.min(aW * 0.04, 22), wC = Math.min((aW - 3 * gC) / 4, 190, mob ? 999 : (H - 84 - 0.66 * maxH / 0.8) / 1.2), x0 = aL + (aW - (4 * wC + 3 * gC)) / 2;
    var xH = [aR - 2 * wH - gH - off, aR - wH - off], hH = [wH * 0.56, wH * 1.64, 0, 0], k = maxH / 0.8 * (mob ? 0.95 : 1), hC = [0.24 * k, 0.38 * k, 0.52 * k, 0.66 * k];
    var m = ease(seg(u, 0.03, 0.2)), w = lerp(wH, wC, m), geo = [];
    for (var i = 0; i < 4; i++) {
      var xc = x0 + i * (wC + gC);
      geo.push({ x: lerp(i < 2 ? xH[i] : xc, xc, m), h: lerp(hH[i], hC[i], i < 2 ? m : ease(seg(u, 0.08 + (i - 2) * 0.04, 0.24 + (i - 2) * 0.04))) });
    }
    return { geo: geo, w: w, top: function (i) { return { x: geo[i].x + w / 2, y: H - geo[i].h - w * 0.133 - w / 2 }; } };
  }
  function frame(now) {
    if (!running) return;
    var rect = stage.getBoundingClientRect(), p = clamp(-rect.top / (rect.height - H)), t = (now - t0) / 1000, q = clamp(p / SPLIT) * 0.76, u = seg(p, SPLIT, 1);
    tx += (mx - tx) * 0.06; ty += (my - ty) * 0.06;
    // the spiral zooms past the camera
    var p1 = seg(q, 0, 0.24), z = 1 + 6 * easeIn(p1), rot = t * 0.03 + p1 * 1.3, N = chips.length, sx = Math.min(1.7, Math.max(0.62, W / H * 1.05)), R0 = H * 0.36, rmax = H * 0.62;
    if (q < 0.3) for (var i = 0; i < N; i++) {
      var k = easeOut(clamp((t * 1000 - i * 30) / 900)), base = R0 + (rmax - R0) * Math.pow(i / N, 0.7), rr = base * z * k, a = i * GA + rot, d = base / rmax;
      var x = Math.cos(a) * rr * sx - tx * d * 40, y = Math.sin(a) * rr - ty * d * 40;
      chips[i].style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + ((0.35 + 0.75 * d) * Math.pow(z, 0.7) * k).toFixed(3) + ')';
      // a chip that would sit on the copy (narrow screens) or the logo fades out until it has turned clear of it
      var onCopy = z < 1.3 && Math.abs(x) < copyW / 2 + 34 && Math.abs(y) < copyH / 2 + 34, onLogo = Math.abs(x + W / 2 - logo.x) < logo.w / 2 + 48 && Math.abs(y + H / 2 - logo.y) < logo.h / 2 + 48;
      chips[i].style.opacity = onCopy || onLogo ? 0 : 1;
    }
    var cf = seg(q, 0.02, 0.13), gone = cf > 0.5;
    copy.style.opacity = 1 - cf; copy.style.transform = 'translate(-50%,-50%) scale(' + (1 + cf * 0.25) + ')';
    copy.style.pointerEvents = gone ? 'none' : ''; if ('inert' in copy) copy.inert = gone;
    cue.style.opacity = p > 0.005 ? 0 : 1;
    // the red dot grows into the statement, then shrinks onto the tall bar
    var C = chartGeo(u), rest = chartGeo(0).top(1), w = C.w, Rmax = Math.hypot(W, H) * 1.05;
    var grow = easeIn(seg(q, 0.03, 0.24)), shrink = ease(seg(q, 0.6, 0.76)), landed = p >= SPLIT;
    var R = shrink > 0 ? lerp(Rmax, w / 2, shrink) : lerp(dot1.r, Rmax, grow), cx = lerp(dot1.x, rest.x, shrink), cy = lerp(dot1.y, rest.y, shrink);
    red.style.clipPath = 'circle(' + R.toFixed(1) + 'px at ' + cx.toFixed(1) + 'px ' + cy.toFixed(1) + 'px)';
    red.style.visibility = landed ? 'hidden' : 'visible'; dot.style.visibility = landed ? 'visible' : 'hidden';
    var covered = q > 0.235; green.style.visibility = covered ? 'visible' : 'hidden'; hero.style.visibility = covered ? 'hidden' : 'visible';
    nav.classList.toggle('is-light', q > 0.14);
    // the logo's colours change when the red circle reaches it, and again when the circle leaves it on green
    var onRed = !landed && Math.hypot(logo.x - cx, logo.y - cy) < R; brand.classList.toggle('on-red', onRed); brand.classList.toggle('on-green', covered && !onRed);
    var wp = seg(q, 0.25, 0.55) * (words.length + 1);
    words.forEach(function (n, i) { n.classList.toggle('on', i < wp); });
    red.firstElementChild.style.opacity = 1 - seg(q, 0.57, 0.63);
    // the climb
    var step = -1; CUTS.forEach(function (c, i) { if (u >= c) step = i; });
    var rise = [easeOut(seg(q, 0.66, 0.76)), easeOut(seg(q, 0.62, 0.76))];
    chart.classList.toggle('is-logo', step < 0);
    bars.forEach(function (n, i) {
      n.style.left = C.geo[i].x + 'px'; n.style.width = w + 'px'; n.style.height = C.geo[i].h * (i < 2 ? rise[i] : 1) + 'px';
      n.classList.toggle('is-active', step < 0 ? i < 2 : step === 4 || i === step); n.classList.toggle('is-done', step >= 0 && step < 4 && i < step);
    });
    var pos = C.top(1);
    HOPS.forEach(function (h) {
      if (u < h[0]) return; var k = ease(seg(u, h[0], h[1])), A = C.top(h[2]), B = C.top(h[3]);
      pos = { x: lerp(A.x, B.x, k), y: lerp(A.y, B.y, k) - Math.sin(Math.PI * k) * H * 0.12 };
    });
    dot.style.width = dot.style.height = w + 'px'; dot.style.transform = 'translate(' + (pos.x - w / 2) + 'px,' + (pos.y - w / 2) + 'px)';
    dot.classList.toggle('is-found', step === 4);
    var shown = q > 0.68 ? step + 1 : -1;
    panels.forEach(function (n, i) { n.classList.toggle('is-on', i === shown); n.classList.toggle('is-past', i < shown); });
    requestAnimationFrame(frame);
  }
  window.addEventListener('resize', measure);
  window.addEventListener('pointermove', function (e) { mx = e.clientX / W - 0.5; my = e.clientY / H - 0.5; });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  measure();
  // Only animate while the stage is on screen.
  new IntersectionObserver(function (en) { var on = en[0].isIntersecting; if (on && !running) { running = true; requestAnimationFrame(frame); } else if (!on) running = false; }).observe(stage);

  // Sections below the stage lift in as they arrive, and the footer's logo assembles.
  var io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('is-in'); io.unobserve(x.target); } }); }, { threshold: 0.15 });
  [].forEach.call(document.querySelectorAll('main .section-head, .facts .n-card, .firms, .n-price-card, .plans-foot, .n-faq details'), function (n) {
    var sib = [].indexOf.call(n.parentNode.children, n); n.style.setProperty('--i', Math.min(sib, 5)); n.classList.add('rv'); io.observe(n);
  });
  var foot = document.querySelector('.foot'); if (foot) io.observe(foot);
})();

// A link to #privacy opens that answer in Questions, where the waitlist's privacy notice lives.
(function () {
  function open() { var t = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (t && t.tagName === 'DETAILS') { t.open = true; t.classList.add('is-in'); } }
  window.addEventListener('hashchange', open);
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) setTimeout(open, 0); });
  open();
})();
