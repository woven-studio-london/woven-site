/* Woven Studio page, shared by index.html (English) and zh-hant/index.html (Traditional Chinese).
   Words the script shows come from data- attributes in each page, so the script carries no copy. */

/* How we work: the mark draws itself when it scrolls into view; hovering a principle or discipline lights its thread. */
(function () {
  var loom = document.querySelector('.loom');
  var crown = loom && loom.querySelector('.crown');
  var replay = document.getElementById('replay');
  if (!loom) return;
  function draw() {
    loom.classList.remove('is-drawing'); crown.classList.remove('is-drawing');
    void loom.getBoundingClientRect();
    loom.classList.add('is-drawing'); crown.classList.add('is-drawing');
  }
  replay.addEventListener('click', draw);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { draw(); io.disconnect(); } });
    }, { threshold: 0.5 });
    io.observe(loom);
  }
  function on(k) { if (k == null) loom.removeAttribute('data-on'); else loom.setAttribute('data-on', k); }
  document.querySelectorAll('.discipline').forEach(function (li) {
    li.addEventListener('mouseenter', function () { on(li.dataset.k); });
    li.addEventListener('mouseleave', function () { on(null); });
  });
  function onp(k) { if (k == null) loom.removeAttribute('data-p'); else loom.setAttribute('data-p', k); }
  document.querySelectorAll('.belief').forEach(function (li) {
    li.addEventListener('mouseenter', function () { onp(li.dataset.p); });
    li.addEventListener('mouseleave', function () { onp(null); });
  });
  loom.querySelectorAll('.t[data-p], .pl[data-p]').forEach(function (el) {
    el.addEventListener('mouseenter', function () { onp(el.dataset.p); });
    el.addEventListener('mouseleave', function () { onp(null); });
  });
  loom.querySelectorAll('.w[data-k], .fan[data-k]').forEach(function (el) {
    el.addEventListener('mouseenter', function () { on(el.dataset.k); });
    el.addEventListener('mouseleave', function () { on(null); });
  });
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

/* The nav takes the colour of the band beneath it. */
(function () {
  var nav = document.querySelector('.nav'); if (!nav) return;
  var bands = [].slice.call(document.querySelectorAll('header.hero, main > section, footer.contact'));
  var pageBg = getComputedStyle(document.body).backgroundColor;
  function lightBg(el) {
    var c = getComputedStyle(el).backgroundColor;
    if (!c || c === 'transparent' || c === 'rgba(0, 0, 0, 0)') c = pageBg;
    var m = c.match(/\d+(\.\d+)?/g);
    return m ? 'rgba(' + m[0] + ', ' + m[1] + ', ' + m[2] + ', 0.9)' : '';
  }
  var ticking = false;
  function update() {
    ticking = false;
    if (window.scrollY < 8) { nav.removeAttribute('data-tone'); return; }
    var y = 36;
    for (var i = 0; i < bands.length; i++) {
      var r = bands[i].getBoundingClientRect();
      if (r.top <= y && r.bottom > y) {
        if (bands[i].classList.contains('n-on-navy')) nav.setAttribute('data-tone', 'dark');
        else { nav.style.setProperty('--nav-bg', lightBg(bands[i])); nav.setAttribute('data-tone', 'light'); }
        return;
      }
    }
  }
  function queue() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
})();

/* Seams, headings, text and the JTBF photo arrive as you scroll; each plays once. */
(function () {
  var main = document.querySelector('main'); if (!main) return;
  function seam() { var s = document.createElement('div'); s.className = 'seam'; s.setAttribute('aria-hidden', 'true'); s.appendChild(document.createElement('i')); return s; }
  ['#work', '#how', '#founder'].forEach(function (id) { var el = main.querySelector(id); if (el) el.parentNode.insertBefore(seam(), el); });
  if (document.querySelector('footer.contact')) main.appendChild(seam());

  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  document.querySelectorAll('.section-head h2, .founder-text h2, .contact h2').forEach(function (h) {
    var inner = document.createElement('span'); inner.className = 'rv-in';
    while (h.firstChild) inner.appendChild(h.firstChild);
    h.appendChild(inner); h.classList.add('rv-rise');
  });
  function mark(sel, cls) { document.querySelectorAll(sel).forEach(function (el) { el.classList.add(cls); }); }
  mark('.reel-text .big, .product-name, .product > p, .beliefs-wrap > .eyebrow, .belief, .disc-eyebrow, .discipline, .founder-photo, .founder-text .eyebrow, .founder-text > p, .contact .eyebrow, .contact .line, .email-row, .reach', 'rv-lift');
  mark('.products--single .photo', 'rv-door');
  document.documentElement.classList.add('rv');

  var io = new IntersectionObserver(function (entries) {
    var n = 0;
    entries.filter(function (e) { return e.isIntersecting; })
      .sort(function (a, b) { return a.target.compareDocumentPosition(b.target) & 4 ? -1 : 1; })
      .forEach(function (e) {
        e.target.style.setProperty('--d', Math.min(n++, 6) * 90 + 'ms');
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.rv-rise, .rv-lift, .rv-door, .seam').forEach(function (el) { io.observe(el); });
})();
