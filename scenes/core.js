/*
 * scenes/core.js: the shared player for every animated scene in the tutorial.
 *
 * A scene is <div data-scene="NAME"> in a section. Scenes.init(root) builds each
 * scene once, when its section becomes active. A scene definition is registered
 * with Scenes.def(NAME, def):
 *
 *   def.title     text in the scene header
 *   def.viewBox   SVG viewBox, for example '0 0 720 300'
 *   def.controls  optional HTML placed between the stage and the button bar
 *   def.legend    optional HTML legend below the narration
 *   def.bar       false hides the play / step / reset bar (for slider-only scenes)
 *   def.build(S)  draws the scene into S.svg and returns an instance:
 *                   steps()  -> array of steps for one loop ([] = stop at the end)
 *                   tick(dt) -> optional, runs every frame while the scene is visible
 *                   reset()  -> optional, back to the start state
 *
 * A step is { label, say, dur, hold, enter(), frame(e, t) }. frame gets the eased
 * progress e and the linear progress t, both 0..1. The player waits `hold` ms
 * (default 1600) after the animation so that the reader can read `say`.
 *
 * Scenes play by themselves while they are on screen, and stop when they are
 * not. With prefers-reduced-motion, nothing plays by itself, and Step jumps to
 * the end state of each step.
 */
