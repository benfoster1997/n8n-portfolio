// The joint on the home page, as a 3D model people can turn, open and close.
// site.js loads this file only when the drawing comes near the screen, so it never slows the page down.
// There is no library: two wall panels, a foam rod and a bead of sealant, drawn with the browser's own WebGL.
// If a browser can't do that, the flat drawing in the page simply stays.
(async () => {
  const box = document.querySelector('.model');
  const canvas = document.createElement('canvas');
  const gl = box && canvas.getContext('webgl', { antialias: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
  if (!gl) return;
  let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- The parts, in centimetres. x runs along the wall, y is up, and z comes out towards you ----------
  const JOINT = 2.4; // the gap when nothing has moved
  const PANEL = { long: 5.4, deep: 5.2, top: 2.6, bottom: -3.4, edge: 0.16 };
  const SEALANT_TOP = 0.75; // cut lower than the panels, so the rod behind it can be seen
  const ROD = { size: 1.5, at: -3.25, top: 3.7 }; // a quarter wider than the gap, so it is squeezed in and stays put
  const [WALL, CUT, FOAM, BEAD, BEAD_CUT] = [0, 1, 2, 3, 4]; // surfaces, as the shader below knows them

  let points; // seven numbers for each corner: where it is, which way it faces, and its surface
  const face = (surface, corners, normals) => {
    for (const i of [0, 1, 2, 0, 2, 3]) points.push(...corners[i], ...(normals.length === 4 ? normals[i] : normals[0]), surface);
  };

  // A panel seen from above is a rectangle with a small bevel on the corner beside the joint. side: -1 left, 1 right
  const panel = (side, gap) => {
    const { long, deep, top, bottom, edge } = PANEL;
    const near = side * gap / 2;
    const far = side * (gap / 2 + long);
    const outline = [[near, -deep], [near, -edge], [near + side * edge, 0], [far, 0], [far, -deep]];
    outline.forEach(([x, z], i) => {
      const [x2, z2] = outline[(i + 1) % outline.length];
      const size = Math.hypot(x2 - x, z2 - z);
      const facing = [side * (z - z2) / size, 0, side * (x2 - x) / size];
      face(WALL, [[x, bottom, z], [x2, bottom, z2], [x2, top, z2], [x, top, z]], [facing]);
    });
    for (const [y, up] of [[top, 1], [bottom, -1]]) {
      face(CUT, [[near, y, -deep], [near, y, -edge], [far, y, -edge], [far, y, -deep]], [[0, up, 0]]);
      face(CUT, [[near, y, -edge], [near + side * edge, y, 0], [far, y, 0], [far, y, -edge]], [[0, up, 0]]);
    }
  };

  const rod = (gap) => {
    const wide = Math.min(gap / 2, ROD.size);
    const deep = ROD.size + (ROD.size - wide) * 0.5; // squeezed one way, it grows the other
    const around = (i) => { const a = i / 40 * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; };
    for (let i = 0; i < 40; i += 1) {
      const [[c, s], [c2, s2]] = [around(i), around(i + 1)];
      const at = (x, z, y) => [x * wide, y, ROD.at + z * deep];
      face(FOAM, [at(c, s, PANEL.bottom), at(c2, s2, PANEL.bottom), at(c2, s2, ROD.top), at(c, s, ROD.top)],
        [[c, 0, s], [c2, 0, s2], [c2, 0, s2], [c, 0, s]]);
      for (const [y, up] of [[ROD.top, 1], [PANEL.bottom, -1]]) face(FOAM, [at(0, 0, y), at(c, s, y), at(c2, s2, y), at(0, 0, y)], [[0, up, 0]]);
    }
    return ROD.at + deep; // the front of the rod
  };

  // Stuck to both sides and to nothing behind. Pulled wider it thins in the middle, and pushed together it bulges
  const bead = (gap, rodFront) => {
    const pull = gap / JOINT - 1;
    const hollow = 0.26 + pull * 1.7;
    const front = (u) => -0.14 - hollow * (1 - u * u);
    const back = (u) => rodFront - 1.25 * (1 - Math.sqrt(1 - (0.93 * u) ** 2));
    const x = (u) => u * gap / 2;
    const facing = (u) => { const slope = -2 * hollow * u / (gap / 2); const size = Math.hypot(slope, 1); return [slope / size, 0, 1 / size]; };
    for (let i = 0; i < 24; i += 1) {
      const [u, v] = [i / 12 - 1, (i + 1) / 12 - 1];
      face(BEAD, [[x(u), PANEL.bottom, front(u)], [x(v), PANEL.bottom, front(v)], [x(v), SEALANT_TOP, front(v)], [x(u), SEALANT_TOP, front(u)]],
        [facing(u), facing(v), facing(v), facing(u)]);
      for (const [y, up] of [[SEALANT_TOP, 1], [PANEL.bottom, -1]]) face(BEAD_CUT, [[x(u), y, front(u)], [x(v), y, front(v)], [x(v), y, back(v)], [x(u), y, back(u)]], [[0, up, 0]]);
    }
  };

  const build = (opening) => {
    points = [];
    const gap = JOINT * (1 + opening);
    panel(-1, gap);
    panel(1, gap);
    bead(gap, rod(gap));
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.DYNAMIC_DRAW);
  };

  // ---------- Light and surfaces ----------
  const shader = (type, text) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `
    attribute vec3 place, facing; attribute float surface;
    uniform mat3 turn; uniform vec4 lens; uniform float distance; // lens: zoom across, zoom up, middle across, middle up
    varying vec3 p, n, seen; varying float kind;
    void main() {
      p = place; kind = surface; n = turn * facing; seen = turn * place;
      float away = distance - seen.z;
      gl_Position = vec4((seen.xy - lens.zw * away) * lens.xy, (away - distance) * away / 16., away);
    }`));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform float gap, distance; varying vec3 p, n, seen; varying float kind;
    float dot3(vec3 q) { q = fract(q * .3183099 + .1) * 17.; return fract(q.x * q.y * q.z * (q.x + q.y + q.z)); }
    float grain(vec3 q) {
      vec3 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
      vec2 o = vec2(0., 1.);
      return mix(mix(mix(dot3(i), dot3(i + o.yxx), f.x), mix(dot3(i + o.xyx), dot3(i + o.yyx), f.x), f.y),
                 mix(mix(dot3(i + o.xxy), dot3(i + o.yxy), f.x), mix(dot3(i + o.xyy), dot3(i + o.yyy), f.x), f.y), f.z);
    }
    // The stones in cut concrete: how far we are from the nearest one's edge, and how pale it is
    vec2 stone(vec2 q) {
      vec2 best = vec2(9., 0.);
      for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) {
        vec2 at = floor(q) + vec2(float(a), float(b));
        float size = dot3(vec3(at, 3.)), shade = dot3(vec3(at, 9.));
        vec2 from = at + .2 + .6 * vec2(dot3(vec3(at, 1.)), shade) - q;
        from = vec2(from.x + from.y * (size - .5), from.y - from.x * (shade - .5)); // no two the same shape
        float edge = length(from) - .1 - .34 * size;
        if (edge < best.x) best = vec2(edge, shade);
      }
      return best;
    }
    void main() {
      vec3 face = normalize(n), eye = normalize(vec3(0., 0., distance) - seen), sun = normalize(vec3(-.55, .62, .8));
      float fine = grain(p * 11.) * .5 + grain(p * 27.) * .5, broad = grain(p * 1.1);
      vec3 colour; float shine = 0.;
      if (kind < .5) colour = vec3(.072, .067, .06) * (.72 + .3 * broad + .3 * fine);
      else if (kind < 1.5) {
        colour = vec3(.165, .152, .13) * (.78 + .4 * fine);
        vec2 q = p.xz + .12 * vec2(grain(p * 3.), grain(p * 3. + 9.)), small = stone(q * 3.7), large = stone(q * 1.45 + 5.);
        colour = mix(colour, mix(vec3(.07, .063, .054), vec3(.3, .275, .23), small.y) * (.85 + .25 * fine), smoothstep(.05, -.05, small.x) * .8);
        colour = mix(colour, mix(vec3(.055, .05, .045), vec3(.25, .225, .185), large.y) * (.85 + .25 * fine), smoothstep(.03, -.03, large.x) * .9);
      }
      else if (kind < 2.5) colour = vec3(.4, .388, .36) * (.88 + .2 * fine);
      else if (kind < 3.5) { colour = vec3(.33, .185, .017); shine = 1.; }
      else { colour = vec3(.36, .205, .03) * (.95 + .1 * fine); shine = .2; }

      // Inside the gap it gets darker the further in you look, from the front or from the cut top
      float inside = step(abs(p.x), gap / 2. + .01) * step(p.y, 2.6);
      float depth = min(max(-p.z - .1, 0.), max(2.6 - p.y, 0.));
      float open = mix(1., 1. / (1. + .3 * depth + .22 * depth * depth), inside);
      if (kind > 2.5) open = mix(.55, 1., smoothstep(1., .72, abs(p.x) / (gap / 2.))) * (kind > 3.5 ? .9 : 1.);

      float lit = max(dot(face, sun), 0.);
      vec3 light = vec3(1., .95, .86) * lit * 1.75 * mix(1., open, .85)
                 + mix(vec3(.13, .115, .095), vec3(.34, .36, .4), face.y * .5 + .5) * open
                 + vec3(.1, .13, .19) * max(dot(face, normalize(vec3(.9, .1, .25))), 0.) * open;
      colour *= light;
      // Two tall windows reflected in the bead, so a bright line runs down it and slides across as it turns
      float across = reflect(-eye, face).x;
      vec2 off = vec2((across + .3) / .11, (across - .42) / .07);
      off *= off; // not pow(): it may give anything at all for a number below zero
      float glint = exp(-off.x) * .5 + exp(-off.y) * .22;
      float rim = pow(1. - max(dot(face, eye), 0.), 4.) * .2;
      colour += vec3(1., .84, .5) * (glint + rim) * shine * open;
      colour = colour / (colour + .82) * 1.62; // softens the brightest parts, as film does
      gl_FragColor = vec4(pow(colour, vec3(1. / 2.2)), 1.);
    }`));
  gl.linkProgram(program);
  // The graphics chip gets ready in the background, so that scrolling never stutters
  const quietly = gl.getExtension('KHR_parallel_shader_compile');
  while (quietly && !gl.isContextLost() && !gl.getProgramParameter(program, quietly.COMPLETION_STATUS_KHR)) await new Promise((done) => { setTimeout(done, 30); });
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  [['place', 3, 0], ['facing', 3, 12], ['surface', 1, 24]].forEach(([name, size, from]) => {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 28, from);
  });
  const set = Object.fromEntries(['turn', 'lens', 'gap', 'distance'].map((name) => [name, gl.getUniformLocation(program, name)]));
  gl.enable(gl.DEPTH_TEST);

  // ---------- The view ----------
  const REST = { turn: -28, tilt: 31, opening: 0 };
  const LIMIT = { turn: [-65, 65], tilt: [8, 62] };
  const AWAY = 40; // from the eye to the model
  // Keep the whole model in the picture at every angle. It is measured with the joint fully open, so opening it never moves the camera
  const corners = [];
  for (const x of [-1, 1].map((side) => side * (JOINT * 1.25 / 2 + PANEL.long))) for (const y of [PANEL.top, PANEL.bottom]) for (const z of [0, -PANEL.deep]) corners.push([x, y, z]);
  for (const x of [-ROD.size, ROD.size]) for (const z of [-ROD.size, ROD.size]) corners.push([x, ROD.top, ROD.at + z]);
  const frame = (m, shape) => {
    const seen = corners.map((c) => [0, 1, 2].map((row) => c[0] * m[row] + c[1] * m[row + 3] + c[2] * m[row + 6]));
    const [across, up] = [0, 1].map((i) => { const at = seen.map((c) => c[i] / (AWAY - c[2])); return [Math.min(...at), Math.max(...at)]; });
    const zoom = 1.96 * Math.min(1 / (across[1] - across[0]), 1 / (up[1] - up[0]) / shape);
    return [zoom, zoom * shape, (across[0] + across[1]) / 2, (up[0] + up[1]) / 2];
  };
  const want = { ...REST };
  const now = { ...REST };
  let built = null;
  let waiting = 0;
  const draw = () => {
    if (built !== now.opening) { build(now.opening); built = now.opening; }
    const [a, b] = [now.turn, now.tilt].map((degrees) => degrees * Math.PI / 180);
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const m = [ca, sb * sa, -cb * sa, 0, cb, sb, sa, -sb * ca, cb * ca];
    gl.uniformMatrix3fv(set.turn, false, m);
    gl.uniform4f(set.lens, ...frame(m, canvas.width / canvas.height));
    gl.uniform1f(set.gap, JOINT * (1 + now.opening));
    gl.uniform1f(set.distance, AWAY);
    gl.drawArrays(gl.TRIANGLES, 0, points.length / 7);
  };
  // On a device that can only draw it slowly, nothing glides or moves by itself: it goes straight to where it is asked to be
  let late = 0;
  let before = 0; // when the last picture was drawn, or 0 if it has been standing still since
  const watchSpeed = (time) => {
    late = Math.max(0, late + (before && time - before > 42 ? 1 : -1));
    before = time;
    if (late > 7) calm = true;
  };
  // Move part of the way at each step, so a flick of the finger settles softly. Then stop: nothing runs while nothing changes
  const step = (time) => {
    waiting = 0;
    const passed = before ? Math.min(time - before, 250) : 16; // after a rest, start with one small step
    watchSpeed(time);
    const part = 1 - Math.exp(-passed / 70); // the same speed on every screen
    let moving = false;
    for (const key of Object.keys(want)) {
      const left = want[key] - now[key];
      const close = Math.abs(left) < (key === 'opening' ? 0.0008 : 0.05);
      now[key] = calm || close ? want[key] : now[key] + left * part;
      moving ||= !close && !calm;
    }
    draw();
    if (moving) refresh();
    else before = 0;
  };
  const refresh = () => { waiting ||= requestAnimationFrame(step); };

  // ---------- Controls: three sliders for everyone, and dragging the model itself ----------
  const slider = (name, [min, max], change) => {
    const label = document.createElement('label');
    const words = document.createElement('span');
    const input = document.createElement('input');
    words.textContent = name;
    Object.assign(input, { type: 'range', min, max, step: 1 });
    input.addEventListener('input', () => { touched(); change(+input.value); say(); refresh(); });
    // Android moves a slider as soon as a thumb lands on it. If the thumb is only scrolling past, put everything back
    let held = [REST, false];
    input.addEventListener('pointerdown', () => { held = [show ? REST : { ...want }, box.classList.contains('used')]; });
    input.addEventListener('pointercancel', () => { Object.assign(want, held[0]); box.classList.toggle('used', held[1]); say(); refresh(); });
    label.append(words, input);
    return { label, input };
  };
  let show = 0; // the short demonstration when it first appears
  const touched = () => { cancelAnimationFrame(show); show = 0; box.classList.add('used'); };
  const follow = () => { turnSlider.input.value = want.turn; tiltSlider.input.value = want.tilt; gapSlider.input.value = want.opening * 100; };
  const say = () => { // the same in words, for screen readers
    follow();
    const percent = Math.round(want.opening * 100);
    gapSlider.input.setAttribute('aria-valuetext', percent ? `${Math.abs(percent)}% ${percent > 0 ? 'wider' : 'narrower'}` : 'As built');
    turnSlider.input.setAttribute('aria-valuetext', `${Math.abs(Math.round(want.turn))}° ${want.turn < 0 ? 'left' : 'right'}`);
    tiltSlider.input.setAttribute('aria-valuetext', `${Math.round(want.tilt)}° down`);
  };
  const turnSlider = slider('Turn', LIMIT.turn, (value) => { want.turn = value; });
  const tiltSlider = slider('Tilt', LIMIT.tilt, (value) => { want.tilt = value; });
  const gapSlider = slider('Joint width', [-25, 25], (value) => { want.opening = value / 100; });
  const controls = document.createElement('div');
  controls.className = 'controls';
  controls.append(turnSlider.label, tiltSlider.label, gapSlider.label);
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = 'Drag to turn';
  hint.setAttribute('aria-hidden', 'true'); // the sliders called Turn and Tilt do the same job

  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D model of a sealed joint between two wall panels. A round foam rod sits inside the gap. In front of it, a bead of gold sealant fills the gap and is stuck to both panels.');
  let from = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    from = event.isPrimary ? { x: event.clientX, y: event.clientY } : null; // a second finger is zooming the page
    if (from) canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!from) return;
    if (!from.started) {
      if (event.pointerType !== 'mouse' && Math.abs(event.clientX - from.x) < Math.max(8, Math.abs(event.clientY - from.y))) return; // a thumb that is only scrolling past
      touched();
      Object.assign(from, { started: true, turn: want.turn, tilt: want.tilt });
    }
    const across = 150 / canvas.clientWidth; // a swipe right across it turns it by 150 degrees
    const hold = ([low, high], value) => Math.max(low, Math.min(high, value));
    want.turn = hold(LIMIT.turn, from.turn + (event.clientX - from.x) * across);
    want.tilt = hold(LIMIT.tilt, from.tilt + (event.clientY - from.y) * across * 0.7);
    say();
    refresh();
  });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { from = null; });

  // ---------- Put it in place of the flat drawing ----------
  const fit = () => {
    const sharp = Math.min(devicePixelRatio || 1, 2);
    const [w, h] = [canvas.clientWidth, canvas.clientHeight].map((size) => Math.max(1, Math.round(size * sharp)));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    draw();
  };
  canvas.addEventListener('webglcontextlost', () => { box.classList.remove('live'); for (const part of [canvas, controls, hint]) part.remove(); });
  box.append(canvas, hint, controls);
  box.classList.add('live');
  say();
  fit();
  new ResizeObserver(fit).observe(canvas);

  // On first sight it swings round, then opens and closes once. It is timed by the clock, so that it is over within five seconds
  // on any device. Not for people who ask for less movement
  if (!calm && 'IntersectionObserver' in window) {
    const START = { turn: -62, tilt: 20 };
    Object.assign(now, START);
    Object.assign(want, START);
    say();
    draw();
    const begin = () => {
      watcher.disconnect();
      if (box.classList.contains('used')) return;
      const began = performance.now();
      const between = (time, from, to) => { const at = calm ? 1 : Math.min(1, Math.max(0, (time - began - from) / (to - from))); return at * at * (3 - 2 * at); };
      const play = (time) => {
        watchSpeed(time);
        const swing = between(time, 0, 1500);
        for (const key of ['turn', 'tilt']) now[key] = want[key] = START[key] + (REST[key] - START[key]) * swing;
        const pull = between(time, 1000, 4300);
        now.opening = want.opening = pull < 1 ? 0.25 * Math.sin(pull * Math.PI * 2) : 0;
        follow();
        draw();
        if (pull < 1) show = requestAnimationFrame(play);
        else { show = before = 0; say(); }
      };
      show = requestAnimationFrame(play);
    };
    let stay;
    const watcher = new IntersectionObserver((entries) => {
      clearTimeout(stay);
      if (entries[entries.length - 1].isIntersecting) stay = setTimeout(begin, 200); // not if they are only passing it
    }, { threshold: 0.6 });
    watcher.observe(box);
  }
})();
