// The building at the top of the home page: a real 3D model, drawn live.
// Its shapes and the way light falls on them were worked out in Blender (see 3d/README.md);
// this file only draws them, from wherever the visitor has moved to.
(() => {
  'use strict';

  const COMMON = `#version 300 es
precision highp float;
const float FLOOR = 3.9, BASE = 4.6, TOP = 47.5, CROWN = 5.6, PANE = 1.2, BAY = 3.6;
const vec2 W0 = vec2(-56., -23.), WD = vec2(0.946882, 0.321582);
uniform vec3 uEye, uSun;
uniform float uNight, uSeal, uTime, uReach;
uniform vec4 uTorch;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
vec3 sky(vec3 d) {
  float h = max(d.y, 0.);
  // brightest low on the left, as after a sunset; the top is the page's own charcoal
  float side = .5 - .5 * d.x;
  vec3 low = mix(vec3(.330, .262, .180) * (.34 + 1.1 * side), vec3(.024, .027, .033) * (.5 + .8 * side), uNight);
  float k = pow(1. - min(h / .95, 1.), 4.4);
  vec3 c = vec3(.0070) + low * k;
  float a = d.x * 1.7 + d.z * .6;
  float w = sin(a * 2.3 + h * 13.) * .6 + sin(a * 5.1 - h * 29. + 1.) * .4;
  return c * (1. + .07 * w * smoothstep(.0, .15, h));
}
// the sky behind the visitor, which only the glass sees: paler and cooler
vec3 back(vec3 d) {
  float h = max(d.y, 0.);
  float a = atan(d.x, d.z);
  float cloud = sin(a * 3. + h * 9.) * .5 + sin(a * 7.3 - h * 17. + 2.) * .3 + sin(a * 15. + h * 31.) * .2;
  vec3 c = mix(vec3(.50, .575, .64), vec3(.070, .086, .105), smoothstep(.04, .85, h)) * (1. + .50 * cloud);
  return mix(c, vec3(.016, .019, .026) * (1. + .3 * cloud), uNight);
}
vec3 show(vec3 c) {
  c = mix(c, .24 + .76 * (1. - exp(-(c - .24) / .76)), step(.24, c));
  c = mix(c * 12.92, 1.055 * pow(max(c, .0031308), vec3(1. / 2.4)) - .055, step(.0031308, c));
  return c + (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 160.;
}`;

  const SKY_V = `#version 300 es
precision highp float;
uniform vec3 uRight, uUp, uFront;
uniform vec4 uLens;
out vec3 vDir;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.;
  vDir = uFront + uRight * (p.x + uLens.z) * uLens.x + uUp * (p.y + uLens.w) * uLens.y;
  gl_Position = vec4(p, .99999, 1.);
}`;
  const SKY_F = COMMON + `
in vec3 vDir; out vec4 outc;
void main() {
  vec3 d = normalize(vDir), c = sky(d);
  // long thin clouds that hold the last of the light
  vec2 q = vec2(d.x + d.z * .25, d.z - d.x * .1) / (d.y + .16) + vec2(uTime * .004, 0.);
  float n = noise(q * vec2(.9, 2.3)) * .5 + noise(q * vec2(2.1, 5.2) + 9.) * .3 + noise(q * vec2(4.7, 11.) + 3.) * .2;
  float k = smoothstep(.44, .88, n) * smoothstep(.02, .16, d.y) * (1. - smoothstep(.30, 1., d.y));
  c += mix(vec3(.074, .058, .040) * (.55 - .75 * d.x), vec3(.0125, .0145, .019), uNight) * k;
  outc = vec4(show(c), 1.);
}`;

  const VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNrm;
layout(location = 2) in float aKind;
layout(location = 3) in vec2 aUv;
layout(location = 4) in vec2 aMisc;
uniform mat4 uView;
out vec3 vP; flat out vec3 vN; flat out float vKind; flat out float vBay; out vec2 vUv; out float vFoot;
void main() {
  vP = aPos / 512.; vN = aNrm; vKind = aKind; vUv = aUv; vFoot = aMisc.x / 255.; vBay = aMisc.y;
  gl_Position = uView * vec4(vP, 1.);
}`;

  const FRAG = COMMON + `
uniform sampler2D uLight;
in vec3 vP; flat in vec3 vN; flat in float vKind; flat in float vBay; in vec2 vUv; in float vFoot;
out vec4 outc;

const vec3 SUN = vec3(1.30, .87, .40), GOLD = vec3(1., .60, .15);

// how much of a pixel (w wide) a line of half width h covers, at distance d from its middle
float line(float d, float h, float w) { return clamp(.5 + (h - d) / w, 0., 1.) * min(1., 2. * h / w); }

vec3 bronze(vec3 V, vec3 N, float face, float dist) {
  vec3 light = texture(uLight, vUv).rgb; light *= light;
  float day = 1. - uNight;
  float fy = mod(vP.y - BASE, FLOOR), row = floor((vP.y - BASE) / FLOOR);
  float tone = hash(vec2(vBay + 31. * face, row + step(0., N.x) * 57.));
  vec3 base = vec3(.40, .285, .150) * (.84 + .20 * tone);
  // each sheet of metal sits at a very slightly different angle, and is a little curved
  vec3 T = normalize(cross(vec3(0., 1., 0.), N) + 1e-5);
  vec3 n = normalize(N + (vec3(hash(vec2(row, vBay)), hash(vec2(vBay, row + 9.)), tone) - .5) * .05 + T * (vFoot - .5) * .55);
  vec3 R = reflect(-V, n), H = normalize(V + uSun);
  float lit = light.r;
  vec3 c = base * SUN * lit * (1.02 + .34 * vFoot) * day;
  // shade: the pale evening sky from the left and above, strongest where a sheet leans towards it
  float lean = max(dot(n, normalize(vec3(-.60, .55, .58))), 0.), open_ = .20 + 1.02 * lean * lean + 2.2 * max(n.y, 0.) - 1.3 * max(-n.y, 0.);
  open_ = max(open_, .16);
  c += base * light.g * open_ * mix(vec3(.142, .137, .137), vec3(.034, .033, .034), uNight);
  c += base * light.b * vec3(1., .72, .38) * (.05 + 1.05 * uNight) * .85;
  // satin sheen: the sun, and the bright low sky
  float s = pow(max(dot(n, H), 0.), 60.);
  c += SUN * vec3(1., .74, .40) * s * .75 * day * min(1., lit * 2.2);
  // what the metal mirrors: bright low in the west, darker above and to the right, nearly black towards the ground
  float west = 1. - smoothstep(-.45, .85, R.x);
  vec3 seen = mix(vec3(.016, .012, .007), vec3(1.70, 1.19, .64) * mix(.05, 1., west * west), smoothstep(-.22, .10, R.y)) * mix(1., .26, smoothstep(.08, .75, R.y)) * mix(1., .16, uNight);
  c += seen * vec3(.95, .74, .46) * (.25 + .75 * light.g) * (.34 + .66 * pow(1. - max(dot(n, V), 0.), 4.));
  // the joints between the sheets, one at every floor
  float w = fwidth(vP.y) * 1.1;
  float d = min(fy, FLOOR - fy);
  c *= 1. - .82 * line(d, .022, w);
  // the folded edge catches a little light
  c += vec3(.42, .29, .14) * smoothstep(.965, 1., vFoot) * light.g * mix(1., .30, uNight);
  // light from the sealed joints behind
  float t = exp(-dot(vP - uTorch.xyz, vP - uTorch.xyz) / (2. * uReach * uReach)) * uTorch.w;
  c += base * GOLD * light.b * (t * .55 + smoothstep(0., 1., uSeal) * .30);
  return c;
}

vec3 crown(vec3 V, vec3 N, float u, float dist) {
  float y = vP.y - TOP;
  const float RW = .36, CW = .78;
  float r = floor(y / RW), cy = fract(y / RW) - .5, x = u / CW + r * .36 + cy * .62, cx = fract(x);
  float w = max(fwidth(y) / RW, fwidth(u) / CW);
  vec3 T = normalize(cross(vec3(0., 1., 0.), N));
  float turn = cos((cx - .30) * 6.2832); turn = turn * (1.35 - .35 * turn * turn);
  vec3 n = normalize(N * .75 + T * turn * 1.05 + vec3(0., .30 * sin(cx * 6.2832) - cy * .9, 0.));
  float sun = max(dot(n, uSun), 0.), flat_ = max(dot(N, uSun), 0.) * .5 + .24 * step(.2, uSun.x * N.x + uSun.z * N.z);
  float hole = smoothstep(-w - .03, w + .03, .36 * pow(max(-turn, 0.), 1.5) + .02 - abs(cy) * .55);
  float far = smoothstep(.34, .95, w);
  sun = mix(sun, flat_, far); hole = mix(hole, .34, far);
  vec3 base = vec3(.42, .315, .195) * (.80 + .40 * hash(vec2(floor(x), r)));
  vec3 c = base * (SUN * sun * 1.5 * (1. - uNight) + mix(vec3(.150, .146, .144), vec3(.036, .036, .038), uNight) * (1. + .5 * turn * (1. - far)));
  c += SUN * pow(max(dot(n, normalize(V + uSun)), 0.), 24.) * .55 * (1. - uNight) * (1. - far) * step(.15, sun);
  c *= (1. - .88 * hole) * mix(1., 1. - .5 * smoothstep(.34, .5, abs(cy)), 1. - far);
  return c + base * GOLD * uNight * .10 * (1. - smoothstep(0., 3.5, y));
}

vec3 solid(vec3 V, vec3 N) {
  vec3 c = vec3(.060, .050, .038) * (SUN * max(dot(N, uSun), 0.) * 1.3 * (1. - uNight) + mix(vec3(.30, .27, .23), vec3(.05, .055, .07), uNight));
  vec3 R = reflect(-V, N);
  return c + sky(normalize(vec3(R.x, abs(R.y), R.z))) * (.05 + .5 * pow(1. - max(dot(N, V), 0.), 4.));
}

// a room behind the glass: the ray goes on inside an empty box, so it looks right from any angle
vec3 room(vec2 cell, vec3 o, vec3 v, float pick, float dist, float px) {
  vec3 size = vec3(BAY, 3.55, 6.);
  vec3 warm = mix(vec3(1., .56, .21), vec3(1., .72, .40), step(.68, pick));
  if (o.y > size.y) return vec3(.30) * warm;         // the glass goes on a little above the ceiling, and shows its edge there
  vec3 t3 = (step(0., v) * size - o) / v;
  float t = min(t3.x, min(t3.y, t3.z));
  vec3 q = o + v * t;
  vec3 c;
  float up = q.y / size.y;
  if (t == t3.z) {                                   // the far wall, with dark furniture against it
    float h = .55 + 1.1 * hash(cell + floor(q.x / .9) + 5.);
    c = vec3(.42) * (.18 + .95 * up * up) * (1. - .7 * step(q.y, h));
    c *= 1. - .5 * step(abs(fract(q.x / 1.8) - .5), .012);
  } else if (t == t3.y) {
    if (v.y > 0.) {                                  // the ceiling and its lights, with soft edges as far away as they are
      vec2 w = px * (dist + t) * (1. + abs(v.zx) / v.y);
      float s = line(abs(fract(q.z / 1.9) - .5) * 1.9, .17, w.x) * clamp(.5 + (min(q.x, BAY - q.x) - .35) / w.y, 0., 1.);
      c = vec3(.30) + s * 5.;
    }
    else c = vec3(.07);
  } else c = vec3(.36) * (.16 + .9 * up * up);
  return c * warm / (1. + .03 * q.z * q.z);
}

vec3 glass(vec3 V, vec3 N, vec3 U, float face, float u, float dist, float px) {
  vec3 light = texture(uLight, vUv).rgb; light *= light;
  float day = 1. - uNight, y = vP.y - BASE;
  float fl = floor(y / FLOOR), fy = y - fl * FLOOR, iu = floor(u / PANE), fu = u - iu * PANE;
  float sill = step(fy, .95);
  vec2 id = vec2(iu + 101. * face, fl * 2. + sill);
  float h1 = hash(id), h2 = hash(id + 7.3);
  vec3 n = normalize(N + U * (h1 - .5) * .05 + vec3(0., (h2 - .5) * .06, 0.));
  vec3 R = reflect(-V, n);
  float F = mix(.46, .34, uNight) + .54 * pow(1. - max(dot(n, V), 0.), 5.);
  vec3 mirror = back(normalize(vec3(R.x, abs(R.y), R.z))) * mix(.55, 1., smoothstep(.0, .30, abs(R.y)));   // the sky in the glass, darker low down
  vec3 c = mirror * F * (.20 + .90 * light.g) * (.40 + 1.05 * h1 * h1 + .30 * h2) * mix(1., .55, sill * day);
  // the room behind, one to a bay
  vec2 cell = vec2(floor(u / BAY), fl);
  vec3 v = vec3(-dot(V, U), -V.y, dot(V, N));
  float pick = hash(cell + 17. * face + 3.), whole = hash(vec2(fl + 5., face + 1.));
  float on = smoothstep(-.05, .05, .07 + uNight * .80 - mix(pick, whole, .35));
  if (sill < .5) {
    vec3 in_ = room(cell + 40. * face, vec3(u - cell.x * BAY, fy, 0.), v, pick, dist, px) * on * mix(.7, 1.65, uNight);
    // some blinds are part of the way down
    float blind = 3.9 - 2.4 * max(0., hash(id + 21.) - .55) / .45;
    in_ = mix(in_, vec3(.40, .235, .10) * on * mix(.5, .9, uNight), smoothstep(-.02, .02, fy - blind) * .85);
    c += in_ * (1. - F) + vec3(.004, .0042, .0045);
  } else c += vec3(.011, .0105, .010) * (.4 + light.g);
  c += vec3(.05, .05, .055) * SUN * light.r * .22 * day;
  // black frames
  float wu = fwidth(u) * 1.15, wy = fwidth(y) * 1.15;
  float du = min(fu, PANE - fu), dy = min(min(fy, FLOOR - fy), abs(fy - .95));
  float frame = max(line(du, .045, wu), line(dy, .05, wy));
  vec3 metal = vec3(.020, .0185, .017) * (SUN * light.r * 1.4 * day + mix(vec3(.5), vec3(.12), uNight) * light.g) + vec3(.002);
  c = mix(c, metal, frame);
  // the sealed joints, in gold: they run up the uprights and along the floors
  float g = uSeal * 1.7;
  float iv = floor(u / PANE + .5), ih = fl * 2. + step(.475, fy) + step(2.4, fy);
  float riseTo = TOP * clamp(g - .7 * hash(vec2(iv, face + 11.)), 0., 1.);
  float runTo = 60. * clamp(g - .2 - .5 * hash(vec2(ih, face + 23.)), 0., 1.);
  float t = exp(-dot(vP - uTorch.xyz, vP - uTorch.xyz) / (2. * uReach * uReach)) * uTorch.w;
  float along = face > 1.5 ? 56. - u : u;
  float gv = max(smoothstep(0., .5, riseTo - vP.y), t), gh = max(smoothstep(0., .5, runTo - along), t);
  float head = exp(-abs(riseTo - vP.y) * 1.4) * step(.001, uSeal) * step(riseTo, TOP - .1) * step(vP.y, riseTo + .05);
  float hv = max(.014, wu * .55), hh = max(.014, wy * .55);
  float lv = line(du, hv, wu), lh = line(dy, hh, wy);
  float near = clamp(26. / dist, .35, 1.);
  c += GOLD * (lv * (gv + 2.5 * head) + lh * gh) * 1.25 * near;
  c += GOLD * (exp(-du * 9.) * (gv + 2. * head) + exp(-dy * 9.) * gh) * .11 * near;
  return c;
}

void main() {
  vec3 V = uEye - vP; float dist = length(V); V /= dist;
  float px = length(dFdx(V));                                    // how much of the view one pixel takes in
  vec3 N = normalize(vN);
  float kind = mod(vKind, 8.), face = floor(vKind / 8.);
  vec3 U = face < .5 ? vec3(1., 0., 0.) : face < 1.5 ? vec3(0., 0., -1.) : vec3(WD.x, 0., WD.y);
  float u = face < .5 ? vP.x : face < 1.5 ? -vP.z : dot(vP.xz - W0, WD);
  vec3 c = kind < .5 ? glass(V, N, U, face, u, dist, px) : kind < 1.5 ? bronze(V, N, face, dist) : kind < 2.5 ? crown(V, N, u, dist) : solid(V, N);
  // a little haze with distance
  float haze = 1. - exp(-max(dist - 45., 0.) * .0052);
  c = mix(c, sky(normalize(vec3(-V.x, .05, -V.z))) * .8, haze);
  outc = vec4(show(c), 1.);
}`;

  const mix = (a, b, t) => a + (b - a) * t;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

  // The still pictures, which are this model's own first frame: how much of the view they take in (as tangents) and their size
  const STILL = {
    wide: { hx: .6423, hy: .4496, cx: -.0193, cy: .2732 },         // 2400 x 1680
    tall: { hx: .2557, hy: .3856, cx: .0767, cy: .3237 },          // 1260 x 1900
  };
  // where the camera stands along the way: eye, what it looks at, half height of the view, and its middle
  const PATHS = {
    wide: [
      [[-17, 23, 47], [-8, 33, 0], .364, -.019, .335],
      [[-13, 28, 33], [4, 35, 0], .384, 0, .085],
      [[-5, 31, 13], [9, 33, 0], .424, .06, 0],
      [[1.2, 32, 9.6], [13.5, 35, 0], .445, .22, 0],
    ],
    tall: [
      [[-15, 22, 47], [-3, 33, 0], .488, .077, .478],
      [[-12, 22, 34], [7, 28, 0], .488, 0, .15],
      [[-4, 29, 15], [8, 31, 0], .532, 0, 0],
      [[1.5, 32, 11], [11, 35, 0], .577, 0, 0],
    ],
  };
  // a smooth way through the points
  const along = (keys, p) => {
    const n = keys.length - 1, x = Math.min(Math.max(p, 0), 1) * n, i = Math.min(Math.floor(x), n - 1), t = x - i;
    const at = j => keys[Math.min(Math.max(j, 0), n)].flat();
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return b.map((v, k) => .5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t * t * t));
  };

  const program = (gl, v, f) => {
    const p = gl.createProgram();
    for (const [kind, code] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(kind);
      gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s);
      p['s' + kind] = s;
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(p['s' + gl.VERTEX_SHADER]) + gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]) + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  };

  window.lmlTower = async (canvas, base, options = {}) => {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!options.keep });
    if (!gl) throw new Error('no WebGL 2');
    const [shapes, light] = await Promise.all([
      fetch(base + 'tower.bin').then(r => r.arrayBuffer()),
      new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = base + 'light.webp'; }),
    ]);
    const body = program(gl, VERT, FRAG), air = program(gl, SKY_V, SKY_F);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, shapes, gl.STATIC_DRAW);
    const quads = shapes.byteLength / 64;
    [[3, gl.SHORT, false, 0], [3, gl.BYTE, true, 6], [1, gl.UNSIGNED_BYTE, false, 9], [2, gl.UNSIGNED_SHORT, true, 10], [2, gl.UNSIGNED_BYTE, false, 14]].forEach(([n, type, norm, at], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, type, norm, 16, at);
    });
    const index = new Uint16Array(quads * 6);
    for (let q = 0; q < quads; q++) index.set([0, 1, 2, 0, 2, 3].map(v => v + q * 4), q * 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    const none = gl.createVertexArray();
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, light);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    const cam = {};
    // first: the view (half height, middle) that shows the same as the still picture; tall: which way through to take;
    // camera: any other place, for the night picture on the other pages (3d/stills.mjs)
    const place = ({ p = 0, yaw = 0, rise = 0, tall = canvas.width < canvas.height * .95, first, camera }) => {
      const w = canvas.width, h = canvas.height, aspect = w / h, path = tall ? PATHS.tall : PATHS.wide;
      const [ex, ey, ez, lx, ly, lz, ty, mx, my] = camera || along(first ? [[path[0][0], path[0][1], ...first], ...path.slice(1)] : path, p);
      // turn about what is being looked at
      const c = Math.cos(yaw), s = Math.sin(yaw), dx = ex - lx, dz = ez - lz;
      const eye = [lx + dx * c + dz * s, ey + rise, lz - dx * s + dz * c], look = [lx, ly, lz];
      const front = unit(sub(look, eye)), right = unit(cross(front, [0, 1, 0])), up = cross(right, front);
      const tx = ty * aspect, sx = mx / tx, sy = my / ty, near = .3, far = 260;
      const A = -(far + near) / (far - near), B = -2 * far * near / (far - near);
      const e = [-dot(right, eye), -dot(up, eye), dot(front, eye)];
      // projection (with the picture shifted by sx, sy) times view
      const m = new Float32Array(16);
      for (let k = 0; k < 4; k++) {
        const r = k < 3 ? right[k] : e[0], q = k < 3 ? up[k] : e[1], f = k < 3 ? -front[k] : e[2];
        m[k * 4] = r / tx + f * sx; m[k * 4 + 1] = q / ty + f * sy; m[k * 4 + 2] = A * f + (k === 3 ? B : 0); m[k * 4 + 3] = -f;
      }
      Object.assign(cam, { eye, front, right, up, tx, ty, sx, sy, m });
    };
    // the spot on the building under a point of the screen (-1 to 1), or null
    const under = (x, y) => {
      if (!cam.eye) return null; // nothing has been drawn yet
      const d = [0, 1, 2].map(k => cam.front[k] + cam.right[k] * (x + cam.sx) * cam.tx + cam.up[k] * (y + cam.sy) * cam.ty);
      let best = null, near = 1e9;
      const hit = (t, ok) => { const q = cam.eye.map((v, k) => v + d[k] * t); if (t > 0 && t < near && ok(q)) { near = t; best = q; } };
      hit(-cam.eye[2] / d[2], q => q[0] > -2 && q[0] < 48 && q[1] < 50);
      hit(-cam.eye[0] / d[0], q => q[2] < 2 && q[2] > -30 && q[1] < 50);
      const n = [-0.321582, 0, 0.946882], a = [-56, 0, -23];
      hit(-dot(sub(cam.eye, a), n) / dot(d, n), q => q[0] < -2 && q[0] > -56 && q[1] < 41);
      return best;
    };

    const sun = unit([.80, .28, .50]);
    const draw = state => {
      place(state);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const { night = 0, seal = 0, torch = [0, -99, 0], glow = 0, reach = 4, time = 0 } = state;
      const shared = u => {
        gl.uniform1f(u.uNight, night); gl.uniform1f(u.uTime, time); gl.uniform3fv(u.uEye, cam.eye);
        gl.uniform1f(u.uSeal, seal); gl.uniform3fv(u.uSun, sun); gl.uniform4f(u.uTorch, ...torch, glow); gl.uniform1f(u.uReach, reach);
      };
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(body.p); shared(body.u);
      gl.uniformMatrix4fv(body.u.uView, false, cam.m);
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
      gl.useProgram(air.p); shared(air.u);
      gl.uniform3fv(air.u.uRight, cam.right); gl.uniform3fv(air.u.uUp, cam.up); gl.uniform3fv(air.u.uFront, cam.front);
      gl.uniform4f(air.u.uLens, cam.tx, cam.ty, cam.sx, cam.sy);
      gl.bindVertexArray(none);
      gl.depthFunc(gl.LEQUAL);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthFunc(gl.LESS);
    };
    return { gl, draw, under, STILL };
  };
})();
