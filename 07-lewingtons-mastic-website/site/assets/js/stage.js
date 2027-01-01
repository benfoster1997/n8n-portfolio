// The home page in 3D. Scrolling flies the camera over the building and plays the joint being sealed;
// the pointer lights the joints and moves the lamp. site.js fetches this file, and everything it needs,
// after the page is ready, and only for visitors whose device has a graphics chip.
(() => {
  'use strict';
  const { gsap, ScrollTrigger, Lenis, lmlTower, lmlJoint, lmlFilm } = window;
  const one = (selector, within = document) => within.querySelector(selector);
  if (!gsap || !ScrollTrigger || !lmlFilm || !lmlJoint || (one('.hero.flies') && !lmlTower)) return; // one of the files is broken: the still pictures stay
  const all = (selector, within = document) => [...within.querySelectorAll(selector)];
  const make = (tag, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e; };
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const narrow = matchMedia('(max-width: 940px)');
  const above = matchMedia('(max-width: 699px), (max-width: 940px) and (min-height: 640px)'); // the joint above its words, not beside them
  const room = matchMedia('(min-width: 320px) and (min-height: 480px) and (min-width: 15em) and (min-height: 26em)'); // not on a phone held sideways, a page zoomed right in or very large text
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const files = '/assets/3d/';
  const header = () => one('.top').offsetHeight;
  gsap.registerPlugin(ScrollTrigger);

  // ---------- A mouse wheel scrolls in steps, so on computers the steps are smoothed out ----------
  if (mouse && !calm && Lenis) {
    const lenis = new Lenis({
      lerp: 0.13,
      // Not over an open photo or menu, or inside a box that scrolls by itself
      prevent: (node) => node.tagName === 'TEXTAREA' || Boolean(one('.viewer[open], .menu[open]')),
      // Nor sideways, or round a page zoomed in with two fingers
      virtualScroll: ({ deltaX, deltaY }) => Math.abs(deltaX) <= Math.abs(deltaY) && !(window.visualViewport?.scale > 1.01),
    });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    // A link or a key goes before the rest of the wheel's movement, which would undo its jump
    for (const name of ['pointerdown', 'click', 'keydown']) addEventListener(name, () => lenis.reset(), true);
  }

  // ---------- A canvas that draws only when it is on the screen and something has moved ----------
  // `boot(canvas)` gives { draw }, `frame(engine, dt)` works out the next picture and says whether to go on
  const scene = async (view, boot, frame, resized = () => {}) => {
    const canvas = make('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const engine = await boot(canvas);
    view.prepend(canvas);
    let sharp = 1;      // lowered if this device can't keep up
    let past = [];      // and how long a picture took each time
    let near = true;    // the first picture is drawn at once, long before the visitor gets there
    let awake = true;
    let last = 0;
    const slow = [];
    const size = () => {
      const { clientWidth: w, clientHeight: h } = view;
      const most = mouse ? 2.6e6 : 1.7e6; // points in the picture
      const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / Math.max(w * h, 1))) * sharp;
      canvas.width = Math.max(1, Math.round(w * d));
      canvas.height = Math.max(1, Math.round(h * d));
      resized(engine);
      awake = true;
    };
    const wake = () => { awake = true; };
    const tick = () => {
      if (!near || document.hidden) { last = 0; return; }
      if (!awake) { last = 0; return; }
      const now = performance.now();
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
      if (last) {
        slow.push(now - last);
        if (slow.length === 24) {
          const usual = slow.sort((a, b) => a - b)[12];
          slow.length = 0;
          if (past && usual > 24) {
            // Two steps down and no quicker: it is the browser that keeps to 30 pictures a second, to save the battery. So undo them
            if (usual > past[past.length - 2] * 0.8) { sharp /= 0.64; past = null; size(); }
            else if (sharp > 0.5) { past.push(usual); sharp *= 0.8; size(); }
          }
        }
      }
      last = now;
      awake = frame(engine, dt);
      view.classList.add('on');
    };
    // A new size empties the canvas after this moment's picture was drawn, so it is drawn again, or it would flash black
    const sizes = new ResizeObserver(() => { size(); if (near) frame(engine, 0); });
    const place = new IntersectionObserver((seen) => { near = seen[seen.length - 1].isIntersecting; awake = true; }, { rootMargin: '10%' });
    // Moved to a screen with finer or coarser points: the size on the page stays the same, so nothing else would tell
    const finer = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { size(); finer(); }, { once: true });
    canvas.addEventListener('webglcontextlost', () => { // the device took its memory back: start again when it is wanted
      view.classList.remove('on');
      gsap.ticker.remove(tick);
      sizes.disconnect();
      place.disconnect();
      canvas.remove();
      setTimeout(() => scene(view, boot, frame, resized).catch(() => {}), 1000);
    }, { once: true });
    sizes.observe(view);
    place.observe(view);
    finer();
    size();
    gsap.ticker.add(tick);
    view.wake = wake;
    return engine;
  };

  // ---------- The top of the page: from the whole building to its joints, from the evening sun to the lights coming on ----------
  const hero = one('.hero.flies');
  if (hero) {
    const words = one('.words', hero);
    const still = one('picture', hero);
    const layer = make('div', 'flight');
    const view = make('div', 'view');
    const caption = one('.caption', hero);
    caption.hidden = false;
    view.append(caption);
    layer.append(view);
    hero.append(layer);

    const want = { p: 0, yaw: 0, rise: 0, glow: 0, x: 0, y: 0 };
    const have = { p: 0, yaw: 0, rise: 0, glow: 0, x: 0, y: 0 };
    let first;
    let time = 0;
    let torch = [0, -99, 0];
    const sweep = { t: 0 };

    // The live view starts as exactly the same picture as the still photo below it
    const match = ({ STILL }) => {
      const tall = narrow.matches;
      const [w, h, up] = tall ? [1260, 1900, 0] : [2400, 1680, 0.14]; // size of the still, and its place in the box (object-position)
      const s = STILL[tall ? 'tall' : 'wide'];
      const { marginTop, top: lowest } = getComputedStyle(still); // on a long screen it is pushed down to the bottom edge
      const top = tall ? Math.max(words.offsetTop + words.offsetHeight + parseFloat(marginTop), parseFloat(lowest) - header()) : 0;
      const height = one('img', still).offsetHeight;
      const scale = Math.max(view.clientWidth / w, height / h);
      const k = 2 * s.hx / (w * scale);
      const middle = top - (h * scale - height) * up + h * scale / 2;
      first = [k * view.clientHeight / 2, s.cx, s.cy - (view.clientHeight / 2 - middle) * k];
    };

    const frame = (tower, dt) => {
      let moving = false;
      for (const key of Object.keys(have)) {
        const quick = key === 'p' ? 9 : 4.5;
        have[key] = mix(have[key], want[key], 1 - Math.exp(-dt * quick));
        if (Math.abs(have[key] - want[key]) > 0.0004) moving = true;
        else have[key] = want[key];
      }
      if (gsap.isTweening(sweep)) moving = true;
      if (moving) time += dt;
      const { p } = have;
      const state = {
        p, first, time, tall: narrow.matches, yaw: have.yaw, rise: have.rise,
        night: ease(p, 0.12, 0.85), seal: Math.max(0, (p - 0.12) / 0.88),
        torch, glow: have.glow, reach: mix(5, 2.2, ease(p, 0.2, 0.8)),
      };
      if (sweep.t > 0 && sweep.t < 1) { // once, at the start: a light runs along the building and finds its joints
        state.glow = Math.max(state.glow, Math.sin(Math.PI * sweep.t) ** 0.7);
        torch = tower.under(mix(-1.1, 1.15, sweep.t), narrow.matches ? -0.5 : -0.62) || torch;
      } else if (have.glow > 0.01) torch = tower.under(have.x, have.y) || torch;
      state.torch = torch;
      tower.draw(state);
      view.classList.toggle('told', p > 0.66);
      hero.classList.toggle('past', p > 0.42);
      return moving;
    };

    scene(view, (canvas) => lmlTower(canvas, files), frame, match).then(() => {
      ScrollTrigger.create({
        trigger: hero, start: () => `top top+=${header()}`, end: 'bottom bottom', invalidateOnRefresh: true,
        onUpdate: ({ progress }) => { want.p = progress; view.wake(); },
        onRefresh: ({ progress }) => { want.p = progress; view.wake(); },
      });
      gsap.to(sweep, { t: 1, duration: 3.4, delay: 0.7, ease: 'sine.inOut', onStart: view.wake });

      let from = null;
      hero.addEventListener('pointermove', (event) => {
        const box = view.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width * 2 - 1;
        const y = 1 - (event.clientY - box.top) / box.height * 2;
        if (event.pointerType === 'mouse') {
          Object.assign(want, { x, y, glow: 1, yaw: x * -0.05, rise: y * 0.9 });
          if (have.glow < 0.02) Object.assign(have, { x, y });
        } else if (from !== null) want.yaw = clamp((from - event.clientX) / box.width * 0.6, -0.24, 0.24);
        view.wake();
      });
      const rest = () => { from = null; Object.assign(want, { glow: 0, yaw: 0, rise: 0 }); view.wake(); };
      hero.addEventListener('pointerdown', (event) => { if (!event.isPrimary) rest(); else if (event.pointerType !== 'mouse') from = event.clientX; });
      for (const name of ['pointerleave', 'pointerup', 'pointercancel']) hero.addEventListener(name, (event) => { if (name !== 'pointerup' || event.pointerType !== 'mouse') rest(); });
    }).catch(() => { layer.remove(); hero.classList.remove('flies'); ScrollTrigger.refresh(); }); // the still picture stays
  }

  // ---------- Inside a sealed joint ----------
  const joint = one('.joint');
  const model = one('.model', joint || document);
  if (model) {
    const film = joint.classList.contains('film');
    const words = one('.words', joint);
    const steps = all('.key>div', joint);
    // colours as they are mixed for the lamp, next to the names on the page
    const COLOURS = { Gold: [0.30, 0.172, 0.030], Stone: [0.42, 0.38, 0.30], Terracotta: [0.155, 0.040, 0.021], Anthracite: [0.030, 0.031, 0.034] };
    const want = { q: film ? 0 : 1, yaw: 0, pitch: 0, lx: 0, ly: 0, j: 0, r: COLOURS.Gold[0], g: COLOURS.Gold[1], b: COLOURS.Gold[2] };
    const have = { ...want };
    let step = -1;
    // The words beside the film, and how far it has got
    const tell = (q, now) => {
      words.style.setProperty('--q', q.toFixed(4));
      if (now !== step) {
        step = now;
        joint.classList.toggle('begun', step > 0);
        steps.forEach((part, i) => part.classList.toggle('now', i + 1 === step));
      }
      joint.classList.toggle('live', q > 0.86);
    };

    const frame = (engine, dt) => {
      let moving = false;
      for (const key of Object.keys(have)) {
        const quick = key === 'q' ? 9 : key === 'yaw' || key === 'pitch' ? 12 : 5;
        have[key] = mix(have[key], want[key], 1 - Math.exp(-dt * quick));
        if (Math.abs(have[key] - want[key]) > 0.0004 * (key === 'yaw' || key === 'pitch' || key === 'j' ? 40 : 1)) moving = true;
        else have[key] = want[key];
      }
      const plays = film && room.matches;
      const s = lmlFilm(have.q, !plays ? 'box' : above.matches ? 'tall' : 'wide');
      const free = plays ? ease(have.q, 0.84, 0.92) : 1; // at the end the visitor takes over
      s.yaw += have.yaw * free;
      s.pitch = clamp(s.pitch + have.pitch * free, 4, 66);
      s.j += have.j * free;
      s.lamp[0] += have.lx * 0.55;
      s.lamp[1] += have.ly * 0.40;
      s.seal = [have.r, have.g, have.b];
      engine.draw(s);
      if (film) tell(have.q, s.step);
      return moving;
    };

    const controls = () => {
      const box = make('div', 'controls');
      const set = make('fieldset');
      const legend = make('legend', '', 'Colour: ');
      const name = make('span', '', 'Gold');
      legend.append(name);
      set.append(legend);
      for (const colour of Object.keys(COLOURS)) {
        const dot = make('input', colour.toLowerCase());
        Object.assign(dot, { type: 'radio', name: 'sealant-colour', value: colour, checked: colour === 'Gold' });
        dot.setAttribute('aria-label', colour);
        dot.addEventListener('change', () => {
          name.textContent = colour;
          [want.r, want.g, want.b] = COLOURS[colour];
          model.wake();
        });
        set.append(dot);
      }
      const label = make('label', '', 'Joint width');
      const width = make('input');
      Object.assign(width, { type: 'range', min: -2.5, max: 2.5, step: 0.1, value: 0 });
      width.setAttribute('aria-valuetext', 'As built');
      width.addEventListener('input', () => {
        want.j = Number(width.value);
        width.setAttribute('aria-valuetext', want.j > 0.2 ? 'Opened' : want.j < -0.2 ? 'Closed up' : 'As built');
        model.wake();
      });
      label.append(width);
      box.append(set, label);
      return box;
    };
    const hint = () => { // with a button on each side, for anyone who cannot drag
      const box = make('div', 'hint');
      const turn = (way, by) => {
        const button = make('button', way);
        button.type = 'button';
        button.setAttribute('aria-label', `Turn the joint ${way}`);
        button.addEventListener('click', () => { want.yaw = clamp(want.yaw + by, -34, 62); model.wake(); });
        return button;
      };
      box.append(turn('left', 16), make('span', '', mouse ? 'Drag to look around' : 'Swipe to look around'), turn('right', -16));
      return box;
    };

    if (film) {
      const moved = ({ progress }) => {
        want.q = room.matches ? progress : 1;
        if (model.classList.contains('on')) model.wake();
        else { have.q = want.q; tell(want.q, lmlFilm(want.q, 'box').step); } // the words don't wait for the model
      };
      ScrollTrigger.create({ trigger: joint, start: () => `top top+=${header()}`, end: 'bottom bottom', invalidateOnRefresh: true, onUpdate: moved, onRefresh: moved });
    }
    scene(model, (canvas) => lmlJoint(canvas, files), frame).then(() => {
      joint.classList.add('ready');
      const parts = [controls(), hint()];
      one('dd', steps[steps.length - 1]).append(parts[0]);
      model.append(parts[1]);
      // Reached with the Tab key: go to the end of the film, where they are. Not after a click, and not when the browser
      // gives one of them the focus back because the visitor returns from another tab or window
      let back = false;
      addEventListener('focus', () => { back = true; setTimeout(() => { back = false; }); });
      for (const part of parts) part.addEventListener('focusin', ({ target }) => { if (!back && target.matches(':focus-visible') && film && room.matches && have.q < 0.9) scrollTo({ top: scrollY + joint.getBoundingClientRect().bottom - innerHeight, behavior: 'instant' }); });
      let from = null;
      model.addEventListener('pointerdown', (event) => {
        if (event.target.closest('button')) return;
        if (!event.isPrimary) { from = null; return; } // a second finger: zooming in, not turning
        if (event.button || event.ctrlKey) return; // the browser's own menu opens, and never says when the button is let go
        if (film && have.q < 0.86) return; // the film is still playing
        from = [event.clientX, event.clientY, want.yaw, want.pitch];
        if (event.pointerType === 'mouse') model.setPointerCapture(event.pointerId);
      });
      joint.addEventListener('pointermove', (event) => {
        const box = model.getBoundingClientRect();
        if (event.pointerType === 'mouse' && !calm) {
          want.lx = (event.clientX - box.left) / box.width * 2 - 1.2;
          want.ly = 1 - (event.clientY - box.top) / box.height * 2;
        }
        if (from) {
          want.yaw = clamp(from[2] - (event.clientX - from[0]) * 0.22, -34, 62);
          if (event.pointerType === 'mouse') want.pitch = clamp(from[3] + (event.clientY - from[1]) * 0.18, -32, 28);
        }
        model.wake();
      });
      for (const name of ['pointerup', 'pointercancel']) joint.addEventListener(name, () => { from = null; });
      joint.addEventListener('pointerleave', () => { Object.assign(want, { lx: 0, ly: 0 }); model.wake(); });
    }).catch(() => { joint.classList.remove('film'); ScrollTrigger.refresh(); }); // the still picture and all the words stay
  }

  // ---------- The project photos stand a little way behind the wall, like a view through a window opening ----------
  const projects = one('.projects');
  if (projects && !calm) {
    projects.classList.add('deep');
    for (const tile of all('.tile:has(a)', projects)) {
      const photo = one('img', tile);
      ScrollTrigger.create({ trigger: tile, start: 'top bottom', end: 'bottom top', onUpdate: ({ progress }) => { photo.style.translate = `0 ${(progress * -10.7).toFixed(2)}%`; } });
    }
  }

  // ---------- Turning a phone or tablet makes the films longer or shorter, so go back to what was being read ----------
  if (!mouse) {
    const wide = () => document.documentElement.clientWidth;
    const line = () => header() + 40;
    let width = wide();
    let part = null; // what lies just below the header
    let share = 0;   // and how much of it has gone by
    addEventListener('scroll', () => {
      const e = wide() === width && document.elementFromPoint(width / 2, line());
      if (!e || !e.closest('main, footer')) return; // not while it is turning, or behind an open photo or menu
      part = e.closest('.flies, .film') || e;
      const { top, height } = part.getBoundingClientRect();
      share = (line() - top) / height;
    }, { passive: true });
    addEventListener('resize', () => {
      if (wide() === width) return; // only the browser's own bars, or the keyboard
      width = wide();
      if (!part) return;
      const { top, height } = part.getBoundingClientRect();
      scrollBy({ top: top + share * height - line(), behavior: 'instant' });
    });
  }
  window.lmlStage = true; // all of it has started: site.js waits for this
})();
