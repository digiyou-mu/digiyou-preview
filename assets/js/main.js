/* Digiyou — site interactions (no dependencies) */
(function () {
  'use strict';

  window.addEventListener('load', function () { setTimeout(function () { document.documentElement.classList.add('is-loaded'); }, 300); });
  var doc = document.documentElement;
  doc.classList.remove('no-js');

  /* Sticky header shadow */
  var header = document.querySelector('[data-header]');
  var onScroll = function () { if (header) header.classList.toggle('is-scrolled', window.scrollY > 8); };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* Mega menus: click/keyboard toggle + hover on pointer devices */
  var megaItems = Array.prototype.slice.call(document.querySelectorAll('.has-mega'));
  function closeAll(except) {
    megaItems.forEach(function (li) {
      if (li === except) return;
      li.classList.remove('is-open');
      var b = li.querySelector('.nav__toggle'); if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  megaItems.forEach(function (li) {
    var btn = li.querySelector('.nav__toggle');
    var timer, hoverOpened = false;
    function open() { clearTimeout(timer); closeAll(li); li.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); }
    function close() { li.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); hoverOpened = false; }
    btn.addEventListener('click', function () {
      // A click right after hover-open should keep the menu open, not toggle it shut.
      if (li.classList.contains('is-open') && hoverOpened) { hoverOpened = false; return; }
      li.classList.contains('is-open') ? close() : open();
    });
    if (window.matchMedia('(hover: hover)').matches) {
      li.addEventListener('mouseenter', function () { if (!li.classList.contains('is-open')) { open(); hoverOpened = true; } else { clearTimeout(timer); } });
      li.addEventListener('mouseleave', function () { timer = setTimeout(close, 160); });
    }
    li.addEventListener('focusout', function (e) { if (!li.contains(e.relatedTarget)) close(); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeAll(); toggleDrawer(false); }
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.has-mega')) closeAll();
  });

  /* Mobile drawer */
  var burger = document.querySelector('[data-burger]');
  var drawer = document.getElementById('drawer');
  function toggleDrawer(force) {
    if (!burger || !drawer) return;
    var open = typeof force === 'boolean' ? force : burger.getAttribute('aria-expanded') !== 'true';
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    drawer.hidden = !open;
    document.body.classList.toggle('menu-open', open);
  }
  if (burger) burger.addEventListener('click', function () { toggleDrawer(); });

  /* Reveal on scroll */
  var revealEls = document.querySelectorAll('.reveal, .reveal-stagger, .growth');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* Portfolio / filter buttons */
  document.querySelectorAll('[data-filter]').forEach(function (bar) {
    var target = document.querySelector(bar.getAttribute('data-filter'));
    if (!target) return;
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      bar.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      var cat = b.getAttribute('data-cat');
      target.querySelectorAll('[data-cats]').forEach(function (item) {
        var show = cat === 'all' || item.getAttribute('data-cats').split(' ').indexOf(cat) > -1;
        item.classList.toggle('is-hidden', !show);
      });
    });
  });

  /* Blog: preselect a topic from ?topic=seo */
  var topic = new URLSearchParams(location.search).get('topic');
  if (topic) {
    var tb = document.querySelector('[data-filter="#post-grid"] button[data-cat="' + topic.replace(/[^a-z0-9-]/g, '') + '"]');
    if (tb) tb.click();
  }

  /* Article table of contents: highlight the section being read */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.article-toc a[href^="#"]'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var byId = {};
    tocLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var setActive = function (id) { tocLinks.forEach(function (a) { a.classList.toggle('is-active', a === byId[id]); }); };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id); });
    }, { rootMargin: '-20% 0px -70% 0px' });
    Object.keys(byId).forEach(function (id) { var h = document.getElementById(id); if (h) io.observe(h); });
  }

  /* Contact form: prefill from ?type= / ?service= */
  var form = document.querySelector('[data-contact-form]');
  if (form) {
    var country = form.querySelector('#country');

    var params = new URLSearchParams(location.search);
    var errBox = params.get('error') && document.querySelector('[data-form-error="' + params.get('error') + '"]');
    if (errBox) {
      errBox.hidden = false; errBox.setAttribute('tabindex', '-1');
      setTimeout(function () { errBox.scrollIntoView({ block: 'center' }); errBox.focus({ preventScroll: true }); }, 60);
    }
    var type = params.get('type'); var svc = params.get('service');
    var msg = form.querySelector('#message');
    if (type === 'review' && msg && !msg.value) msg.value = "I'd like a free review of my website, search visibility and campaigns.";
    if (svc) { var cb = form.querySelector('input[name="services[]"][value="' + svc + '"]'); if (cb) cb.checked = true; }
    ['utm_source','utm_medium','utm_campaign','utm_term','utm_content'].forEach(function (k) {
      var f = form.querySelector('input[name="' + k + '"]'); if (f && params.get(k)) f.value = params.get(k);
    });
    var page = form.querySelector('input[name="page"]'); if (page) page.value = document.referrer || '';

    form.addEventListener('submit', function (e) {
      var checked = form.querySelectorAll('input[name="services[]"]:checked').length;
      var err = form.querySelector('[data-services-error]');
      if (!checked) { e.preventDefault(); if (err) err.hidden = false; form.querySelector('input[name="services[]"]').focus(); return; }
      if (err) err.hidden = true;
      if (window.dataLayer) window.dataLayer.push({ event: 'generate_lead', country: country.value });
    });
  }

  /* Analytics hooks for click events (works once GTM/GA4 is added) */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-track]');
    if (a && window.dataLayer) window.dataLayer.push({ event: a.getAttribute('data-track'), link_url: a.href });
  });
})();
