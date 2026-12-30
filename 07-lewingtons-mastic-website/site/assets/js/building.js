// The building at the top of the home page, given depth: it turns a little when the page opens, then as you move the mouse or scroll.
// It is still the photo. A small second picture says how near each part is (pale is near), and the near parts move further.
// site.js loads this file once the page is ready, so it never slows the page down. Without WebGL the photo simply stays still.
(() => {
  const picture = document.querySelector('.hero picture');
  const photo = picture?.querySelector('img');
  const canvas = document.createElement('canvas');
  const gl = photo && canvas.getContext('webgl', { antialias: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

  const shader = (type, text) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `
    attribute vec2 corner; uniform vec4 crop; varying vec2 spot;
    void main() { spot = crop.xy + (corner * vec2(.5, -.5) + .5) * crop.zw; gl_Position = vec4(corner, 0., 1.); }`));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform sampler2D photo, depth; uniform vec2 move, point; varying vec2 spot;
    void main() {
      vec2 rim = smoothstep(vec2(0.), vec2(.1), spot) * smoothstep(vec2(1.), vec2(.9), spot); // the rim stays put, so nothing is missing there
      vec2 push = move * rim.x * rim.y, from = spot;
      for (int i = 0; i < 7; i++) from = spot + push * (texture2D(depth, from).r - .6);
      vec2 a = point * .25, b = a * vec2(1., -1.); // four samples for each point, so it is as smooth as the photo itself
      gl_FragColor = (texture2D(photo, from + a) + texture2D(photo, from - a) + texture2D(photo, from + b) + texture2D(photo, from - b)) / 4.;
    }`));
  gl.linkProgram(program);
  let crop, move, point;
  const setUp = () => {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'corner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    [crop, move, point] = ['crop', 'move', 'point'].map((name) => gl.getUniformLocation(program, name));
    ['photo', 'depth'].forEach((name, place) => gl.uniform1i(gl.getUniformLocation(program, name), place));
  };

  const slots = [gl.createTexture(), gl.createTexture()];
  const load = (place, image) => {
    gl.activeTexture(gl.TEXTURE0 + place);
    gl.bindTexture(gl.TEXTURE_2D, slots[place]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    for (const [name, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  };

  let shown = ''; // the photo in use: turning a tablet can change it
  let ready = false;
  const want = [0, 0];
  const now = [0, 0];
  let waiting = 0;
  const draw = () => {
    // Show the same part of the photo as the page does (object-fit: cover, with its object-position)
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const sharp = Math.min(devicePixelRatio || 1, 2, Math.sqrt(6e6 / (w * h || 1)));
    const [W, H] = [Math.round(w * sharp), Math.round(h * sharp)];
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const size = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
    const part = [w / (photo.naturalWidth * size), h / (photo.naturalHeight * size)];
    const [x, y] = getComputedStyle(photo).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    gl.viewport(0, 0, W, H);
    gl.uniform4f(crop, (1 - part[0]) * x, (1 - part[1]) * y, part[0], part[1]);
    gl.uniform2f(point, part[0] / W, part[1] / H);
    gl.uniform2f(move, now[0], now[1]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  // Jerky movement is worse than none, and it would slow the whole page down. So if this device can't draw quickly enough,
  // fade back to the still photo for good
  let late = 0;
  let before = 0; // when the last picture was drawn, or 0 if it has been standing still since
  const keepsUp = (time) => {
    late = Math.max(0, late + (before && time - before > 42 ? 1 : -1));
    before = time;
    if (late < 8) return true;
    leave();
    canvas.classList.remove('on');
    setTimeout(() => canvas.remove(), 600);
    return false;
  };
  const leave = () => { ready = false; stop(); photo.removeEventListener('load', begin); };

  // Follow softly, a little behind the hand, at the same speed on every screen. Then stop: nothing runs while nothing moves
  const step = (time) => {
    waiting = 0;
    const passed = before ? Math.min(time - before, 250) : 16; // after a rest, start with one small step
    if (!ready || !keepsUp(time)) return;
    const part = 1 - Math.exp(-passed / 210);
    let moving = false;
    for (const i of [0, 1]) {
      const left = want[i] - now[i];
      if (Math.abs(left) < 0.00005) now[i] = want[i];
      else { now[i] += left * part; moving = true; }
    }
    draw();
    if (moving) refresh();
    else before = 0;
  };
  const refresh = () => { if (ready) waiting ||= requestAnimationFrame(step); };

  // The slow parts, unpacking the photo and getting the graphics chip ready, happen in the background, so the page never stutters
  const wait = (time) => new Promise((done) => { setTimeout(done, time); });
  const unpack = async (address) => createImageBitmap(await (await fetch(address)).blob());
  const quietly = gl.getExtension('KHR_parallel_shader_compile');
  const begin = async () => {
    const source = photo.currentSrc;
    if (!photo.complete || source === shown) return;
    shown = source;
    canvas.classList.remove('on'); // the last photo must not cover this one
    const both = await Promise.all([source, source.replace(/(-\d+\.webp|\.\w+)$/, '-depth.webp')].map(unpack)).catch(() => null);
    while (quietly && !gl.isContextLost() && !gl.getProgramParameter(program, quietly.COMPLETION_STATUS_KHR)) await wait(30);
    if (!both || source !== shown || !canvas.isConnected || !gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    if (Math.max(both[0].width, both[0].height) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return; // more than this chip can take
    if (!crop) setUp();
    both.forEach((image, place) => load(place, image));
    canvas.classList.add('on');
    if (!ready) open();
    ready = true;
    draw();
    refresh();
  };
  photo.addEventListener('load', begin);
  canvas.addEventListener('webglcontextlost', () => { leave(); canvas.remove(); });
  photo.after(canvas);
  begin();

  // One slow turn, timed by the clock so that it is over within five seconds on any device, unless the visitor is already moving it
  let turn = 0;
  const open = () => {
    if (scrollY > 80 || want[0]) return;
    const began = performance.now();
    const play = (time) => {
      if (!keepsUp(time)) return;
      const at = Math.min(1, Math.max(0, time - began) / 4200);
      const soft = at * at * (3 - 2 * at);
      now[0] = want[0] = 0.06 * Math.sin(soft * Math.PI * 2);
      now[1] = want[1] = 0.03 * Math.sin(soft * Math.PI);
      draw();
      if (at < 1) turn = requestAnimationFrame(play);
      else turn = before = 0;
    };
    turn = requestAnimationFrame(play);
  };
  const stop = () => { cancelAnimationFrame(turn); turn = 0; };

  if (mouse) {
    addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || scrollY > innerHeight) return;
      stop();
      want[0] = (event.clientX / innerWidth - 0.5) * 0.085;
      want[1] = (event.clientY / innerHeight - 0.5) * 0.05;
      refresh();
    }, { passive: true });
  } else {
    addEventListener('scroll', () => {
      if (scrollY > innerHeight * 1.5) return;
      stop();
      const past = Math.min(scrollY / innerHeight, 1);
      want[0] = past * 0.17;
      want[1] = past * 0.07;
      refresh();
    }, { passive: true });
  }
  new ResizeObserver(() => { if (ready) draw(); }).observe(canvas);
})();
