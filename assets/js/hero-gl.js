/* Digiyou hero — WebGL "digital core" (Three.js r160, ES module).
   - Particle sphere that assembles on load, breathes, tilts toward the cursor
     and disperses as the hero scrolls away.
   - Orbit ring + slow dust for depth; additive glow, no post-processing.
   - Paused when off-screen or the tab is hidden. One static frame for reduced motion.
   - If WebGL or the CDN is unavailable, the CSS gradient background remains. */
const canvas = document.querySelector('[data-hero-gl]');
const hero = document.querySelector('[data-hero]');

const hasWebGL = (() => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
})();

if (canvas && hero && hasWebGL) {
  const start = () => init().catch((e) => console.warn('Hero WebGL disabled:', e));
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1200 }); else setTimeout(start, 200);
}

async function init() {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 900px)').matches;
  const state = (window.__dyHero = window.__dyHero || { mx: 0, my: 0, progress: 0 });

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
  const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 7);
  const world = new THREE.Group();
  scene.add(world);
  const core = new THREE.Group();
  world.add(core);

  const RED = new THREE.Color('#da0a2b');
  const HOT = new THREE.Color('#ff4d64');
  const WHITE = new THREE.Color('#fff1f2');

  const vertex = /* glsl */`
    uniform float uTime, uScatter, uPixel, uSize, uWave;
    attribute vec3 aRandom;
    attribute float aScale;
    varying float vMix;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      float n = sin(p.x * 2.6 + uTime * 0.7) * sin(p.y * 3.1 + uTime * 0.55) * sin(p.z * 2.8 + uTime * 0.6);
      p *= 1.0 + n * 0.07 * uWave;
      p += aRandom * uScatter * (1.2 + aScale * 2.4);
      vec4 world = modelMatrix * vec4(p, 1.0);
      vec4 mv = viewMatrix * world;
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uSize * aScale * uPixel * (1.0 / -mv.z);
      vMix = clamp(n * 2.2 + 0.1, 0.0, 1.0) * uWave;
      vAlpha = mix(0.22, 1.0, smoothstep(-1.8, 1.8, world.z));
    }`;
  const fragment = /* glsl */`
    uniform vec3 uColorA, uColorB;
    uniform float uOpacity;
    varying float vMix;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = pow(smoothstep(0.5, 0.0, d), 1.7);
      vec3 col = mix(uColorA, uColorB, vMix);
      gl_FragColor = vec4(col, a * vAlpha * uOpacity);
    }`;
  const makeMat = (a, b, size, wave, opacity) => new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uScatter: { value: reduce ? 0 : 3.2 }, uPixel: { value: dpr }, uSize: { value: size },
      uWave: { value: wave }, uColorA: { value: a }, uColorB: { value: b }, uOpacity: { value: opacity },
    },
    vertexShader: vertex, fragmentShader: fragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });

  /* Core: Fibonacci sphere */
  const N = small ? 6500 : 14000;
  const R = 1.45;
  const pos = new Float32Array(N * 3), rnd = new Float32Array(N * 3), scl = new Float32Array(N);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const t = golden * i;
    const jitter = 1 + (Math.random() - 0.5) * 0.04;
    pos.set([Math.cos(t) * r * R * jitter, y * R * jitter, Math.sin(t) * r * R * jitter], i * 3);
    const v = new THREE.Vector3().randomDirection();
    rnd.set([v.x, v.y, v.z], i * 3);
    scl[i] = 0.5 + Math.random() * Math.random() * 1.6;
  }
  const coreGeo = new THREE.BufferGeometry();
  coreGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  coreGeo.setAttribute('aRandom', new THREE.BufferAttribute(rnd, 3));
  coreGeo.setAttribute('aScale', new THREE.BufferAttribute(scl, 1));
  const coreMat = makeMat(RED, WHITE, small ? 28 : 24, 1, 0.85);
  core.add(new THREE.Points(coreGeo, coreMat));

  /* Orbit rings */
  const ringMats = [];
  const makeRing = (count, radius, tilt, size, opacity) => {
    const p = new Float32Array(count * 3), r = new Float32Array(count * 3), s = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = radius + (Math.random() - 0.5) * 0.12;
      p.set([Math.cos(a) * rr, (Math.random() - 0.5) * 0.05, Math.sin(a) * rr], i * 3);
      const v = new THREE.Vector3().randomDirection();
      r.set([v.x, v.y, v.z], i * 3);
      s[i] = 0.4 + Math.random() * 0.9;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aRandom', new THREE.BufferAttribute(r, 3));
    g.setAttribute('aScale', new THREE.BufferAttribute(s, 1));
    const m = makeMat(HOT, WHITE, size, 0, opacity);
    ringMats.push(m);
    const pts = new THREE.Points(g, m);
    pts.rotation.set(tilt[0], tilt[1], tilt[2]);
    return pts;
  };
  const ring1 = makeRing(small ? 1000 : 1800, 2.3, [1.2, 0.2, 0.3], 20, 0.4);
  core.add(ring1);

  /* Inner glow sprite */
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,60,85,0.55)'); grd.addColorStop(0.35, 'rgba(218,10,43,0.22)'); grd.addColorStop(1, 'rgba(218,10,43,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.setScalar(5.6);
  core.add(glow);

  /* Dust */
  const D = small ? 220 : 450;
  const dp = new Float32Array(D * 3), dr = new Float32Array(D * 3), ds = new Float32Array(D);
  for (let i = 0; i < D; i++) {
    dp.set([(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6 - 1], i * 3);
    dr.set([0, 0, 0], i * 3);
    ds[i] = 0.3 + Math.random() * 0.8;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  dustGeo.setAttribute('aRandom', new THREE.BufferAttribute(dr, 3));
  dustGeo.setAttribute('aScale', new THREE.BufferAttribute(ds, 1));
  const dustMat = makeMat(WHITE, WHITE, 18, 0, 0.22);
  dustMat.uniforms.uScatter.value = 0;
  const dust = new THREE.Points(dustGeo, dustMat);
  world.add(dust);

  /* Layout: core sits right of the copy on wide screens, behind it on narrow ones */
  const layout = () => {
    const w = hero.clientWidth, h = hero.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const aspect = w / h;
    if (aspect > 1.15) { core.position.set(Math.min(2.15, 1.25 * aspect - 0.2), 0.05, 0); core.scale.setScalar(1); coreMat.uniforms.uOpacity.value = 0.9; }
    else { core.position.set(0.4, 1.1, -1.2); core.scale.setScalar(1.05); coreMat.uniforms.uOpacity.value = 0.42; }
  };
  layout();
  new ResizeObserver(layout).observe(hero);

  /* Render loop */
  let visible = true, running = false, last = performance.now(), elapsed = 0;
  const born = performance.now();
  let rx = 0, ry = 0, scatterScroll = 0;
  const ease = (t) => 1 - Math.pow(1 - t, 4);

  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05); last = now; elapsed += dt;
    const intro = reduce ? 1 : ease(Math.min((now - born) / 2600, 1));
    scatterScroll += ((state.progress || 0) - scatterScroll) * 0.08;

    const assemble = (1 - intro) * 3.2 + scatterScroll * 1.6;
    coreMat.uniforms.uTime.value = elapsed;
    coreMat.uniforms.uScatter.value = assemble;
    ringMats.forEach((m) => { m.uniforms.uTime.value = elapsed; m.uniforms.uScatter.value = assemble * 0.6; });
    dustMat.uniforms.uTime.value = elapsed;

    rx += ((state.my || 0) * 0.14 - rx) * 0.035;
    ry += ((state.mx || 0) * 0.2 - ry) * 0.035;
    core.rotation.y = elapsed * 0.06 + ry;
    core.rotation.x = rx;
    ring1.rotation.y += dt * 0.12;
    dust.rotation.y = elapsed * 0.008;
    dust.position.y = Math.sin(elapsed * 0.2) * 0.15;
    camera.position.x += ((state.mx || 0) * 0.18 - camera.position.x) * 0.03;
    camera.position.y += (-(state.my || 0) * 0.1 - camera.position.y) * 0.03;
    camera.lookAt(0, 0, 0);
    world.position.y = scatterScroll * 0.8;
    glow.material.opacity = (0.55 + Math.sin(elapsed * 0.8) * 0.05) * intro * (1 - scatterScroll);

    renderer.render(scene, camera);
    if (running) requestAnimationFrame(frame);
  };
  const play = () => { if (running || reduce) return; running = true; last = performance.now(); requestAnimationFrame(frame); };
  const stop = () => { running = false; };

  state.renderOnce = () => frame(performance.now()); // debug/testing hook
  state.glReady = true;
  if (reduce) { frame(performance.now()); return; }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible && !document.hidden ? play() : stop(); }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', () => (document.hidden || !visible ? stop() : play()));
  canvas.style.opacity = '0';
  canvas.style.transition = 'opacity 1.2s ease';
  requestAnimationFrame(() => (canvas.style.opacity = '1'));
  play();
}
