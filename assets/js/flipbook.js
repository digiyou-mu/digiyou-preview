/* Digiyou design portfolio flipbook.
   Page-turn physics come from StPageFlip (page-flip@2.0.7, MIT, loaded before this file).
   This file sizes the book to the viewport, lazy-loads page images around the open spread,
   and wires up the controls: previous/next, page count, collection jumps, keyboard,
   fullscreen. Without the library the pages stay as a swipeable strip. */
(function () {
  'use strict';
  var root = document.querySelector('[data-flipbook]');
  if (!root) return;
  var stage = root.querySelector('[data-fb-stage]');
  var book = root.querySelector('[data-fb-book]');
  var pages = Array.prototype.slice.call(book.querySelectorAll('.fb-page'));
  var total = pages.length;
  var countEl = root.querySelector('[data-fb-count]');
  var prevBtn = root.querySelector('[data-fb-prev]');
  var nextBtn = root.querySelector('[data-fb-next]');
  var fsBtn = root.querySelector('[data-fb-fs]');
  var jumpBtns = Array.prototype.slice.call(document.querySelectorAll('[data-goto]'));
  var chips = Array.prototype.slice.call(document.querySelectorAll('.fb-cats [data-goto]'));
  var RATIO = 1 / 1.4142;          // page width / page height (A-series paper)
  var SINGLE_BELOW = 640;          // narrower than this: one page at a time
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.querySelector('[data-fb-total]').textContent = total;

  /* ---------- Lazy loading ---------- */
  function markLoaded(img) { if (img.complete && img.naturalWidth) img.classList.add('is-loaded'); else img.addEventListener('load', function () { img.classList.add('is-loaded'); }, { once: true }); }
  function loadPage(i) {
    var p = pages[i]; if (!p) return;
    p.querySelectorAll('img[data-src]').forEach(function (img) {
      img.src = img.getAttribute('data-src'); img.removeAttribute('data-src'); img.decoding = 'async'; markLoaded(img);
    });
  }
  function loadAround(i) { for (var k = i - 2; k <= i + 5; k++) loadPage(k); }
  book.querySelectorAll('img:not([data-src])').forEach(markLoaded);

  if (!window.St || !window.St.PageFlip) { pages.forEach(function (p, i) { loadPage(i); }); return; }

  /* ---------- Sizing: the open book always fits the screen ---------- */
  function isFull() { return document.fullscreenElement === root || document.webkitFullscreenElement === root || root.classList.contains('is-pseudo-fs'); }
  function sizeStage() {
    var cs = getComputedStyle(root);
    var innerW = root.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var header = isFull() ? 0 : (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76);
    var availH = Math.max(340, window.innerHeight - header - (isFull() ? 130 : 170));
    var single = innerW < SINGLE_BELOW;
    var w = Math.min(innerW, availH * (single ? RATIO : 2 * RATIO), single ? 520 : 1180);
    stage.style.width = Math.floor(w) + 'px';
  }
  sizeStage();
  window.addEventListener('resize', sizeStage);

  /* ---------- Book ---------- */
  var pf = new St.PageFlip(book, {
    width: 550, height: 778, size: 'stretch',
    minWidth: 300, maxWidth: 1000, minHeight: 300, maxHeight: 1414,
    showCover: true, usePortrait: true, mobileScrollSupport: true,
    drawShadow: true, maxShadowOpacity: 0.45, flippingTime: reduce ? 350 : 900,
    showPageCorners: true, disableFlipByClick: true, swipeDistance: 30
  });
  pf.loadFromHTML(pages);

  function visibleRange(i) {
    if (pf.getOrientation() === 'portrait' || i === 0) return [i, i];
    if (i === total - 1 && total % 2 === 0) return [i, i];
    var left = i % 2 === 1 ? i : i - 1;
    return [left, Math.min(left + 1, total - 1)];
  }
  function update() {
    var i = pf.getCurrentPageIndex();
    var r = visibleRange(i);
    countEl.textContent = r[0] === r[1] ? String(r[0] + 1) : (r[0] + 1) + '–' + (r[1] + 1);
    prevBtn.disabled = r[0] <= 0;
    nextBtn.disabled = r[1] >= total - 1;
    loadAround(i);
    // highlight the collection being viewed
    var current = null;
    chips.forEach(function (c) { var n = +c.getAttribute('data-goto') - 1; if (n <= r[1]) current = c; });
    chips.forEach(function (c) { c.classList.toggle('is-current', c === current && r[1] >= 3); c.setAttribute('aria-pressed', String(c === current && r[1] >= 3)); });
  }
  pf.on('init', update);
  pf.on('flip', update);
  pf.on('changeOrientation', function () { sizeStage(); update(); });
  loadAround(0);
  update();

  prevBtn.addEventListener('click', function () { pf.flipPrev(); });
  nextBtn.addEventListener('click', function () { pf.flipNext(); });

  /* Collection jumps (chips, contents page, capability list) */
  jumpBtns.forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var n = Math.max(0, Math.min(total - 1, +b.getAttribute('data-goto') - 1));
      loadAround(n);
      if (b.hasAttribute('data-scroll')) root.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      if (Math.abs(n - pf.getCurrentPageIndex()) > 3) pf.turnToPage(n); else pf.flip(n);
      setTimeout(update, 50);
    });
  });

  /* Keyboard: arrows turn pages while the book is on screen */
  var onScreen = false;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { onScreen = en[0].isIntersecting; }, { threshold: 0.4 }).observe(root);
  document.addEventListener('keydown', function (e) {
    if (!onScreen && !isFull()) return;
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
    requestAnimationFrame(function () { pf.update(); update(); });
  }
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);
})();
