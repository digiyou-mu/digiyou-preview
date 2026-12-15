/* Portfolio galleries: brand cards open a gallery dialog, images open in a larger viewer.
   Native <dialog> handles focus, Escape and stacking. Galleries can be linked with #brand-<slug>. */
(function () {
  'use strict';
  var galleries = document.querySelectorAll('.bgal');

  /* "Show all brands" keeps the first view short; choosing an industry shows every match */
  var more = document.querySelector('[data-show-all]');
  if (more) {
    var grid = document.querySelector(more.getAttribute('data-show-all'));
    var showAll = function () { grid.classList.remove('is-limited'); more.parentNode.hidden = true; };
    grid.classList.add('is-limited'); more.parentNode.hidden = false;
    more.addEventListener('click', function () {
      var hidden = Array.prototype.filter.call(grid.children, function (c) { return getComputedStyle(c).display === 'none'; })[0];
      showAll();
      if (hidden) hidden.querySelector('a').focus({ preventScroll: true });
    });
    document.querySelectorAll('[data-filter="#' + grid.id + '"] button').forEach(function (b) { b.addEventListener('click', showAll); });
  }

  if (!galleries.length || !window.HTMLDialogElement) return;

  /* Page behind a dialog must not scroll */
  function lock() { document.documentElement.classList.toggle('has-dialog', !!document.querySelector('dialog[open]')); }
  function openGallery(id) { var d = document.getElementById(id); if (!d || !d.classList.contains('bgal')) return false; if (!d.open) d.showModal(); d.scrollTop = 0; lock(); return true; }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-gallery]');
    if (a && openGallery(a.getAttribute('data-gallery'))) e.preventDefault();
  });
  galleries.forEach(function (d) {
    d.addEventListener('click', function (e) {
      if (e.target === d || e.target.closest('[data-close], [data-open-brochure]')) { d.close(); return; }
      var z = e.target.closest('[data-zoom]');
      if (z) showImage(Array.prototype.slice.call(d.querySelectorAll('[data-zoom] img')), z.querySelector('img'));
    });
    d.addEventListener('close', lock);
  });

  /* Larger viewer, shared by all galleries */
  var v = document.createElement('dialog');
  v.className = 'viewer'; v.setAttribute('aria-label', 'Image viewer');
  v.innerHTML = '<button type="button" class="viewer__btn viewer__close" data-v="close" aria-label="Close image"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
    '<button type="button" class="viewer__btn viewer__prev" data-v="-1" aria-label="Previous image"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
    '<figure><img alt=""><figcaption aria-live="polite"></figcaption></figure>' +
    '<button type="button" class="viewer__btn viewer__next" data-v="1" aria-label="Next image"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>';
  document.body.appendChild(v);
  var big = v.querySelector('img'), cap = v.querySelector('figcaption'), set = [], at = 0;
  function paint() {
    var i = set[at]; big.src = i.currentSrc || i.src; big.alt = i.alt; big.width = i.getAttribute('width'); big.height = i.getAttribute('height');
    cap.textContent = (at + 1) + ' of ' + set.length;
    v.classList.toggle('is-single', set.length < 2);
  }
  function showImage(list, img) { set = list; at = Math.max(0, list.indexOf(img)); paint(); v.showModal(); }
  function step(n) { at = (at + n + set.length) % set.length; paint(); }
  v.addEventListener('click', function (e) {
    var b = e.target.closest('[data-v]');
    if (b) { if (b.getAttribute('data-v') === 'close') v.close(); else step(+b.getAttribute('data-v')); }
    else if (e.target !== big) v.close();
  });
  v.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  var x0 = null;
  v.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  v.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 45) step(dx < 0 ? 1 : -1); x0 = null; });

  function fromHash() { var m = /^#(brand-[a-z0-9-]+)$/.exec(location.hash); if (m) openGallery(m[1]); }
  fromHash();
  window.addEventListener('hashchange', fromHash);

  /* Only one reel plays at a time */
  var films = document.querySelectorAll('.reelx video, .film video');
  films.forEach(function (f) { f.addEventListener('play', function () { films.forEach(function (o) { if (o !== f) o.pause(); }); }); });
})();
