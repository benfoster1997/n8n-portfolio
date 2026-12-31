// Takes the still pictures from the 3D itself, so that a page looks the same before and after the 3D starts.
//   node 3d/stills.mjs          then:  python3 3d/stills.py
//   node 3d/stills.mjs joint    takes only the pictures you name (the names are in the list below)
// Needs Playwright (npm install playwright, anywhere above this folder). Writes PNG files into 3d/out/.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { start } from '../tools/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = fileURLToPath(new URL('./out/', import.meta.url));
mkdirSync(out, { recursive: true });
const night = { night: 0.92, seal: 1 };
const SHOTS = [ // name, size, which model, what to draw
  ['hero-wide', 3600, 2520, 'tower', { still: 'wide' }],
  ['hero-tall', 1890, 2850, 'tower', { still: 'tall' }],
  ['night-wide', 3000, 1500, 'tower', { camera: [-29, 17, 41, -7, 27, 0, 0.40, 0, 0.02], ...night }],
  ['night-tall', 1500, 2000, 'tower', { camera: [-17, 15, 37, 1, 29, 0, 0.52, 0, 0], ...night }],
  ['joint', 2250, 1956, 'joint', {}],
];

const wanted = process.argv.slice(2);
const { origin, stop } = await start({ quiet: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, width, height, model, state] of SHOTS) {
  if (wanted.length && !wanted.includes(name)) continue;
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`${origin}/privacy`);
  await page.evaluate(() => { document.head.replaceChildren(); document.body.replaceChildren(); });
  for (const file of model === 'tower' ? ['tower'] : ['joint', 'film']) await page.addScriptTag({ url: `/assets/js/${file}.js` });
  await page.evaluate(async ({ model, state, width, height }) => {
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width, height });
    Object.assign(canvas.style, { position: 'fixed', inset: '0', width: `${width}px`, height: `${height}px` });
    document.body.append(canvas);
    const engine = await (model === 'tower' ? lmlTower : lmlJoint)(canvas, '/assets/3d/', { keep: true });
    if (state.still) {
      const s = engine.STILL[state.still];
      Object.assign(state, { p: 0, tall: state.still === 'tall', first: [s.hy, s.cx, s.cy] });
    }
    engine.draw(model === 'tower' ? state : lmlFilm(1, 'box'));
    engine.gl.finish();
  }, { model, state, width, height });
  await page.screenshot({ path: `${out}${name}.png` });
  await page.close();
  console.log(name, `${width} x ${height}`);
}
await browser.close();
await stop();
