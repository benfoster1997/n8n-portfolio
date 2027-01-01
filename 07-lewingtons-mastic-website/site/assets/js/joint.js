// The joint on the home page, as a live 3D model: a real one, between two kinds of brick.
// The bricks are cut from a photo of that wall (see 3d/README.md). Sizes are in millimetres:
// x runs to the right from the middle of the joint, y up, z out of the wall towards the visitor.
(() => {
  'use strict';

  const COMMON = `#version 300 es
precision highp float;
const float A = 150., W = 512., H = 300., DEEP = 102.;
uniform mat4 uView;
uniform vec3 uEye, uLamp, uTip, uAxis, uSeal;
uniform float uLine, uJ, uCut, uRod, uBead, uTool, uGun, uThin, uPool, uScan;
uniform sampler2D uBricks, uRelief;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
// the pictures are dense next to the joint and looser away from it
vec2 spot(float side, float a, float y) {
  float u = clamp(log(1. + max(a, 0.) / A) / log(1. + W / A), .001, .998) * .5;
  return vec2(side < 0. ? u : .5 + u, .5 - .5 * sign(y) * log(1. + abs(y) / A) / log(1. + H / A));
}
float high(float side, float a, float y) { return textureLod(uRelief, spot(side, a, y), 0.).r; }
float half_(float side, float y) { return uJ + (.82 - high(side, 0., y)) * 2.4; }                     // from the middle of the joint to the brick
// ---- the sealant and the foam rod: their shape across the joint (s from -1 to 1)
float rodR() { return 156. / uJ; }
float rodZ() { return -13. - rodR(); }                                                                  // so that the sealant is about half as deep as the joint is wide
float hang(float k) { return rodZ() + 118. * k * k / (1. + k * .9); }                                   // how far out it hangs, k * 95 mm further down
float lean(float k) { return k <= 0. ? 0. : 118. / 95. * (2. * k + .9 * k * k) / pow(1. + k * .9, 2.); }
float front(float s, float y) {
  float round_ = 1. - s * s;
  float raw = 1.1 + 2.0 * sqrt(max(round_, 0.)) + .34 * sin(y * .55 + sin(y * .13) * 2.) * round_ + .5 * (noise(vec2(y * .16, s * 1.5)) - .5);
  float slim = clamp((uJ - 10.) / 10., -.4, .4);
  float tooled = -.7 - (2.3 + 5.5 * slim) * round_;
  return mix(tooled, raw, smoothstep(-3., 5., uTool - y));
}
float back(float s) { return max(rodZ() + rodR() * sqrt(max(1. - s * s, 0.)), -24.); }
// ---- light
// what the two edges of the joint let through to a point inside it
float slot(vec3 p) {
  if (p.z > -.3) return 1.;
  float x = p.x - p.z * uLamp.x / uLamp.z, soft = .7 + .10 * -p.z;
  return smoothstep(-soft, soft, uJ - abs(x));
}
float open_(vec3 p) { float d = max(-p.z, 0.); return uJ / sqrt(uJ * uJ + d * d * 1.3); }
// the shadow of the gun or the tool: a rounded rod standing on uTip
float shade(vec3 p) {
  if (uGun <= 0.) return 1.;
  vec3 w = p - uTip; float b = dot(uLamp, uAxis), d = dot(uLamp, w), e = dot(uAxis, w), k = 1. - b * b;
  float t = max((b * e - d) / k, 0.), s = clamp(e + b * t, 0., 460.);
  t = max(dot(uTip + uAxis * s - p, uLamp), 0.);
  float r = uThin > .5 ? mix(1., 7., min(s / 12., 1.)) : s < 62. ? mix(3.2, 9., s / 62.) : mix(9., 25., smoothstep(62., 74., s)), gap = length(p + uLamp * t - uTip - uAxis * s) - r;
  return mix(1., smoothstep(-1., 1.5 + t * .16, gap), uGun * smoothstep(0., 4., t));
}
// the shadow of the rod on the bricks, while it hangs out of the joint
float rope(vec3 p) {
  float t = -p.x / uLamp.x, k = (uRod - p.y - uLamp.y * t) / 95.;
  if (uRod > 320. || t <= 0. || k <= 0.) return 1.;
  float gap = abs(p.z + uLamp.z * t - hang(k)) / sqrt(1. + lean(k) * lean(k)) - 12.5, blur = 1. + t * .09;
  return mix(1., smoothstep(-blur, blur, gap), .92 * smoothstep(0., 9., p.x - uJ));
}
vec3 WARM = vec3(1., .86, .66);
vec3 soft(vec3 r) { return mix(vec3(.05, .047, .043), vec3(.62, .58, .52), smoothstep(-.1, .95, r.y)) + vec3(1., .86, .66) * 1.7 * pow(max(dot(r, uLamp), 0.), 18.); }`;

  const LAST = `
vec3 finish(vec3 c, vec3 p) {
  // a pool of light on a dark wall, fading into the colour of the page
  float d = length(vec2(p.x * .82, p.y)) / uPool;
  c = mix(vec3(.0070), c, exp(-d * d * .95));
  c = mix(c, .24 + .76 * (1. - exp(-(c - .24) / .76)), step(.24, c));
  c = mix(c * 12.92, 1.055 * pow(max(c, .0031308), vec3(1. / 2.4)) - .055, step(.0031308, c));
  return c + (hash(gl_FragCoord.xy) - .5) / 170.;
}`;

  const WALL_V = COMMON + `
layout(location = 0) in vec3 aAt;       // along, up, part: 0 the face, 1 the side in the joint
uniform float uSide;
out vec3 vP; out vec2 vS; flat out float vPart;
void main() {
  float y = aAt.y, a = aAt.x, h0 = high(uSide, 0., y);
  vPart = aAt.z;
  vec3 p;
  if (aAt.z < .5) {
    float h = high(uSide, a, y);
    p = vec3(uSide * (uJ + a + (.82 - h) * 2.4 * exp(-a / 3.)), y, (h - .82) * 5. - 1.3 * exp(-a / 1.1));
  } else {
    float h = high(uSide, a, y);
    p = vec3(uSide * (uJ + (.82 - mix(h0, h, smoothstep(0., 3., a))) * 2.4), y, (h0 - .82) * 5. - 1.3 - a);
  }
  vP = p; vS = vec2(a, y);
  gl_Position = uView * vec4(p, 1.);
}`;
  const WALL_F = COMMON + LAST + `
uniform float uSide;
in vec3 vP; in vec2 vS; flat in float vPart; out vec4 outc;
void main() {
  if (vP.y > uCut) discard;
  float a = vS.x, y = vS.y, e = .55;
  float h = high(uSide, a, y);
  float dx = (high(uSide, a + e, y) - high(uSide, max(a - e, 0.), y)) / (2. * e) * 5., dy = (high(uSide, a, y + e) - high(uSide, a, y - e)) / (2. * e) * 5.;
  float grain = noise(vP.xy * 3.1 + vP.z * 2.) - .5, gy = noise(vP.yx * 3.3 + 40. + vP.z) - .5;
  dx += grain * .30; dy += gy * .30;
  vec3 N = vPart < .5 ? normalize(vec3(-uSide * dx, -dy, 1.)) : normalize(vec3(-uSide, -dy * .8, dx * .8));
  if (vPart < .5) N = normalize(N + vec3(-uSide * .9 * exp(-a / 1.3), 0., 0.));
  vec3 base = pow(texture(uBricks, spot(uSide, vPart < .5 ? a + 3. : 34. + a, y)).rgb, vec3(2.2));
  base *= 1. + .22 * grain;
  float see = max(dot(N, uLamp), 0.), dark = 1.;
  if (vPart < .5) {
    // do the bricks beside this point stand in its light?
    vec2 way = vec2(uLamp.x * uSide, uLamp.y) / uLamp.z;
    for (int i = 1; i < 9; i++) {
      float up = float(i) * float(i) * .085;
      float over = (high(uSide, a + way.x * up, y + way.y * up) - h) * 5. - up;
      dark = min(dark, 1. - smoothstep(-.05, .5, over));
    }
  }
  float inside = vPart < .5 ? 1. : slot(vP);
  float ao = vPart < .5 ? mix(.42, 1., smoothstep(.08, .74, h)) * (1. - .35 * exp(-a / 5.)) : open_(vP) * .8;
  vec3 c = base * (WARM * see * dark * inside * shade(vP) * rope(vP) * 2.5 + vec3(.200, .205, .215) * ao * (.75 + .25 * N.y));
  c += vec3(1., .60, .15) * uLine * (1. - smoothstep(0., 2.4, uCut - vP.y)) * 1.6;
  // the clean faces of the joint, picked out in gold as they are named
  float edge = vPart < .5 ? exp(-a / 1.6) * .9 : (1. - smoothstep(11., 17., a)) * .55;
  c += vec3(1., .60, .15) * edge * uScan * smoothstep(0., 60., 330. * uScan * 1.4 - abs(y) * .6);
  outc = vec4(finish(c, vP), 1.);
}`;

  // the cut through the wall, seen from above
  const CAP_V = COMMON + `
layout(location = 0) in vec3 aAt;
out vec3 vP;
void main() { vP = vec3(aAt.x, uCut, aAt.y); gl_Position = uView * vec4(vP, 1.); }`;
  const CAP_F = COMMON + LAST + `
in vec3 vP; out vec4 outc;
void main() {
  float side = sign(vP.x), ax = abs(vP.x), z = vP.z, a = ax - uJ, s = clamp(ax / uJ, 0., 1.);
  vec3 c; float w = fwidth(vP.x) + fwidth(vP.z);
  float see = max(uLamp.y, 0.) * 1.0 + .14;
  if (a > 0.) {
    float h = high(side, a, uCut);
    if (z > (h - .82) * 5. + .3 - .5 * exp(-a / 1.2) || z < -DEEP) discard;
    vec3 b = pow(texture(uBricks, spot(side, a, 37.5 + (mod(z * .6 + 200., 50.) - 25.))).rgb, vec3(2.2));
    vec3 mean = side < 0. ? vec3(.36, .105, .052) : vec3(.60, .40, .21);
    if (h < .45) mean = side < 0. ? vec3(.30, .28, .26) : vec3(.60, .59, .56);
    float g = noise(vP.xz * 1.1) * .5 + noise(vP.xz * 3.7) * .5, grain = noise(vP.xz * 2.4 + 31.), pore = noise(vP.xz * 1.35 + 7.);
    c = mix(mean, b, .22) * (.60 + .62 * g);
    c = mix(c, mean * 1.75 + .03, smoothstep(.80, .90, grain) * .6);               // pale grains
    c *= 1. - .62 * (1. - smoothstep(.06, .17, pore)) - .10 * step(.93, fract(vP.x * .31 + vP.z * .17));  // pores, saw marks
    c *= (WARM * see * 1.9 + .16) * mix(.62, 1., smoothstep(0., 1.6, a)) * mix(.80, 1., smoothstep(0., 9., -z));
  } else {
    float zc = rodZ(), rb = rodR(), e = length(vec2(vP.x / uJ, (z - zc) / rb));
    if (e < 1.) {
      float g = noise(vP.xz * 2.3) * .6 + noise(vP.xz * 6.) * .4;
      c = vec3(.30, .30, .32) * (.50 + .62 * g) * (WARM * see * 1.75 + .16) * (1. - .55 * smoothstep(.90, 1., e));
    } else {
      if (z > front(vP.x / uJ, uCut) || z < back(s)) discard;
      c = uSeal * (WARM * see * 2.3 + .20);
      float rim = min(front(vP.x / uJ, uCut) - z, z - back(s));
      c *= 1.12 - .35 * (1. - smoothstep(0., 1.2, rim));
    }
  }
  outc = vec4(finish(c, vP), 1.);
}`;

  const ROD_V = COMMON + `
layout(location = 0) in vec3 aAt;       // round, along, -
out vec3 vP; out vec3 vN; out vec2 vS;
vec3 at(float ang, float y) {
  float out_ = max(uRod - y, 0.), k = out_ / 95.;                       // below uRod it still hangs out of the joint
  float free = smoothstep(0., .55, k);
  float rx = mix(uJ - .15, 12.5, free), rz = mix(rodR(), 12.5, free);
  float z = hang(k), x = 7. * free * sin(k * 1.3);
  vec2 n = normalize(vec2(1., lean(k)));
  return vec3(x + cos(ang) * rx, y + sin(ang) * rz * n.y, z + sin(ang) * rz * n.x);
}
void main() {
  float ang = aAt.x * 6.283185, y = aAt.y;
  vP = at(ang, y);
  vN = normalize(cross(at(ang, y + 1.) - vP, at(ang + .05, y) - vP));
  vS = vec2(aAt.x, y);
  gl_Position = uView * vec4(vP, 1.);
}`;
  const ROD_F = COMMON + LAST + `
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 outc;
void main() {
  if (vP.y > uCut && vP.z < 3.) discard;
  float g = noise(vec2(vS.x * 170., vS.y * 2.1)) * .5 + noise(vec2(vS.x * 340., vS.y * 4.2)) * .5;   // the fine cells of the foam
  vec3 N = normalize(normalize(vN) + (g - .5) * .22);
  vec3 V = normalize(uEye - vP);
  vec3 base = vec3(.195, .195, .208) * (.84 + .32 * g);
  float in_ = 1. - smoothstep(-2., 4., vP.z);
  vec3 c = base * (WARM * max(dot(N, uLamp), 0.) * mix(1., max(slot(vP), .3), in_) * shade(vP) * 2.4 + vec3(.150, .150, .155) * mix(1., open_(vP) * 2.6, in_) * (.7 + .3 * N.y));
  c += soft(reflect(-V, N)) * (.02 + .10 * pow(1. - max(dot(N, V), 0.), 4.)) * mix(1., .3, in_);
  outc = vec4(finish(c, vP), 1.);
}`;

  const BEAD_V = COMMON + `
layout(location = 0) in vec3 aAt;       // across, along, -
out vec3 vP; out vec3 vN; out float vWet; out float vS;
// its edges go down a little to the mortar where that lies deeper
float dip(float side, float y) { float d = 0.; for (float i = -2.; i < 3.; i++) d += min(high(side, 0., y + i * 3.2) - .82, 0.); return d * .7; }
vec3 at(float s, float y) {
  float yy = max(y, uBead), t = clamp((yy - uBead) / 9., 0., 1.), w = sqrt(max(1. - (1. - t) * (1. - t), 0.));
  float side = s < 0. ? -1. : 1., c = clamp(s, -1., 1.);
  float z = front(c, yy) + dip(side, yy) * smoothstep(.6, 1., abs(c));
  return vec3(c * (half_(side, yy) + .2) * mix(.25, 1., w), yy, abs(s) > 1.05 ? -14. : mix(-7., z, w));  // the last points stand inside the joint
}
void main() {
  vP = at(aAt.x, aAt.y);
  vec3 a = at(aAt.x + .03, aAt.y) - at(aAt.x - .03, aAt.y), b = at(aAt.x, aAt.y + .7) - at(aAt.x, aAt.y - .7);
  vN = cross(a, b);
  vWet = smoothstep(-3., 5., uTool - vP.y); vS = aAt.x;
  gl_Position = uView * vec4(vP, 1.);
}`;
  const BEAD_F = COMMON + LAST + `
in vec3 vP; in vec3 vN; in float vWet; in float vS; out vec4 outc;
void main() {
  if (vP.y > uCut) discard;
  vec3 N = normalize(vN + vec3(0., 0., 1e-5)), V = normalize(uEye - vP);
  // fine lines left by the tool
  N = normalize(N + vec3((noise(vec2(vP.x * 5., vP.y * .05)) - .5) * .10, 0., 0.) * (1. - vWet));
  float F = .045 + .955 * pow(1. - max(dot(N, V), 0.), 5.);
  float see = max(dot(N, uLamp), 0.), sh = shade(vP) * mix(1., slot(vP), .6);
  float rim = 1. - .45 * exp((abs(vS) - 1.) * uJ / mix(1.5, .8, vWet));                                 // darker where it meets the bricks
  vec3 c = uSeal * rim * (WARM * (see * .85 + .15) * sh * 2.3 + vec3(.21, .205, .20));
  vec3 R = reflect(-V, N);
  float gloss = mix(38., 120., vWet), H_ = pow(max(dot(N, normalize(uLamp + V)), 0.), gloss);
  float sheen = pow(max(dot(N, normalize(vec3(.62, .30, .72) + V)), 0.), mix(60., 150., vWet));       // a window behind the visitor
  c += WARM * H_ * mix(.55, 1.5, vWet) * sh + vec3(1., .95, .86) * sheen * mix(.10, .42, vWet) + soft(R) * F * mix(.55, 1., vWet) * (.35 + .65 * sh);
  outc = vec4(finish(c, vP), 1.);
}`;

  // the gun's nozzle and cartridge, and the smoothing tool: turned shapes standing on their tip
  const TURN_V = COMMON + `
layout(location = 0) in vec3 aAt;       // round, along, radius
layout(location = 1) in vec2 aMat;      // slope, material
uniform float uFlat;
out vec3 vP; out vec3 vN; flat out float vMat; out vec2 vL;
void main() {
  vec3 z = uAxis, x = normalize(cross(vec3(0., 1., 0.), z)), y = cross(z, x);
  float ang = aAt.x * 6.283185, c = cos(ang), s = sin(ang);
  // the tip is cut at an angle, as an applicator cuts it
  float l = aAt.y + (aAt.y < .5 ? 0. : 0.) + (aMat.y < .5 && aAt.y < 1. ? s * 2.4 : 0.);
  vP = uTip + z * l + (x * c + y * s * uFlat) * aAt.z;
  vN = normalize(x * c + y * s / max(uFlat, .15) - z * aMat.x);
  vMat = aMat.y; vL = vec2(l, aAt.x);
  gl_Position = uView * vec4(vP, 1.);
}`;
  const TURN_F = COMMON + LAST + `
uniform float uTurn;
in vec3 vP; in vec3 vN; flat in float vMat; in vec2 vL; out vec4 outc;
// the letters LML, as distances to straight strokes (8 high, standing across the cartridge)
float stroke(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
float letters(vec2 p) {
  float d = min(stroke(p, vec2(-13., 5.), vec2(-13., -5.)), stroke(p, vec2(-13., -5.), vec2(-7.5, -5.)));
  d = min(d, min(stroke(p, vec2(-4.4, -5.), vec2(-4.4, 5.)), stroke(p, vec2(4.4, -5.), vec2(4.4, 5.))));
  d = min(d, min(stroke(p, vec2(-4.4, 5.), vec2(0., -1.5)), stroke(p, vec2(4.4, 5.), vec2(0., -1.5))));
  return min(d, min(stroke(p, vec2(8., 5.), vec2(8., -5.)), stroke(p, vec2(8., -5.), vec2(13.5, -5.))));
}
void main() {
  vec3 N = normalize(vN), V = normalize(uEye - vP);
  if (dot(N, V) < 0.) N = -N;
  vec3 base; float gloss, f0;
  if (vMat < .5) { base = vec3(.50, .50, .52); gloss = 40.; f0 = .04; base = mix(uSeal * .7, base, smoothstep(2., 26., vL.x)); }
  else if (vMat < 1.5) {
    base = vec3(.022, .021, .020); gloss = 50.; f0 = .05;
    // printed so that it reads upright to the visitor
    vec2 q = vec2((vL.y - uTurn) * 155.8, vL.x - 132.);
    float ink = 1. - smoothstep(.95, 1.25, letters(vec2(-q.y, q.x) / 1.5));
    if (vL.x > 105.) { base = mix(base, vec3(.50, .31, .07), ink); f0 = mix(f0, .45, ink); }
  }
  else if (vMat < 2.5) { base = vec3(.50, .31, .07); gloss = 60.; f0 = .45; }
  else { base = vec3(.045, .044, .043); gloss = 90.; f0 = .56; N = normalize(N + vec3(0., 0., (noise(vP.xy * vec2(2.6, .3)) - .5) * .12)); }
  if (vMat > 2.5) N = normalize(N + uAxis * (vL.x - 40.) * .011);
  float F = f0 + (1. - f0) * pow(1. - max(dot(N, V), 0.), 5.);
  vec3 tint = f0 > .3 ? normalize(base) * 1.4 : vec3(1.);
  vec3 c = base * (WARM * max(dot(N, uLamp), 0.) * 2.1 + .20 + .12 * N.y);
  c += soft(reflect(-V, N)) * F * tint + WARM * pow(max(dot(N, normalize(uLamp + V)), 0.), gloss) * (.25 + f0) * 1.4 * tint;
  outc = vec4(finish(c, vP * vec3(.75, .75, 1.)), 1.);
}`;

  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const deg = Math.PI / 180;

  const program = (gl, v, f) => {
    const p = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([kind, code]) => {
      const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s); return s;
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(shaders.map(s => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  const shape = (gl, points, index, size = 3) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, size * 4, 0);
    if (size > 3) { gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, size - 3, gl.FLOAT, false, size * 4, 12); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    return { vao, n: index.length };
  };
  // a net of nu by nv points
  const net = (nu, nv, at, points = [], index = [], size = 3) => {
    const first = points.length / size;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) points.push(...at(i / nu, j / nv, i, j));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = first + j * (nu + 1) + i; index.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
    return [points, index, size];
  };
  const picture = (gl, src, unit_, mips) => new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => {
      gl.activeTexture(gl.TEXTURE0 + unit_);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const more = mips && gl.getExtension('EXT_texture_filter_anisotropic');
      if (more) gl.texParameterf(gl.TEXTURE_2D, more.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      ok();
    };
    i.onerror = no; i.src = src;
  });

  window.lmlJoint = async (canvas, base, options = {}) => {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!options.keep });
    if (!gl) throw new Error('no WebGL 2');
    await Promise.all([picture(gl, base + 'bricks.webp', 0, true), picture(gl, base + 'relief.webp', 1, false)]);
    const far = t => 150 * (Math.exp(t * Math.log(1 + 512 / 150)) - 1);                 // closer together near the joint
    const up = t => { const s = t * 2 - 1; return Math.sign(s) * 150 * (Math.exp(Math.abs(s) * Math.log(3)) - 1); };
    const wall = net(64, 150, (u, v) => [far(u), up(v), 0]);
    net(18, 150, (u, v) => [102 * u * u, up(v), 1], wall[0], wall[1]);
    // radius along the length: nozzle, collar, cartridge with its gold bands
    const turn = (rows, round) => {
      const points = [], index = [];
      for (let r = 0; r < rows.length - 1; r++) {
        const [l0, r0, m] = rows[r], [l1, r1] = rows[r + 1], slope = (r1 - r0) / Math.max(l1 - l0, .001);
        net(round, 1, (u, v) => [u, v ? l1 : l0, v ? r1 : r0, Math.min(Math.max(slope, -30), 30), m], points, index, 5);
      }
      return shape(gl, points, index, 5);
    };
    const meshes = {
      wall: shape(gl, ...wall),
      cap: shape(gl, [-530, -103, 0, 530, -103, 0, 530, 3, 0, -530, 3, 0], [0, 1, 2, 0, 2, 3]),
      rod: shape(gl, ...net(30, 130, (u, v) => [u, 300 - 640 * v, 0])),
      bead: shape(gl, ...net(22, 220, (u, v) => [u * 2.2 - 1.1, up(v), 0])),
      gun: turn([[0, 2.2, 0], [.01, 3.4, 0], [58, 8.6, 0], [58.1, 12.5, 1], [66, 12.5, 1], [70, 15, 1], [72, 24, 1], [74, 24.8, 1], [92, 24.8, 2], [96, 24.8, 1], [102, 24.8, 2], [103.4, 24.8, 1], [230, 24.8, 1], [231, 27.5, 1], [250, 27.5, 1]], 40),
      tool: turn([[0, 0, 3], [.8, 3.4, 3], [2.6, 6, 3], [6, 8, 3], [10, 9, 3], [96, 8, 3], [97, 8.6, 1], [170, 10.5, 1], [460, 11, 1]], 32),
    };
    const make = (v, f) => program(gl, v, f);
    const kit = { wall: make(WALL_V, WALL_F), cap: make(CAP_V, CAP_F), rod: make(ROD_V, ROD_F), bead: make(BEAD_V, BEAD_F), turn: make(TURN_V, TURN_F) };
    gl.enable(gl.DEPTH_TEST);

    const REST = { yaw: -14, pitch: 6, dist: 900, y: 0, sx: 0, sy: 0, fov: 30, j: 10, cut: 320, rod: 330, bead: 330, tool: 330, gunAway: 1, toolAway: 1, lamp: [-.70, .46, .55], pool: 330, scan: 0, line: 0, turn: .33, seal: [.30, .172, .030] };
    let seen;
    const draw = state => {
      const s = { ...REST, ...state }, w = canvas.width, h = canvas.height;
      const cy = Math.cos(s.yaw * deg), sy = Math.sin(s.yaw * deg), cp = Math.cos(s.pitch * deg), sp = Math.sin(s.pitch * deg);
      const look = [0, s.y, -6], eye = [look[0] + s.dist * sy * cp, look[1] + s.dist * sp, look[2] + s.dist * cy * cp];
      const f = unit(sub(look, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f);
      const ty = Math.tan(s.fov * deg / 2), tx = ty * w / h, near = 20, far_ = 3000, A = -(far_ + near) / (far_ - near), B = -2 * far_ * near / (far_ - near);
      const e = [-dot(r, eye), -dot(u, eye), dot(f, eye)], m = new Float32Array(16);
      for (let k = 0; k < 4; k++) {
        const a = k < 3 ? r[k] : e[0], b = k < 3 ? u[k] : e[1], c = k < 3 ? -f[k] : e[2];
        m[k * 4] = a / tx + c * s.sx; m[k * 4 + 1] = b / ty + c * s.sy; m[k * 4 + 2] = A * c + (k === 3 ? B : 0); m[k * 4 + 3] = -c;
      }
      seen = m;
      gl.viewport(0, 0, w, h);
      gl.clearColor(20 / 255, 20 / 255, 20 / 255, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const lamp = unit(s.lamp), gun = s.gunAway < 1, tool = !gun && s.toolAway < 1;
      const axis = unit(gun ? [.30, -.52, .80] : [.10, -.62, .78]), away = gun ? s.gunAway : s.toolAway, out = away * away * 460;
      const tip = [axis[0] * out, (gun ? s.bead + 1 : s.tool) + axis[1] * out, (gun ? 1.5 : -.6) + axis[2] * out];
      const use = (k, side) => {
        const { p, u: at } = kit[k];
        gl.useProgram(p);
        gl.uniformMatrix4fv(at.uView, false, m); gl.uniform3fv(at.uEye, eye); gl.uniform3fv(at.uLamp, lamp);
        gl.uniform3fv(at.uTip, tip); gl.uniform3fv(at.uAxis, axis); gl.uniform3fv(at.uSeal, s.seal);
        gl.uniform1f(at.uJ, s.j); gl.uniform1f(at.uCut, s.cut); gl.uniform1f(at.uRod, s.rod); gl.uniform1f(at.uBead, s.bead); gl.uniform1f(at.uTool, s.tool);
        gl.uniform1f(at.uGun, gun || tool ? 1 - away : 0); gl.uniform1f(at.uThin, tool ? 1 : 0); gl.uniform1f(at.uPool, s.pool); gl.uniform1f(at.uScan, s.scan); gl.uniform1f(at.uLine, s.line);
        gl.uniform1i(at.uBricks, 0); gl.uniform1i(at.uRelief, 1);
        return at;
      };
      const put = q => { gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_SHORT, 0); };
      let at = use('wall');
      gl.uniform1f(at.uSide, -1); put(meshes.wall);
      gl.uniform1f(at.uSide, 1); put(meshes.wall);
      if (s.rod < 320) { use('rod'); put(meshes.rod); }
      if (s.bead < 299) { use('bead'); put(meshes.bead); }
      if (s.cut < 299) { use('cap'); put(meshes.cap); }
      if (gun || tool) { at = use('turn'); gl.uniform1f(at.uFlat, gun ? 1 : .14); gl.uniform1f(at.uTurn, s.turn); put(gun ? meshes.gun : meshes.tool); }
    };
    // where a point of the model is on the screen, -1 to 1
    const at = (x, y, z) => { const w = seen[3] * x + seen[7] * y + seen[11] * z + seen[15]; return [0, 1].map(k => (seen[k] * x + seen[k + 4] * y + seen[k + 8] * z + seen[k + 12]) / w); };
    return { gl, draw, at, REST };
  };
})();
