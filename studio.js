/* Woven Studio page, shared by index.html (English) and zh-hant/index.html (Traditional Chinese).
   Words the script shows come from data- attributes in each page, so the script carries no copy. */

/* The thread: one brass line from the rule under the tagline to the closing sheet, drawn as far as you
   have scrolled. Without motion (html lacks .motion) it is simply drawn in full. Also sets the height of
   the title page's sunburst so its centre sits on the rule. */
(function () {
  var svg = document.querySelector('.thread'), origin = document.getElementById('origin'), end = document.getElementById('end');
  if (!svg || !origin || !end) return;
  var path = svg.querySelector('path'), sheet = document.querySelector('.cover .sheet'), rays = document.querySelector('.cover .rays');
  var motion = document.documentElement.classList.contains('motion');
  var y0 = 0, y1 = 0, cap = motion ? 0 : Infinity;
  function build() {
    var W = document.documentElement.clientWidth, H = document.body.scrollHeight;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.style.height = H + 'px';
    var o = origin.getBoundingClientRect(), e = end.getBoundingClientRect();
    if (rays && sheet) rays.style.height = Math.round(o.top + 2 - sheet.getBoundingClientRect().top - 7) + 'px';
    y0 = Math.round(o.bottom + window.scrollY); y1 = Math.round(e.top + window.scrollY + 4);
    path.setAttribute('d', 'M' + Math.round(o.left + o.width / 2) + ' ' + y0 + 'V' + y1);
    draw();
  }
  function draw() {
    var L = y1 - y0;
    if (motion) L = Math.min(L, cap, Math.max(0, window.scrollY + window.innerHeight * 0.82 - y0));
    path.style.strokeDasharray = L + ' ' + (y1 - y0 + 10);
  }
  var tick = false;
  window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(function () { tick = false; draw(); }); } }, { passive: true });
  window.addEventListener('resize', build);
  window.addEventListener('load', build);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  if ('ResizeObserver' in window) new ResizeObserver(build).observe(document.body);
  build();
  /* On arrival the thread waits for the sunburst, then drops out of the rule. */
  if (motion) {
    var t0 = null, delay = 1500, dur = 900;
    requestAnimationFrame(function step(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, Math.max(0, (t - t0 - delay) / dur));
      cap = p < 1 ? (1 - Math.pow(1 - p, 3)) * window.innerHeight * 0.3 : Infinity;
      draw();
      if (p < 1) requestAnimationFrame(step);
    });
  }
})();

/* How we work: the mark draws itself when it scrolls into view; hovering a principle or discipline lights its thread. */
(function () {
  var loom = document.querySelector('.loom'); if (!loom) return;
  var crown = loom.querySelector('.crown'), replay = document.getElementById('replay');
  function draw() {
    loom.classList.remove('is-drawing'); crown.classList.remove('is-drawing');
    void loom.getBoundingClientRect();
    loom.classList.add('is-drawing'); crown.classList.add('is-drawing');
  }
  if (replay) replay.addEventListener('click', draw);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { draw(); io.disconnect(); } });
    }, { threshold: 0.5 });
    io.observe(loom);
  }
  function hover(sel, attr, key) {
    [].forEach.call(document.querySelectorAll(sel), function (el) {
      el.addEventListener('mouseenter', function () { loom.setAttribute(attr, el.dataset[key]); });
      el.addEventListener('mouseleave', function () { loom.removeAttribute(attr); });
    });
  }
  hover('.disciplines li, .loom .w[data-k], .loom .fan[data-k]', 'data-on', 'k');
  hover('.principles li, .loom .t[data-p], .loom .pl[data-p]', 'data-p', 'p');
})();

/* Cards, columns and the portrait arrive as you scroll; each plays once. */
(function () {
  var els = document.querySelectorAll('.reveal');
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' }) : null;
  [].forEach.call(els, function (el) { io ? io.observe(el) : el.classList.add('in'); });
})();

/* Copy the email address. Labels: the button's own text, data-copied and data-selected. */
(function () {
  var b = document.getElementById('copy-email'), a = document.getElementById('email-addr');
  if (!b || !a) return;
  var idle = b.textContent;
  function show(text) { b.textContent = text; setTimeout(function () { b.textContent = idle; }, 1800); }
  b.addEventListener('click', function () {
    var done = function () { show(b.dataset.copied); };
    var select = function () { var r = document.createRange(); r.selectNodeContents(a); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); show(b.dataset.selected); };
    try { navigator.clipboard.writeText(a.textContent).then(done, select); } catch (e) { select(); }
  });
})();

/* GoatCounter opt-out, stored in this browser only. Labels: data-off and data-on. */
(function () {
  var b = document.getElementById('gc-toggle'); if (!b) return;
  function off() { try { return localStorage.getItem('skipgc') === 't'; } catch (e) { return false; } }
  function label() { b.textContent = off() ? b.dataset.on : b.dataset.off; }
  b.addEventListener('click', function () {
    try { off() ? localStorage.removeItem('skipgc') : localStorage.setItem('skipgc', 't'); } catch (e) {}
    label();
  });
  label();
})();
