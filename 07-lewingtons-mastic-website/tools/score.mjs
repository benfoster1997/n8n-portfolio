// Scores every page with Google's Lighthouse on a spread of screens:  npm run score
// After go-live, score the real thing:  npm run score -- https://www.lewingtonsmastic.com
//
// Needs Chrome and Node.js 22.19 or newer. Lighthouse itself is fetched by npx the first time. Netlify's
// preview links are hidden from Google on purpose, so they can never score 100: use the live address.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from './serve.mjs';

const screens = [
  { name: 'Small phone', width: 320, height: 568, dpr: 2, mobile: true },
  { name: 'Phone', width: 412, height: 823, dpr: 1.75, mobile: true },
  { name: 'Large phone', width: 430, height: 932, dpr: 3, mobile: true },
  { name: 'Tablet', width: 820, height: 1180, dpr: 2, mobile: true },
  { name: 'Laptop', width: 1366, height: 768, dpr: 1, mobile: false },
  { name: 'Desktop', width: 1920, height: 1080, dpr: 1, mobile: false },
  { name: '4K screen', width: 3840, height: 2160, dpr: 1, mobile: false },
];
const pages = ['/', '/services', '/privacy'];
const categories = ['seo', 'accessibility', 'best-practices'];
const given = process.argv.slice(2).find((a) => !a.startsWith('--'));
const argument = given && (/^https?:/.test(given) ? given : `https://${given}`);
const speed = process.argv.includes('--speed'); // adds the speed score; one run at a time, so slower
if (speed) categories.push('performance');

// Windows can't start "npx" directly, so run npm's own copy of it through Node where there is one
const npx = process.env.npm_execpath?.replace(/npm-cli\.js$/, 'npx-cli.js');
const [command, ...prefix] = process.env.LIGHTHOUSE_BIN ? [process.env.LIGHTHOUSE_BIN]
  : [...(npx?.endsWith('npx-cli.js') ? [process.execPath, npx] : ['npx']), '--yes', 'lighthouse@13.9.1'];

// Fetch Lighthouse once before starting four at a time: a first download shared by four breaks
await new Promise((done) => { execFile(command, [...prefix, '--version'], { timeout: 300000 }, done); });
const folder = await mkdtemp(join(tmpdir(), 'score-'));
const preview = argument ? null : await start({ quiet: true });
const origin = (argument || preview.origin).replace(/\/$/, '');

async function run(page, screen) {
  const file = join(folder, `${page.replace(/\W/g, '_')}-${screen.width}.json`);
  const args = [...prefix, origin + page, '--quiet', '--output=json', `--output-path=${file}`,
    `--only-categories=${categories}`, '--chrome-flags=--headless=new --no-sandbox --disable-dev-shm-usage',
    `--form-factor=${screen.mobile ? 'mobile' : 'desktop'}`,
    `--screenEmulation.width=${screen.width}`, `--screenEmulation.height=${screen.height}`,
    `--screenEmulation.deviceScaleFactor=${screen.dpr}`,
    screen.mobile ? '--screenEmulation.mobile' : '--no-screenEmulation.mobile'];
  if (!screen.mobile) args.push('--throttling.rttMs=40', '--throttling.throughputKbps=10240', '--throttling.cpuSlowdownMultiplier=1');
  const trouble = await new Promise((done) => { execFile(command, args, { timeout: 180000 }, done); });
  const written = await readFile(file, 'utf8').catch(() => '');
  const lines = (trouble?.message || 'no report').trim().split('\n');
  if (!written) throw new Error(lines.slice(1).find((l) => /error/i.test(l)) || lines.at(-1));
  const report = JSON.parse(written);
  if (report.runtimeError) throw new Error(report.runtimeError.message); // the page never opened, so its scores mean nothing
  const failed = Object.values(report.categories).flatMap((c) => c.auditRefs)
    .filter((r) => r.weight > 0 && report.audits[r.id].score !== null && report.audits[r.id].score < 0.9)
    .map((r) => r.id);
  return { page, screen, scores: categories.map((c) => Math.round(report.categories[c].score * 100)), failed };
}

const jobs = screens.flatMap((screen) => pages.map((page) => ({ page, screen })));
const results = [];
await Promise.all(Array.from({ length: speed ? 1 : 4 }, async () => {
  while (jobs.length) {
    const { page, screen } = jobs.shift();
    try { results.push(await run(page, screen)); } catch (e) { results.push({ page, screen, scores: categories.map(() => 'error'), failed: [e.message] }); }
  }
}));
await preview?.stop();
await rm(folder, { recursive: true, force: true });

console.log(`\nLighthouse 13.9.1, ${origin}\n`);
console.log(['Screen'.padEnd(12), 'Size'.padEnd(10), 'Page'.padEnd(10), ...categories.map((c) => c.padEnd(14))].join(' '));
results.sort((a, b) => screens.indexOf(a.screen) - screens.indexOf(b.screen) || pages.indexOf(a.page) - pages.indexOf(b.page));
for (const r of results) {
  console.log([r.screen.name.padEnd(12), `${r.screen.width}x${r.screen.height}`.padEnd(10), r.page.padEnd(10),
    ...r.scores.map((s) => String(s).padEnd(14)), r.failed.join(', ')].join(' '));
}
const seo = results.every((r) => r.scores[0] === 100);
const low = results.some((r) => r.scores[0] < 100);
console.log(seo ? '\nSEO is 100 on every page and every screen.' : low ? '\nSEO is NOT 100 everywhere.'
  : '\nNo verdict: Lighthouse could not measure every page. The reason is beside each one. It needs Chrome and Node.js 22.19 or newer.');
if (results.some((r) => r.scores.slice(1, 3).some((s) => s < 100))) console.log('Accessibility or best practices is below 100 on some lines: see the table.');
process.exitCode = seo ? 0 : 1;
