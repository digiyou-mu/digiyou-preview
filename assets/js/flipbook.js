/* Digiyou brochure flipbook.
   Brochures only: each one lives in /assets/img/brochures/<slug>/ with a brochure.json, and
   the build lists the chosen ones in [data-fb-library]. Page-turn physics come from StPageFlip
   (page-flip@2.0.7, MIT, loaded before this file). This file opens the chosen brochure at its
   own page shape, sizes it to the screen, lazy-loads pages around the open spread, and wires
   up the shelf, previous/next, page count, keyboard, deep links and fullscreen. */
(function () {
  'use strict';
  var root = document.querySelector('[data-flipbook]');
  if (!root) return;
  var library = JSON.parse(root.querySelector('[data-fb-library]').textContent);
  var stage = root.querySelector('[data-fb-stage]');
  var countEl = root.querySelector('[data-fb-count]');
  var totalEl = root.querySelector('[data-fb-total]');
  var titleEl = root.querySelector('[data-fb-title]');
  var prevBtn = root.querySelector('[data-fb-prev]');
  var nextBtn = root.querySelector('[data-fb-next]');
  var fsBtn = root.querySelector('[data-fb-fs]');
  var picks = Array.prototype.slice.call(document.querySelectorAll('[data-brochure]'));
  var SINGLE_BELOW = 640;          // narrower than this: one page at a time
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Folder taken from the shelf so the book also works when the site runs in a sub-folder
  var base = picks[0].querySelector('img').getAttribute('src').replace(/[^\/]+\/page-01\.webp$/, '');
  var current = null, pages = [], total = 0, ratio = 1, pf = null;

  /* ---------- Lazy loading ---------- */
  function loadPage(i) {
    var img = pages[i] && pages[i].querySelector('img[data-src]');
    if (!img) return;
    img.addEventListener('load', function () { img.classList.add('is-loaded'); }, { once: true });
    img.decoding = 'async'; img.src = img.getAttribute('data-src'); img.removeAttribute('data-src');
  }
  function loadAround(i) { for (var k = i - 2; k <= i + 5; k++) loadPage(k); }

  /* ---------- Sizing: the open brochure always fits the screen ---------- */
  function isFull() { return document.fullscreenElement === root || document.webkitFullscreenElement === root || root.classList.contains('is-pseudo-fs'); }
  function sizeStage() {
    var cs = getComputedStyle(root);
    var innerW = root.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var header = isFull() ? 0 : (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76);
    var availH = Math.max(340, window.innerHeight - header - (isFull() ? 130 : 170));
    var single = innerW < SINGLE_BELOW;
    var w = Math.min(innerW, availH * (single ? ratio : 2 * ratio), single ? 520 : 1180);
    stage.style.width = Math.floor(w) + 'px';
  }

  /* ---------- Open a brochure ---------- */
  function buildPages(b) {
    return b.pages.map(function (alt, i) {
      var page = document.createElement('div'); page.className = 'fb-page';
      if (i === 0 || (i === b.pages.length - 1 && b.pages.length % 2 === 0)) page.setAttribute('data-density', 'hard');
      var fig = document.createElement('div'); fig.className = 'fbp fbp--bleed ' + (i % 2 ? 'fbp--gutter-l' : 'fbp--gutter-r');
      var img = document.createElement('img');
      img.alt = alt; img.width = b.width; img.height = b.height;
      img.setAttribute('data-src', base + b.slug + '/page-' + (i < 9 ? '0' : '') + (i + 1) + '.webp');
      fig.appendChild(img); page.appendChild(fig);
      return page;
    });
  }
  function open(slug) {
    var b = library.filter(function (x) { return x.slug === slug; })[0];
    if (!b || current === slug) return;
    current = slug; ratio = b.width / b.height; total = b.pages.length;
    if (pf) { try { pf.destroy(); } catch (e) { /* already gone */ } pf = null; }
    stage.textContent = '';
    var book = document.createElement('div'); book.className = 'fb__book';
    book.style.setProperty('--page-ratio', b.width + ' / ' + b.height);
    stage.appendChild(book);
    pages = buildPages(b);
    pages.forEach(function (p) { book.appendChild(p); });
    titleEl.textContent = b.title; totalEl.textContent = total;
    picks.forEach(function (p) { p.setAttribute('aria-pressed', String(p.getAttribute('data-brochure') === slug)); });
    sizeStage();
    // Without the library the pages stay as a swipeable strip
    if (!window.St || !window.St.PageFlip) { pages.forEach(function (p, i) { loadPage(i); }); prevBtn.hidden = nextBtn.hidden = true; return; }
    pf = new St.PageFlip(book, {
      width: 550, height: Math.round(550 / ratio), size: 'stretch',
      minWidth: 300, maxWidth: 1000, minHeight: 200, maxHeight: Math.round(1000 / ratio),
      showCover: true, usePortrait: true, mobileScrollSupport: true,
      drawShadow: true, maxShadowOpacity: 0.45, flippingTime: reduce ? 350 : 900,
      showPageCorners: true, disableFlipByClick: true, swipeDistance: 30
    });
    pf.loadFromHTML(pages);
    pf.on('flip', update);
    pf.on('changeOrientation', function () { sizeStage(); update(); });
    update();
  }

  function visibleRange(i) {
    if (pf.getOrientation() === 'portrait' || i === 0) return [i, i];
    if (i === total - 1 && total % 2 === 0) return [i, i];
    var left = i % 2 === 1 ? i : i - 1;
    return [left, Math.min(left + 1, total - 1)];
  }
  function update() {
    if (!pf) return;
    var i = pf.getCurrentPageIndex(), r = visibleRange(i);
    countEl.textContent = r[0] === r[1] ? String(r[0] + 1) : (r[0] + 1) + '\u2013' + (r[1] + 1);
    prevBtn.disabled = r[0] <= 0;
    nextBtn.disabled = r[1] >= total - 1;
    loadAround(i);
  }
  prevBtn.addEventListener('click', function () { if (pf) pf.flipPrev(); });
  nextBtn.addEventListener('click', function () { if (pf) pf.flipNext(); });

  /* Shelf, "Open brochure" links and #brochure-<slug> deep links */
  function reveal() { root.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); }
  picks.forEach(function (p) { p.addEventListener('click', function () { open(p.getAttribute('data-brochure')); }); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-open-brochure]'); if (!a) return;
    var slug = a.getAttribute('data-open-brochure');
    if (!library.some(function (b) { return b.slug === slug; })) return;
    e.preventDefault(); open(slug); setTimeout(reveal, 60);
  });
  function fromHash() {
    var m = /^#brochure-([a-z0-9-]+)$/.exec(location.hash);
    if (!m || !library.some(function (b) { return b.slug === m[1]; })) return false;
    open(m[1]);
    // Jump straight there, and again once everything has loaded, so late images cannot push it away
    var jump = function () { root.scrollIntoView({ behavior: 'instant', block: 'center' }); };
    setTimeout(jump, 60);
    if (document.readyState !== 'complete') window.addEventListener('load', function () { setTimeout(jump, 120); }, { once: true });
    return true;
  }
  if (!fromHash()) open(library[0].slug);
  window.addEventListener('hashchange', fromHash);
  window.addEventListener('resize', sizeStage);

  /* Keyboard: arrows turn pages while the book is on screen */
  var onScreen = false;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { onScreen = en[0].isIntersecting; }, { threshold: 0.4 }).observe(root);
  document.addEventListener('keydown', function (e) {
    if (!pf || (!onScreen && !isFull()) || document.querySelector('dialog[open]')) return;
    var t = e.target; if (t && /input|textarea|select/i.test(t.tagName)) return;
    if (e.key === 'ArrowRight') { pf.flipNext(); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { pf.flipPrev(); e.preventDefault(); }
  });

  /* Fullscreen: the real Fullscreen API where allowed, otherwise the book fills the window
     (iPhone Safari and embedded previews don't allow element fullscreen) */
  function setPseudo(on) {
    root.classList.toggle('is-pseudo-fs', on);
    document.documentElement.classList.toggle('fb-lock', on);
    onFs();
  }
  fsBtn.addEventListener('click', function () {
    if (root.classList.contains('is-pseudo-fs')) { setPseudo(false); return; }
    if (document.fullscreenElement || document.webkitFullscreenElement) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    var req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!req) { setPseudo(true); return; }
    try {
      var p = req.call(root);
      if (p && p.catch) p.catch(function () { setPseudo(true); });
    } catch (e) { setPseudo(true); }
    // Some embedded browsers neither grant nor refuse: fall back after a moment
    setTimeout(function () { if (!document.fullscreenElement && !document.webkitFullscreenElement && !root.classList.contains('is-pseudo-fs')) setPseudo(true); }, 700);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('is-pseudo-fs')) setPseudo(false); });
  function onFs() {
    if ((document.fullscreenElement || document.webkitFullscreenElement) && root.classList.contains('is-pseudo-fs')) { root.classList.remove('is-pseudo-fs'); document.documentElement.classList.remove('fb-lock'); }
    fsBtn.setAttribute('aria-label', isFull() ? 'Exit fullscreen' : 'View fullscreen');
    sizeStage();
    requestAnimationFrame(function () { if (pf) { pf.update(); update(); } });
  }
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);
})();