window.Scenes = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const defs = {};

  // ---------- drawing helpers (shared by all scene files) ----------
  function E(parent, tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  const G = (p, a) => E(p, 'g', a);
  function T(p, x, y, s, cls, anchor) {
    return E(p, 'text', { x, y, 'text-anchor': anchor || 'middle', class: cls || 'sc-t' }, s);
  }
  function box(p, x, y, w, h, label, cls) {
    const g = G(p, { class: 'sc-boxg ' + (cls || '') });
    E(g, 'rect', { x, y, width: w, height: h, rx: 9, class: 'sc-box' });
    if (label) T(g, x + w / 2, y + 18, label, 'sc-cap');
    return g;
  }
  function arrow(p, d, cls) {
    return E(p, 'path', { d, class: 'sc-edge ' + (cls || ''), 'marker-end': 'url(#scArrow)' });
  }
  // One shared arrow marker for the whole page. A marker inside a scene would
  // need a unique id: with a shared id, url(#scArrow) would resolve to a copy
  // in a hidden section, and the arrowheads would not show.
  function defsArrow() {
    const svg = E(null, 'svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' });
    document.body.appendChild(svg);
    const d = E(svg, 'defs');
    const m = E(d, 'marker', { id: 'scArrow', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
    E(m, 'path', { d: 'M0,1 L9,5 L0,9 z', class: 'sc-arrowhead' });
    return d;
  }
  function dot(p, cls, r) {
    return E(p, 'circle', { r: r || 6, class: cls || 'sc-dot', cx: -50, cy: -50, opacity: 0 });
  }
  function along(el, path, t) {
    const L = path.getTotalLength();
    const pt = path.getPointAtLength(L * Math.max(0, Math.min(1, t)));
    if (el.tagName === 'circle') { el.setAttribute('cx', pt.x); el.setAttribute('cy', pt.y); }
    else el.setAttribute('transform', `translate(${pt.x},${pt.y})`);
    el.setAttribute('opacity', t <= 0 || t >= 1 ? 0 : 1);
    return pt;
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  // A part of the progress: sub(t, 0.2, 0.6) goes 0..1 while t goes 0.2..0.6.
  const sub = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const fmt = (n, d) => (n < 0 ? '−' : '') + Math.abs(n).toFixed(d == null ? 2 : d);
  // One color meaning in every scene: orange = positive, blue = negative,
  // the node color = zero. v is clamped to -1..1.
  function vcol(v) {
    const p = Math.round(clamp(Math.abs(v), 0, 1) * 90);
    return `color-mix(in srgb, var(${v >= 0 ? '--pos' : '--neg'}) ${p}%, var(--node))`;
  }
  // 0..1 (probability, attention weight) -> accent intensity.
  function pcol(p) {
    return `color-mix(in srgb, var(--pos) ${Math.round(clamp(p, 0, 1) * 100)}%, var(--node))`;
  }
  function seeded(seed) {
    let s = seed >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }
  const charW = 7.8; // JetBrains Mono at 13px, approximate advance width

  // ---------- the player ----------
  function Player(root, def) {
    root.classList.add('scene');
    const bar = def.bar === false ? '' : `
      <div class="scene-bar">
        <button class="sbtn" data-a="play" aria-label="Play">▶ Play</button>
        <button class="sbtn ghost" data-a="step" title="Play one step, then pause">Step</button>
        <button class="sbtn ghost" data-a="reset">↺ Reset</button>
        <span class="scene-speed" role="group" aria-label="Speed">
          <button class="sbtn ghost" data-s="0.5">½×</button><button class="sbtn ghost on" data-s="1">1×</button><button class="sbtn ghost" data-s="2">2×</button>
        </span>
      </div>`;
    root.innerHTML = `
      <div class="scene-head"><span class="scene-title">${def.title}</span><span class="scene-phase"></span></div>
      <div class="scene-stage"><svg viewBox="${def.viewBox}" role="img" aria-label="${def.title}"></svg></div>
      ${def.controls ? `<div class="scene-controls">${def.controls}</div>` : ''}
      ${bar}
      <p class="scene-say" aria-live="polite"></p>
      ${def.legend ? `<div class="scene-legend">${def.legend}</div>` : ''}
      ${def.note ? `<div class="scene-note">${def.note}</div>` : ''}`;
    const svg = root.querySelector('svg');
    const sayEl = root.querySelector('.scene-say');
    const phaseEl = root.querySelector('.scene-phase');
    const playBtn = root.querySelector('[data-a="play"]');
    const S = {
      root, svg,
      q: (sel) => root.querySelector(sel),
      say: (html) => { sayEl.innerHTML = html; },
      phase: (s) => { phaseEl.textContent = s || ''; },
      kick: () => schedule(), // a scene calls this after it changes state outside a step
      restart: () => doReset(true),
    };
    const inst = def.build(S) || {};

    let queue = [], cur = null, el = 0, hold = 0, playing = false, stepOnce = false;
    let visible = false, userPaused = false, speed = 1, raf = 0, last = 0, ended = false;

    function nextStep() {
      if (!queue.length) queue = inst.steps ? inst.steps() : [];
      if (!queue.length) { cur = null; ended = true; setPlaying(false); return false; }
      cur = queue.shift();
      el = 0; hold = 0;
      if (cur.enter) cur.enter();
      if (cur.say != null) S.say(typeof cur.say === 'function' ? cur.say() : cur.say);
      if (cur.label != null) S.phase(cur.label);
      if (cur.frame) cur.frame(0, 0);
      return true;
    }
    function finishStep() {
      if (cur && cur.frame) cur.frame(1, 1);
    }
    function setPlaying(p) {
      playing = p;
      if (playBtn) playBtn.textContent = p ? '❚❚ Pause' : '▶ Play';
      // While a scene plays by itself, a screen reader would read every
      // caption. Announce captions only when the reader steps or pauses.
      sayEl.setAttribute('aria-live', p && !stepOnce ? 'off' : 'polite');
      schedule();
    }
    function schedule() {
      if (!raf && visible && (playing || inst.tick)) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    function frame(now) {
      raf = 0;
      const dt = Math.min(64, now - last);
      last = now;
      if (inst.tick) inst.tick(reduce.matches ? 0 : dt * speed);
      if (playing && cur) {
        const dur = (cur.dur == null ? 900 : cur.dur);
        if (el < dur) {
          el = reduce.matches ? dur : el + dt * speed;
          const t = dur ? Math.min(1, el / dur) : 1;
          if (cur.frame) cur.frame(ease(t), t);
        } else {
          hold += dt * speed;
          if (hold >= (cur.hold == null ? 1600 : cur.hold) || stepOnce) {
            if (stepOnce) { stepOnce = false; setPlaying(false); queueNextPaused(); }
            else nextStep();
          }
        }
      }
      schedule();
    }
    // After a Step, show the start of the next step, so the reader sees what comes.
    function queueNextPaused() { /* the next step starts at the next Play / Step */ pendingAdvance = true; }
    let pendingAdvance = false;

    function play() {
      if (ended) doReset(false);
      if (pendingAdvance) { pendingAdvance = false; if (!nextStep()) return; }
      if (!cur && !nextStep()) return;
      setPlaying(true);
    }
    function step() {
      if (playing) { stepOnce = true; userPaused = true; sayEl.setAttribute('aria-live', 'polite'); return; }
      if (ended) doReset(false);
      if (pendingAdvance || (cur && el >= (cur.dur == null ? 900 : cur.dur))) { pendingAdvance = false; if (!nextStep()) return; }
      if (!cur && !nextStep()) return;
      stepOnce = true;
      setPlaying(true);
    }
    function doReset(autoplay) {
      queue = []; cur = null; ended = false; pendingAdvance = false; stepOnce = false;
      if (inst.reset) inst.reset();
      nextStep();
      if (autoplay && visible && !userPaused && !reduce.matches) setPlaying(true);
      else setPlaying(false);
    }

    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !root.contains(b)) return;
      if (b.dataset.a === 'play') { if (playing) { userPaused = true; setPlaying(false); } else { userPaused = false; play(); } }
      if (b.dataset.a === 'step') step();
      if (b.dataset.a === 'reset') { userPaused = false; doReset(true); }
      if (b.dataset.s) {
        speed = parseFloat(b.dataset.s);
        root.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x === b));
      }
    });

    // Play only while on screen. Hidden sections are display:none, so they
    // never intersect.
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) {
        if (!playing && !userPaused && !reduce.matches && def.bar !== false && !ended) play();
        schedule();
      } else if (playing) {
        setPlaying(false);
      }
    }, { threshold: 0.35 }).observe(root);

    nextStep();
  }

  let shared = false;
  function init(root) {
    if (!root) return;
    if (!shared) { defsArrow(); shared = true; }
    root.querySelectorAll('[data-scene]').forEach((el) => {
      if (el.dataset.ready) return;
      const def = defs[el.dataset.scene];
      if (!def) return;
      el.dataset.ready = 'true';
      Player(el, typeof def === 'function' ? def(el) : def);
    });
  }

  return {
    def: (name, d) => { defs[name] = d; },
    init,
    h: { E, G, T, box, arrow, dot, along, lerp, clamp, ease, sub, fmt, vcol, pcol, seeded, charW },
  };
})();
