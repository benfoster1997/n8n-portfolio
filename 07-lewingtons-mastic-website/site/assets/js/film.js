// What the joint looks like at every moment of its story, from q = 0 to 1.
(() => {
  'use strict';
  const ease = (q, a, b) => { const t = Math.min(Math.max((q - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const line = (q, a, b) => Math.min(Math.max((q - a) / (b - a), 0), 1);
  const mix = (a, b, t) => a + (b - a) * t;
  // q, then turn, tilt, distance, height looked at, shift across, shift up
  const WIDE = [
    [0, -4, 2, 1120, 0, -.30, 0], [.10, -12, 5, 720, 0, -.30, 0], [.20, -34, 10, 400, 6, -.30, 0], [.27, -30, 9, 400, 0, -.30, 0],
    [.42, -20, 7, 440, -6, -.30, 0], [.60, -16, 4, 420, -8, -.30, 0], [.70, -8, 3, 380, -8, -.30, 0], [.84, -27, 38, 262, 28, -.30, .04], [1, -30, 36, 262, 28, -.30, .04],
  ];
  const TALL = [
    [0, -4, 2, 1000, 0, 0, -.22], [.10, -12, 5, 720, 0, 0, -.24], [.20, -34, 10, 460, 6, .02, -.24], [.27, -30, 9, 460, 0, .02, -.24],
    [.42, -20, 7, 480, -6, -.02, -.24], [.60, -16, 4, 470, -8, .06, -.24], [.70, -8, 3, 430, -8, .03, -.24], [.84, -27, 38, 380, 22, .0, -.24], [1, -30, 36, 380, 22, .0, -.24],
  ];
  // Beside the words, not behind them: for visitors who have asked for less movement
  const BOX = [[0, -27, 36, 372, 16, 0, 0], [1, -27, 36, 372, 16, 0, 0]];
  const way = (keys, q) => {
    let i = 0; while (i < keys.length - 2 && q > keys[i + 1][0]) i++;
    const [a, b, c, d] = [keys[Math.max(i - 1, 0)], keys[i], keys[i + 1], keys[Math.min(i + 2, keys.length - 1)]];
    const h = c[0] - b[0], t = Math.min(Math.max((q - b[0]) / h, 0), 1);
    // a smooth curve that never overshoots
    return b.map((v, k) => {
      const d0 = i ? (b[k] - a[k]) / (b[0] - a[0]) : 0, d1 = (c[k] - v) / h, d2 = d[0] > c[0] ? (d[k] - c[k]) / (d[0] - c[0]) : 0;
      const m0 = d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1), m1 = d1 * d2 <= 0 ? 0 : 2 * d1 * d2 / (d1 + d2);
      return v * (2 * t ** 3 - 3 * t * t + 1) + m0 * h * (t ** 3 - 2 * t * t + t) + c[k] * (3 * t * t - 2 * t ** 3) + m1 * h * (t ** 3 - t * t);
    });
  };
  window.lmlFilm = (q, kind) => {
    const [, yaw, pitch, dist, y, sx, sy] = way({ wide: WIDE, tall: TALL, box: BOX }[kind], q);
    const move = line(q, .84, .98);
    return {
      yaw, pitch, dist, y, sx, sy,
      // the lamp comes round from the side, so the bricks rise out of the dark
      lamp: [mix(-1.6, -.70, ease(q, 0, .16)), mix(.25, .46, ease(q, 0, .16)), mix(.16, .55, ease(q, 0, .16))],
      pool: mix(150, 205, ease(q, 0, .14)),
      scan: ease(q, .12, .20) * (1 - ease(q, .25, .31)),
      rod: q < .27 ? 330 : mix(150, -330, line(q, .27, .47)),
      bead: q < .44 ? 330 : mix(135, -330, line(q, .45, .68)),
      gunAway: Math.max(1 - ease(q, .42, .47), ease(q, .575, .625)),
      tool: q < .62 ? 330 : mix(135, -330, line(q, .645, .80)),
      toolAway: Math.max(1 - ease(q, .625, .66), ease(q, .715, .75)),
      cut: mix(200, 37.5, ease(q, .72, .85)) + (q < .72 ? 200 : 0),
      line: ease(q, .72, .75) * (1 - ease(q, .83, .87)),
      j: 10 + 2.6 * Math.sin(move * Math.PI * 2) * (1 - move * .2),
      step: q < .11 ? 0 : q < .27 ? 1 : q < .44 ? 2 : q < .74 ? 3 : 4,
    };
  };
})();
