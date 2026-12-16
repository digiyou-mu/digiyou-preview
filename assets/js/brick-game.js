/* Small brick-breaker in the "Strategy before activity" card.
   Nothing runs until the visitor presses Play; it stops when off screen. */
(function () {
  var box = document.querySelector('[data-brick-game]');
  if (!box) return;
  var cv = box.querySelector('canvas'), btn = box.querySelector('button'), label = btn.querySelector('span');
  var g = cv.getContext('2d');
  if (!g) return;
  var W = 0, H = 0, bricks = [], ball, pad, state = 'idle', raf = 0, last = 0, key = 0, level = 0, seen = true;
  var ROWS = 4, TONES = ['#ffffff', '#0b0b0c', 'rgba(255,255,255,.62)', 'rgba(11,11,12,.55)'];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rr(x, y, w, h, r) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
    g.fill();
  }
  function cols() { return W < 330 ? 6 : W < 560 ? 7 : 11; }
  function place() { // brick positions for the current size
    var n = bricks.cols, gap = 6, w = (W - gap * (n - 1)) / n, h = clamp(H * 0.055, 11, 18);
    bricks.forEach(function (b, i) { b.x = (i % n) * (w + gap); b.y = Math.floor(i / n) * (h + gap); b.w = w; b.h = h; });
  }
  function fresh() {
    var n = cols(); bricks = [];
    for (var i = 0; i < n * ROWS; i++) bricks.push({ on: true, c: TONES[(Math.floor(i / n) + i % n) % TONES.length] });
    bricks.cols = n; place();
  }
  function serve() {
    pad = { w: clamp(W * 0.24, 70, 120), h: 9, x: W / 2 }; pad.y = H - 14;
    ball = { r: 6, x: W / 2, y: pad.y - 7, vx: 0, vy: 0 };
  }
  function size() {
    var r = box.clientWidth, h = box.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2);
    if (!r || !h || (r === W && h === H)) return;
    var sx = W ? r / W : 1, sy = H ? h / H : 1;
    W = r; H = h; cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0);
    if (!pad || state === 'idle') { fresh(); serve(); }
    else { place(); pad.w = clamp(W * 0.24, 70, 120); pad.x = clamp(pad.x * sx, pad.w / 2, W - pad.w / 2); pad.y = H - 14; ball.x = clamp(ball.x * sx, ball.r, W - ball.r); ball.y = Math.min(ball.y * sy, pad.y - ball.r); }
    draw();
  }
  function draw() {
    g.clearRect(0, 0, W, H);
    bricks.forEach(function (b) { if (b.on) { g.fillStyle = b.c; rr(b.x, b.y, b.w, b.h, 4); } });
    g.fillStyle = '#0b0b0c'; rr(pad.x - pad.w / 2, pad.y, pad.w, pad.h, 5);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ball.x, ball.y, ball.r, 0, 6.2832); g.fill();
  }
  function aim(angle) { var s = clamp(H * 0.95, 230, 400) * (1 + level * 0.12); ball.vx = Math.sin(angle) * s; ball.vy = -Math.cos(angle) * s; }
  function step(t) {
    if (key) pad.x = clamp(pad.x + key * W * 1.3 * t, pad.w / 2, W - pad.w / 2);
    ball.x += ball.vx * t; ball.y += ball.vy * t;
    if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
    if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); }
    if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
    if (ball.vy > 0 && ball.y + ball.r >= pad.y && ball.y < pad.y + pad.h && Math.abs(ball.x - pad.x) <= pad.w / 2 + ball.r) {
      ball.y = pad.y - ball.r; aim(clamp((ball.x - pad.x) / (pad.w / 2), -1, 1) * 1.05);
    }
    for (var i = 0; i < bricks.length; i++) {
      var b = bricks[i]; if (!b.on) continue;
      var dx = ball.x - clamp(ball.x, b.x, b.x + b.w), dy = ball.y - clamp(ball.y, b.y, b.y + b.h);
      if (dx * dx + dy * dy > ball.r * ball.r) continue;
      b.on = false;
      if (Math.abs(dx) > Math.abs(dy)) ball.vx = dx > 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
      else if (dy) ball.vy = dy > 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);
      else ball.vy = -ball.vy;
      break;
    }
    if (!bricks.some(function (b) { return b.on; })) end('Next round', true);
    else if (ball.y > H + 20) end('Play again', false);
  }
  function loop(now) {
    raf = 0; if (state !== 'play') return;
    var t = Math.min((now - last) / 1000, 0.032); last = now;
    for (var i = 0; i < 4 && state === 'play'; i++) step(t / 4);
    draw(); run();
  }
  function run() { if (!raf && state === 'play' && seen && !document.hidden) raf = requestAnimationFrame(loop); }
  function wake() { last = performance.now(); run(); }
  function end(text, won) {
    state = 'over'; key = 0; level = won ? Math.min(level + 1, 4) : 0;
    label.textContent = text; box.classList.remove('is-playing');
    var held = document.activeElement === cv; cv.tabIndex = -1;
    if (held) btn.focus({ preventScroll: true });
  }
  function start() {
    size(); fresh(); serve(); state = 'play'; aim((Math.random() < 0.5 ? -1 : 1) * 0.45);
    box.classList.add('is-playing'); cv.tabIndex = 0; cv.focus({ preventScroll: true }); wake();
  }
  function point(e) { if (state === 'play') pad.x = clamp(e.clientX - box.getBoundingClientRect().left, pad.w / 2, W - pad.w / 2); }

  btn.addEventListener('click', start);
  box.addEventListener('pointermove', point);
  cv.addEventListener('pointerdown', point);
  cv.addEventListener('keydown', function (e) {
    var k = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (k && state === 'play') { key = k; e.preventDefault(); }
  });
  cv.addEventListener('keyup', function (e) { if (e.key === (key < 0 ? 'ArrowLeft' : 'ArrowRight')) key = 0; });
  cv.addEventListener('blur', function () { key = 0; });
  document.addEventListener('visibilitychange', wake);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { seen = en[en.length - 1].isIntersecting; wake(); }).observe(box);
  if ('ResizeObserver' in window) new ResizeObserver(size).observe(box); else window.addEventListener('resize', size);
  box.classList.add('is-ready'); size();
})();
