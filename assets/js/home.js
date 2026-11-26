/* Digiyou homepage motion — GSAP + ScrollTrigger.
   Content is visible by default; animations only start once GSAP has loaded,
   and are skipped entirely for prefers-reduced-motion. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* Shared state read by hero-gl.js */
  var heroState = window.__dyHero = window.__dyHero || { mx: 0, my: 0, progress: 0 };

  /* ---------- Pointer interactions (no GSAP needed) ---------- */
  if (finePointer) {
    window.addEventListener('pointermove', function (e) {
      heroState.mx = (e.clientX / innerWidth) * 2 - 1;
      heroState.my = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });

    // Spotlight on service cards
    document.querySelectorAll('.h-svc__card').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });

    // CTA glow follows pointer
    var cta = document.querySelector('[data-cta]');
    if (cta) cta.addEventListener('pointermove', function (e) {
      var r = cta.getBoundingClientRect();
      cta.style.setProperty('--gx', (e.clientX - r.left) + 'px');
      cta.style.setProperty('--gy', (e.clientY - r.top) + 'px');
    });
  }

  if (reduce || !window.gsap || !window.ScrollTrigger) {
    document.querySelectorAll('.h-path span').forEach(function (s) { s.style.backgroundPosition = '0 0'; });
    return;
  }

  var gsap = window.gsap, ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);
  // CSS smooth scrolling breaks ScrollTrigger's position measurements (pins land in the wrong place).
  document.documentElement.style.scrollBehavior = 'auto';
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var t = document.querySelector(a.getAttribute('href'));
      if (!t) return;
      e.preventDefault();
      window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 20, behavior: 'smooth' });
    });
  });

  /* ---------- Word splitting (keeps inner markup like .is-red and <br>) ---------- */
  function split(el) {
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.textContent.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'h-w';
            var inner = document.createElement('span'); inner.textContent = p;
            w.appendChild(inner); frag.appendChild(w);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') {
          walk(child);
        }
      });
    };
    walk(el);
    return el.querySelectorAll('.h-w > span');
  }

  /* ---------- Hero intro ---------- */
  var heroTitle = document.querySelector('.h-hero__title');
  var heroWords = heroTitle ? split(heroTitle) : [];
  var heroFades = document.querySelectorAll('.h-hero [data-fade]');
  var intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
  intro
    .from(heroWords, { yPercent: 110, duration: 1, stagger: 0.04 }, 0.1)
    .from(heroFades, { y: 16, autoAlpha: 0, duration: 0.9, stagger: 0.07 }, 0.35)
    .from('.h-chip', { y: 20, autoAlpha: 0, duration: 1, stagger: 0.15 }, 0.9)
    .from('.h-badge', { autoAlpha: 0, duration: 1 }, 1.1);

  /* Hero cursor parallax for floating chips */
  if (finePointer) {
    var chips = gsap.utils.toArray('[data-depth]').map(function (el) {
      var d = parseFloat(el.getAttribute('data-depth')) || 0.5;
      return { x: gsap.quickTo(el, 'x', { duration: 1.2, ease: 'power3' }), y: gsap.quickTo(el, 'y', { duration: 1.2, ease: 'power3' }), d: d };
    });
    window.addEventListener('pointermove', function () {
      chips.forEach(function (c) { c.x(heroState.mx * 14 * c.d); c.y(heroState.my * 10 * c.d); });
    }, { passive: true });
  }

  /* Hero scroll-out: copy drifts up, GL scene disperses (progress read by hero-gl.js) */
  ST.create({
    trigger: '.h-hero', start: 'top top', end: 'bottom top', scrub: true,
    onUpdate: function (self) { heroState.progress = self.progress; }
  });
  gsap.to('.h-hero__copy', { yPercent: -10, autoAlpha: 0.4, ease: 'none', scrollTrigger: { trigger: '.h-hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.h-float', { yPercent: -15, ease: 'none', scrollTrigger: { trigger: '.h-hero', start: 'top top', end: 'bottom top', scrub: true } });

  /* ---------- Section headings and fades ---------- */
  document.querySelectorAll('.h-sec [data-split]').forEach(function (el) {
    var words = split(el);
    gsap.from(words, { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.03, scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
  });
  gsap.utils.toArray('.h-sec [data-fade]').forEach(function (el) {
    gsap.from(el, { y: 16, autoAlpha: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });
  gsap.set('[data-card]', { y: 24, autoAlpha: 0 });
  ST.batch('[data-card]', {
    start: 'top 92%', once: true,
    onEnter: function (batch) { gsap.to(batch, { y: 0, autoAlpha: 1, duration: 0.8, ease: 'power3.out', stagger: 0.06, overwrite: true }); }
  });
  gsap.utils.toArray('[data-row]').forEach(function (row) {
    gsap.from(row.children, { y: 16, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.06, scrollTrigger: { trigger: row, start: 'top 88%', once: true } });
  });

  /* About: logo panel tilt + parallax */
  var mark = document.querySelector('[data-tilt]');
  if (mark) {
    gsap.fromTo(mark, { yPercent: 3 }, { yPercent: -3, ease: 'none', scrollTrigger: { trigger: mark, start: 'top bottom', end: 'bottom top', scrub: true } });
    if (finePointer) {
      var rx = gsap.quickTo(mark, 'rotationX', { duration: 0.8, ease: 'power3' });
      var ry = gsap.quickTo(mark, 'rotationY', { duration: 0.8, ease: 'power3' });
      gsap.set(mark, { transformPerspective: 900 });
      mark.addEventListener('pointermove', function (e) {
        var r = mark.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 6);
        rx(-((e.clientY - r.top) / r.height - 0.5) * 6);
      });
      mark.addEventListener('pointerleave', function () { rx(0); ry(0); });
    }
  }

  /* ---------- Growth path: words fill in with scroll ---------- */
  var pathWords = gsap.utils.toArray('.h-path span');
  if (pathWords.length) {
    var ptl = gsap.timeline({ scrollTrigger: { trigger: '.h-path', start: 'top 80%', end: 'bottom 35%', scrub: 0.6 } });
    pathWords.forEach(function (w) { ptl.fromTo(w, { backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0', ease: 'none' }); });
  }

  /* ---------- Process line draw ---------- */
  var line = document.querySelector('.h-steps__line line');
  var steps = gsap.utils.toArray('.h-steps li');
  if (steps.length) {
    if (line) { line.classList.add('is-drawn'); gsap.set(line, { strokeDasharray: 1000, strokeDashoffset: 1000 }); }
    ST.create({
      trigger: '.h-steps', start: 'top 75%', end: 'bottom 55%', scrub: 0.5,
      onUpdate: function (self) {
        if (line) line.style.strokeDashoffset = 1000 - 1000 * self.progress;
        steps.forEach(function (li, i) { li.classList.toggle('is-on', self.progress >= i / steps.length); });
      }
    });
  }

  /* ---------- Featured work: pinned horizontal scroll on desktop ---------- */
  var mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', function () {
    var track = document.querySelector('[data-htrack]');
    var section = document.querySelector('[data-hscroll]');
    if (!track || !section) return;
    var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };
    gsap.to(track, {
      x: function () { return -dist(); }, ease: 'none',
      scrollTrigger: { trigger: section, start: 'top top', end: function () { return '+=' + dist(); }, pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1 }
    });
    // Parallax art inside each panel
    gsap.utils.toArray('.h-panel__art > *').forEach(function (el) {
      gsap.fromTo(el, { xPercent: 4 }, { xPercent: -4, ease: 'none', scrollTrigger: { trigger: section, start: 'top top', end: function () { return '+=' + dist(); }, scrub: true } });
    });
  });

  /* Recalculate once web fonts change line lengths */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
})();
