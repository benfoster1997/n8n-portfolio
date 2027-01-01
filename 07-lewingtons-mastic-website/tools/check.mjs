// Checks every page before it goes live, with nothing to install:  npm test
//
// Covers what Lighthouse's SEO score looks at, plus things it doesn't notice: dead links, a phone
// number, address, header or footer that differs between pages, a form Netlify wouldn't recognise,
// a mistake in the script, or a page asking another company's server for something.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format } from 'node:util';
import { Script, runInNewContext } from 'node:vm';
import { readRules, start } from './serve.mjs';

const root = fileURLToPath(new URL('../site/', import.meta.url));
const live = 'https://www.lewingtonsmastic.com';
let business;
try { business = JSON.parse(readFileSync(new URL('../business.json', import.meta.url), 'utf8').trim()); } catch (e) {
  console.error(`business.json has a typing slip, such as a missing comma or quote mark: ${e.message}`);
  process.exit(1);
}
// Every phone number the site may show, as a phone dials it
const dial = (n) => `tel:+44${n.replace(/\D/g, '').replace(/^0/, '')}`;
const allowedTel = new Set(business.phoneNumbersAllowed.map(dial));
const pages = readdirSync(root).filter((f) => f.endsWith('.html')).sort();
const hidden = ['404.html', 'thanks.html']; // deliberately kept out of Google

const problems = [];
let passed = 0;
const check = (ok, page, message) => { if (ok) passed += 1; else problems.push(`${page}: ${message}`); };
check(dial(String(business.phone)) === `tel:${business.phoneInternational}` && business.phoneNumbersAllowed.includes(business.phone), 'business.json', `has the phone number in three places, and they do not match: "phone" is ${business.phone}, "phoneInternational" is ${business.phoneInternational}, "phoneNumbersAllowed" has ${business.phoneNumbersAllowed.join(' and ')}`);

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', copy: '©', middot: '·' };
const decode = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&(\w+);/g, (m, n) => entities[n] ?? m);
const tidy = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function parse(html) {
  const bare = html.replace(/<!--[\s\S]*?-->/g, '');
  const tags = [];
  const re = /<([a-z][a-z0-9-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/gi;
  for (const m of bare.matchAll(re)) {
    const attrs = {};
    for (const a of m[2].matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? '');
    }
    const name = m[1].toLowerCase();
    const rest = bare.slice(m.index + m[0].length);
    const end = rest.search(new RegExp(`</${name}\\s*>`, 'i'));
    tags.push({ name, attrs, inner: end < 0 ? '' : rest.slice(0, end) });
  }
  const all = (name) => tags.filter((t) => t.name === name);
  return { bare, tags, all, ids: tags.filter((t) => 'id' in t.attrs).map((t) => t.attrs.id) };
}

const single = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'];
/** The first tag that is broken, or not closed where it should be. Browsers hide these by guessing. */
function slip(html) {
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  const text = html.replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/(<script\b[^>]*>)([\s\S]*?)(?=<\/script>)/gi, (_, tag, inner) => tag + blank(inner));
  const line = (at) => text.slice(0, at).split('\n').length;
  const open = [];
  for (const { index } of text.matchAll(/<(?=[a-z/!])/gi)) {
    const rest = text.slice(index);
    if (/^<!doctype html>/i.test(rest)) continue;
    const m = rest.match(/^<(\/?)([a-z][a-z0-9]*)(?:\s+[^\s"'<>=/]+(?:=(?:"[^"<>]*"|'[^'<>]*'))?)*\s*(\/?)>/i);
    if (!m) return `line ${line(index)}: a quote mark or bracket is missing near ${rest.slice(0, 40).split('\n')[0]}`;
    const name = m[2].toLowerCase();
    if (!m[1]) { if (!single.includes(name) && !m[3]) open.push({ name, at: line(index) }); continue; }
    const last = open.pop();
    if (last?.name !== name) return `line ${line(index)}: </${name}> does not close ${last ? `the <${last.name}> opened on line ${last.at}` : 'anything'}`;
  }
  return open.length ? `line ${open.at(-1).at}: <${open.at(-1).name}> is never closed` : '';
}

/** Is this file in site/ under exactly this name? Netlify minds capital letters, but Windows and Macs don't. */
const inSite = (path) => existsSync(join(root, path)) && path.replace(/^\//, '').split('/').every((name, i, all) => readdirSync(join(root, ...all.slice(0, i))).includes(name));
/** Can every browser show this picture? iPhones save HEIC, which only Safari can show, whatever the file is called. */
const shows = (path) => /^(RIFF....WEBP|\xff\xd8\xff|\x89PNG|\s*<)/s.test(readFileSync(join(root, path)).subarray(0, 40).toString('latin1'));
const docs = Object.fromEntries(pages.map((p) => [p, parse(readFileSync(join(root, p), 'utf8'))]));
const pathOf = (p) => (p === 'index.html' ? '/' : `/${p.replace(/\.html$/, '')}`);
const fileOf = (path) => (path === '/' ? 'index.html' : `${path.slice(1)}.html`);
const vague = ['click here', 'click this', 'go', 'here', 'information', 'learn more', 'more',
  'more info', 'more information', 'right here', 'read more', 'see more', 'start', 'this'];

const seen = { titles: {}, descriptions: {} };
for (const page of pages) {
  const doc = docs[page];
  const { all, bare, tags, ids } = doc;
  const meta = (key, value) => all('meta').find((m) => m.attrs[key] === value)?.attrs.content?.trim();
  const isHidden = hidden.includes(page);
  const wrong = slip(readFileSync(join(root, page), 'utf8'));
  check(!wrong, page, wrong);

  // Head
  check(/^<!doctype html>/i.test(bare.trim()), page, 'should start with <!doctype html>');
  check(all('html')[0]?.attrs.lang === 'en-GB', page, 'needs lang="en-GB"');
  check(/width=device-width/.test(meta('name', 'viewport') || '') && !/user-scalable|maximum-scale/.test(meta('name', 'viewport')), page, 'viewport must fit phones and allow zoom');
  const title = tidy(bare.match(/<head[\s\S]*?<title>([\s\S]*?)<\/title>/i)?.[1] || '');
  const description = meta('name', 'description') || '';
  check(title && title.length <= 65, page, `title is empty or over 65 characters (${title.length})`);
  check(!seen.titles[title], page, `shares its title with ${seen.titles[title]}`);
  seen.titles[title] = page;
  check(description.length >= 50 && description.length <= 160, page, `description should be 50 to 160 characters (${description.length})`);
  check(!seen.descriptions[description], page, `shares its description with ${seen.descriptions[description]}`);
  seen.descriptions[description] = page;

  const robots = meta('name', 'robots') || '';
  const canonical = all('link').filter((l) => l.attrs.rel === 'canonical').map((l) => l.attrs.href);
  if (isHidden) check(/noindex/.test(robots), page, 'should be kept out of Google with noindex');
  else {
    check(!/noindex|none/i.test(robots), page, 'is hidden from Google by a robots tag');
    check(canonical.length === 1 && canonical[0] === live + pathOf(page), page, `canonical should be ${live + pathOf(page)}`);
    check(meta('property', 'og:url') === live + pathOf(page), page, 'og:url should match the canonical address');
    for (const p of ['og:title', 'og:description', 'og:image', 'og:image:alt']) check(meta('property', p), page, `missing ${p}`);
    const share = (meta('property', 'og:image') || '').replace(live, '');
    check(existsSync(join(root, share)), page, `sharing picture not found: ${share}`);
  }

  // Headings
  const levels = tags.filter((t) => /^h[1-6]$/.test(t.name)).map((t) => +t.name[1]);
  check(levels.filter((l) => l === 1).length === 1, page, 'needs exactly one main heading (h1)');
  check(levels.every((l, i) => (i ? l <= levels[i - 1] + 1 : l === 1)), page, `heading levels skip a step: ${levels.join(' ')}`);
  check(all('main').length === 1, page, 'needs exactly one <main>');

  // IDs and the things that point at them
  check(new Set(ids).size === ids.length, page, `repeated id: ${ids.filter((x, i) => ids.indexOf(x) !== i)}`);
  for (const t of tags) {
    for (const a of ['for', 'aria-controls', 'aria-labelledby', 'aria-describedby', 'popovertarget']) {
      if (t.attrs[a]) for (const id of t.attrs[a].split(/\s+/)) check(ids.includes(id), page, `${a}="${id}" points at nothing`);
    }
    check(!('style' in t.attrs) && !Object.keys(t.attrs).some((k) => /^on[a-z]+$/.test(k)), page, `<${t.name}> has inline style or script, which the security rules block`);
    if ('tabindex' in t.attrs) check(+t.attrs.tabindex <= 0, page, 'positive tabindex breaks keyboard order');
  }

  // Pictures
  const files = [];
  const pictures = all('a').map((a) => a.attrs.href).filter((href) => /^\/assets\/img\//.test(href)); // the large ones, for the photo viewer
  for (const img of all('img')) {
    check('alt' in img.attrs, page, `picture without alt text: ${img.attrs.src}`);
    check(!/\.(jpe?g|png|webp|avif)\b/i.test(img.attrs.alt || ''), page, `alt text is a file name: ${img.attrs.alt}`);
    check(+img.attrs.width > 0 && +img.attrs.height > 0, page, `picture without width and height: ${img.attrs.src}`);
    pictures.push(img.attrs.src);
  }
  for (const t of [...all('img'), ...all('source')]) {
    if (t.attrs.srcset) pictures.push(...t.attrs.srcset.split(',').map((s) => s.trim().split(/\s+/)[0]));
  }
  for (const f of new Set(pictures.filter(Boolean))) {
    files.push(f);
    if (inSite(f)) check(shows(f), page, `most browsers cannot show this picture: ${f}. Save it as a JPG`);
  }
  for (const a of all('a')) if (/^\/assets\/img\//.test(a.attrs.href) && /<img\b/i.test(a.inner)) check((/srcset="([^"]*)"/.exec(a.inner)?.[1] || a.inner).includes(a.attrs.href), page, `tapping a photo opens a different one: ${a.attrs.href} is not in that photo's srcset`);
  for (const l of all('link')) if (l.attrs.rel !== 'canonical') files.push(l.attrs.href, ...(l.attrs.imagesrcset || '').split(',').map((s) => s.trim().split(/\s+/)[0]).filter(Boolean));
  check(all('link').some((l) => l.attrs.href === '/assets/css/site.css') && all('script').some((s) => s.attrs.src === '/assets/js/site.js'), page, 'has lost the line in its <head> that fetches site.css or site.js');
  for (const s of all('script')) {
    if (s.attrs.type === 'application/ld+json') continue;
    check(s.attrs.src && !s.inner.trim(), page, 'has a script written inside the page, which the security rules block');
    files.push(s.attrs.src);
  }
  check(!all('style').length, page, 'has a <style> block, which the security rules block');
  check(!all('iframe').length, page, 'embeds another page');
  for (const f of files.filter(Boolean)) {
    check(f.startsWith('/') && !f.startsWith('//'), page, `loads something from elsewhere: ${f}`);
    check(inSite(f), page, `file not found (capital letters count): ${f}`);
  }

  // Links
  for (const a of all('a')) {
    const { href } = a.attrs;
    const label = a.attrs['aria-label'] || tidy(a.inner) || a.inner.match(/alt="([^"]+)"/)?.[1] || '';
    check(href, page, `link without an address: "${label}"`);
    check(label, page, `link without any text: ${href}`);
    check(!vague.includes(label.toLowerCase()), page, `vague link text: "${label}"`);
    if (!href) continue;
    if (/^mailto:/.test(href)) check(href.split('?')[0] === `mailto:${business.email}`, page, `different email address: ${href}`);
    else if (/^tel:/.test(href)) check(allowedTel.has(href), page, `different phone number: ${href}`);
    else if (/^https:/.test(href)) check(true);
    else {
      const [path, id] = href.split('#');
      const target = path ? fileOf(path) : page;
      if (/\.\w+$/.test(path)) check(inSite(path), page, `link to a missing file (capital letters count): ${href}`);
      else {
        check(docs[target], page, `link to a missing page: ${href}`);
        if (id && docs[target]) check(docs[target].ids.includes(id), page, `link to a missing section: ${href}`);
      }
    }
  }

  // Company details, the same on every page
  const text = tidy(bare.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' '));
  check(text.includes(business.legalLine), page, 'the company registration line is missing or different');
  for (const m of text.match(/\b0\d{3,4}[ ]?\d{3}[ ]?\d{3,4}\b/g) || []) {
    check(business.phoneNumbersAllowed.includes(m), page, `a phone number that is not in business.json: ${m}`);
  }
  for (const m of text.match(/[\w.+-]+@[\w-]+\.[\w.]+\w/g) || []) {
    check([business.email, 'name@example.com'].includes(m), page, `an email address that is not in business.json: ${m}`);
  }
  check(all('a').some((a) => a.attrs.href === '/privacy'), page, 'no link to the privacy notice');
  // The address and company number are also written under Contact details and in the privacy notice
  const flat = (s) => s.replace(/[\s,]+/g, ' ');
  const postcodes = text.match(/\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/g) || [];
  check(postcodes.length === flat(text).split(flat(business.address)).length - 1, page, 'shows an address that is not the one in business.json');
  for (const [, n] of text.matchAll(/company number (\d+)/g)) check(business.legalLine.includes(n), page, `a different company number: ${n}`);

  // The menu is written twice in the header: first for computers, then for phones
  const menus = (bare.match(/<header[\s\S]*?<\/header>/)?.[0].match(/<ul>[\s\S]*?<\/ul>/g) || []).map((m) => m.replace(/\s+/g, ' '));
  check(menus.length === 2 && menus[0] === menus[1], page, 'the phone menu differs from the computer menu. Both are in the header');

  // Facts for search engines
  check(all('script').some((s) => s.attrs.type === 'application/ld+json'), page, 'the facts for search engines are missing');
  for (const s of all('script').filter((x) => x.attrs.type === 'application/ld+json')) {
    let graph = [];
    try { graph = JSON.parse(s.inner)['@graph'] || []; } catch (e) { check(false, page, `structured data does not parse: ${e.message}`); }
    const firm = graph.find((g) => g.address);
    if (firm) {
      check(firm.name === business.name, page, 'structured data has a different company name');
      check(firm.telephone === business.phoneInternational, page, 'structured data has a different phone number');
      check(firm.email === business.email, page, 'structured data has a different email address');
      const a = firm.address;
      check([a.streetAddress, a.addressLocality, a.addressRegion, a.postalCode].join(', ') === business.address, page, 'structured data has a different address');
      check(existsSync(join(root, firm.logo.replace(live, ''))) && existsSync(join(root, firm.image.replace(live, ''))), page, 'structured data points at a missing picture');
    }
  }

  // The enquiry form, as Netlify needs it
  for (const f of all('form')) {
    const fields = [...f.inner.matchAll(/<(input|textarea|select)\b([^>]*)>/gi)].map((m) => m[2]);
    const names = fields.map((x) => x.match(/\bname="([^"]+)"/)?.[1]);
    check(f.attrs.method?.toUpperCase() === 'POST' && f.attrs['data-netlify'] === 'true' && f.attrs.name, page, 'Netlify would not recognise the form');
    check(f.attrs['netlify-honeypot'] && names.includes(f.attrs['netlify-honeypot']), page, 'the form has no spam trap');
    check(names.includes('form-name') && f.inner.includes(`name="form-name" value="${f.attrs.name}"`), page, 'the form does not say its own name');
    check(!names.includes('subject'), page, "a hidden subject line makes Netlify's spam filter set enquiries aside. Set it in Netlify instead: step 2 of GO-LIVE.md");
    const email = fields.find((x) => /\bname="email"/.test(x)) || '';
    check(/type="email"/.test(email) && /\brequired\b/.test(email) && /autocomplete="email"/.test(email), page, 'the email box should be required and offer to autofill');
    check(docs[fileOf(f.attrs.action || '')], page, `the form's thank-you page is missing: ${f.attrs.action}`);
    for (const x of fields.filter((y) => !/type="hidden"/.test(y))) {
      const id = x.match(/\bid="([^"]+)"/)?.[1];
      check(id && all('label').some((l) => l.attrs.for === id), page, `form box without a label: ${x.trim()}`);
    }
  }
}

check(docs['index.html'].all('form').length === 1, 'index.html', 'the email form is missing');
// Netlify keeps one list of boxes per form name, so the copies on different pages have to match
const copies = {};
for (const page of pages) {
  for (const f of docs[page].all('form')) {
    const whole = JSON.stringify(f.attrs) + f.inner.replace(/\s+/g, ' ');
    copies[f.attrs.name] ??= { page, whole };
    check(copies[f.attrs.name].whole === whole, page, `its "${f.attrs.name}" form differs from the one in ${copies[f.attrs.name].page}. Change both the same way, or Netlify may lose some answers`);
  }
}
// The header and footer are written out on every page, so they have to match too
const part = (page, name) => docs[page].bare.match(new RegExp(`<${name}[\\s\\S]*?</${name}>`))?.[0]
  .replaceAll(' aria-current="page"', '').replaceAll('"#', '"/#').replace(/\s+/g, ' ');
for (const page of pages) for (const name of ['header', 'footer']) check(part(page, name) === part('index.html', name), page, `its ${name} differs from the one in index.html`);
check(docs['index.html'].all('a').some((a) => a.attrs.href?.startsWith('mailto:')), 'index.html', 'the click-to-email link is missing');

// Sitemap, robots and redirects
const listed = [...readFileSync(join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const wanted = pages.filter((p) => !hidden.includes(p)).map((p) => live + pathOf(p));
check(listed.slice().sort().join() === wanted.slice().sort().join(), 'sitemap.xml', `should list exactly ${wanted.join(' ')}`);
const robots = readFileSync(join(root, 'robots.txt'), 'utf8');
check(!/^disallow:\s*\/\s*$/im.test(robots) && robots.includes(`Sitemap: ${live}/sitemap.xml`), 'robots.txt', 'blocks Google or has no sitemap line');
for (const r of readRules().redirects) {
  const [path, id] = r.to.split('#');
  check(docs[fileOf(path)] && (!id || docs[fileOf(path)].ids.includes(id)), '_redirects', `${r.from} goes to a missing place: ${r.to}`);
}

// Weight: keeps the site quick on a phone signal
const list = (folder) => (existsSync(join(root, folder)) ? readdirSync(join(root, folder)) : []);
const kb = (f) => statSync(join(root, f)).size / 1024;
for (const f of readdirSync(join(root, 'assets/img'))) check(kb(`assets/img/${f}`) < 420, f, `too heavy (${Math.round(kb(`assets/img/${f}`))} KB). Save a smaller copy, under 420 KB`);
for (const f of readdirSync(join(root, 'assets/css'))) check(kb(`assets/css/${f}`) < 60, f, 'stylesheet is getting heavy');
for (const [folder, most] of [['assets/js', 24], ['assets/js/lib', 80]]) { // lib holds the scripts written by others
  for (const f of list(folder).filter((n) => n.endsWith('.js'))) {
    check(kb(`${folder}/${f}`) < most, f, 'script is getting heavy');
    try { new Script(readFileSync(join(root, folder, f), 'utf8'), { filename: f }); } catch (e) { check(false, f, `the script has a mistake in line ${/:(\d+)/.exec(e.stack)?.[1]}: ${e.message}`); }
  }
}
for (const f of list('assets/3d')) check(kb(`assets/3d/${f}`) < 220, f, 'the 3D is getting heavy for a phone');

// The 3D: site.js fetches its scripts, and they fetch their shapes and surfaces, so nothing in the pages names them
const script = (f) => (inSite(`assets/js/${f}`) ? readFileSync(join(root, 'assets/js', f), 'utf8') : '');
const names = [...(/const names = \[([\s\S]+?)\]/.exec(script('site.js'))?.[1] ?? '').matchAll(/'([\w./-]+)'/g)].map((m) => `assets/js/${m[1]}.js`);
if (names.length) { // empty if the 3D has been taken out
  for (const f of names) check(inSite(f), 'site.js', `fetches a script that is not there: ${f}`);
  for (const f of ['tower', 'film', 'joint', 'stage']) check(names.includes(`assets/js/${f}.js`), 'site.js', `the 3D cannot work without '${f}' in the list of scripts it fetches ("const names")`);
  check(script('stage.js').includes("'/assets/3d/'"), 'stage.js', 'should fetch its files from /assets/3d/, in small letters');
  for (const f of ['tower.js', 'joint.js']) for (const [, name] of script(f).matchAll(/'([\w-]+\.(?:bin|webp))'/g)) check(inSite(`assets/3d/${name}`), f, `fetches a file that is not there: assets/3d/${name}`);
  for (const [f, name] of [['tower.js', 'lmlTower'], ['film.js', 'lmlFilm'], ['joint.js', 'lmlJoint']]) {
    const window = {};
    try { runInNewContext(script(f), { window }); } catch (e) { check(false, f, `the script stops with a mistake: ${e.message}`); }
    check(typeof window[name] === 'function', f, `has to make window.${name}, or the 3D cannot start`);
  }
  // It finds its places on the home page by these names
  const { bare } = docs['index.html'];
  const section = (name) => bare.match(new RegExp(`<section\\b[^>]*class="(?:[^"]* )?${name}[ "][\\s\\S]*?</section>`))?.[0] ?? '';
  for (const [name, parts] of [['hero', ['words', 'caption']], ['joint', ['bench', 'words', 'intro', 'key', 'model']]]) {
    for (const c of parts) check(new RegExp(`class="(?:[^"]* )?${c}[ "]`).test(section(name)), 'index.html', `the 3D needs something with class="${c}" in the section with class="${name}"`);
  }
  check(/<picture\b/.test(section('hero')), 'index.html', 'the 3D needs the <picture> with the building in the section with class="hero"');
  check((section('joint').match(/<dt\b/g) || []).length === 4, 'index.html', 'the film of the joint has four steps, so its list needs four too');
}
const css = readdirSync(join(root, 'assets/css')).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(root, 'assets/css', f), 'utf8')).join('\n');
const colours = { charcoal: '#141414', gold: '#b28e2d', white: '#fff', black: '#000', panel: '#1c1b19', line: '#3a362d', 'gold-light': '#d9b75a', soft: '#dad6cc' };
for (const [c, hex] of Object.entries(colours)) check(new RegExp(`--${c}:\\s*#(?:[0-9a-f]{3}){1,2}\\s*;`, 'i').test(css), 'site.css', `the colour ${c} should be written like this: --${c}:${hex};`);
check(css.split('{').length === css.split('}').length, 'site.css', 'a { or } is missing');
for (const m of css.matchAll(/url\(["']?([^"')]+)/g)) check(m[1].startsWith('/') && existsSync(join(root, m[1])), 'css', `file not found or from elsewhere: ${m[1]}`);

// The automatic email to customers, tried out with a stand-in for Resend, the company that sends it
const programs = new URL('../netlify/functions/', import.meta.url);
const receiptFile = new URL('confirm-request.mjs', programs);
const hasReceipt = existsSync(receiptFile);
check(docs['privacy.html'].bare.includes('Resend') === hasReceipt, 'privacy.html', hasReceipt ? 'does not name Resend, which sends the automatic email to customers' : 'names Resend, but there is no automatic email any more');
const spare = existsSync(programs) ? readdirSync(programs).filter((f) => /\.[cm]?[jt]s$/.test(f) && f !== 'confirm-request.mjs') : [];
check(!spare.length, 'netlify/functions', `Netlify runs every program in this folder, so a spare copy writes to customers too. Keep it somewhere else: ${spare.join(', ')}`);
let receipt;
if (hasReceipt) {
  try { receipt = (await import(receiptFile)).default ?? {}; } catch (e) {
    // Before 20.10, Node.js cannot read the line in the program that loads business.json
    const tooOld = /^(1?\d|20\.\d)\./.test(process.versions.node);
    // The error does not always say which line it is on. Node.js does, when asked to check the file
    const line = /confirm-request\.mjs:(\d+)/.exec(e.stack + spawnSync(process.execPath, ['--check', fileURLToPath(receiptFile)], { encoding: 'utf8' }).stderr)?.[1];
    check(false, 'confirm-request.mjs', tooOld ? `needs Node.js 20.10 or newer. This computer has ${process.versions.node}` : `has a typing slip${line ? ` on or just above line ${line}` : ''}, such as a missing comma or quote mark: ${e.message}`);
  }
}
if (receipt) {
  const page = 'automatic email';
  const everyLine = []; // all that the program writes in the log while it is tried out
  /** Hands the form's answers to the function. Gives back what it asked Resend to send, and what it wrote in the log. */
  const submit = async (data, { key = 're_example', url = live, answer = () => Response.json({ id: 'example' }) } = {}) => {
    const { fetch } = globalThis;
    const env = { ...process.env };
    const real = { ...console };
    const sent = []; const logged = [];
    Object.assign(process.env, { URL: url, RESEND_API_KEY: key });
    for (const way of ['log', 'info', 'warn', 'error', 'debug', 'dir', 'table', 'trace']) console[way] = (...x) => { logged.push(format(...x)); };
    globalThis.fetch = async (to, init) => { sent.push({ to, ...init, mail: JSON.parse(init.body) }); return answer(); };
    try { await receipt.formSubmitted({ data }); } catch (e) { logged.push(`IT BROKE: ${e}`); }
    Object.assign(console, real); globalThis.fetch = fetch;
    for (const k of ['URL', 'RESEND_API_KEY']) if (k in env) process.env[k] = env[k]; else delete process.env[k];
    everyLine.push(...logged);
    return { sent, first: sent[0], logged: logged.join('\n') };
  };
  // Every box in the form, filled in with something that is easy to find again
  const boxes = pages.flatMap((p) => docs[p].all('form')).flatMap((f) => [...f.inner.matchAll(/\bname="([^"]+)"/g)]).map((m) => m[1]);
  const typed = { ...Object.fromEntries(boxes.map((box) => [box, `zzz-${box}`])), email: 'Name@Example.com' };
  const { sent, first, logged } = await submit(typed);
  check(sent.length === 1 && first.to === 'https://api.resend.com/emails' && first.method === 'POST' && first.headers?.Authorization === 'Bearer re_example', page, `does not ask Resend to send one email. It logged: ${logged}`);
  if (first) {
    const mail = { from: '', subject: '', text: '', html: '', ...first.mail };
    check([mail.to].flat().join() === 'Name@Example.com' && !mail.cc && !mail.bcc, page, 'should go to the customer and nobody else');
    check(mail.from.startsWith('Lewingtons Mastic') && mail.from.endsWith(` <${business.email}>`), page, `should come from Lewingtons Mastic <${business.email}>, not from ${mail.from}`);
    check([mail.reply_to].flat().join() === business.email, page, `replies should go to ${business.email}, not to ${mail.reply_to}`);
    check(mail.headers?.['Auto-Submitted'] === 'auto-replied', page, 'should say that it is automatic, so that out-of-office replies ignore it');
    const again = /zzz-([\w-]+)|name@example/i.exec(JSON.stringify({ ...first, body: '', mail: { ...mail, to: '' } }));
    check(!again, page, `repeats what the visitor typed in the "${again?.[1] ?? 'email'}" box. Strangers could use that to send their own words`);
    check(mail.subject.trim(), page, 'has no subject line, and Resend refuses an email without one');
    const shown = tidy(mail.html.replace(/<(style|title)[\s\S]*?<\/\1>/g, ' '));
    const parts = { 'subject line': tidy(mail.subject), 'plain version': tidy(mail.text), 'styled version': shown };
    for (const kind of ['plain version', 'styled version']) for (const fact of [business.phone, business.email, business.legalLine]) check(parts[kind].includes(fact), page, `the ${kind} does not have: ${fact}`);
    for (const [kind, words] of Object.entries(parts)) {
      const odd = words.match(/.{0,30}(?:undefined|\[object|[{}$`\uFFFD]).{0,20}/)?.[0];
      check(!odd, page, `the ${kind} shows a piece of the program or a broken letter: ${odd}`);
      for (const m of words.match(/\b0\d{3,4}[ ]?\d{3}[ ]?\d{3,4}\b/g) || []) check([business.phone, ...business.phoneNumbersAllowed].includes(m), page, `the ${kind} has a phone number that is not in business.json: ${m}`);
      for (const m of words.match(/[\w.+-]+@[\w-]+\.[\w.]+\w/g) || []) check(m === business.email, page, `the ${kind} has an email address that is not in business.json: ${m}`);
    }
    // Most people see the styled version, so it has to say all that the plain one says. Web addresses are links there
    const alike = (words) => tidy(words).replaceAll('’', "'");
    const solid = (words) => alike(words).replaceAll(' ', '');
    for (const line of mail.text.split('\n').filter((l) => l.trim())) check(solid(shown).includes(solid(line.replace(/^- |:? ?https:\S+/g, ''))), page, `the styled version, which most people see, does not say: ${line}`);
    // The email's lines are not the program's lines, so show what is on them instead of a number
    const wrongTag = slip(mail.html).replace(/line (\d+)/g, (_, n) => `"${mail.html.split('\n')[n - 1].slice(0, 90)}"`);
    check(!wrongTag, page, wrongTag);
    for (const { attrs: { href = '' } } of parse(mail.html).all('a')) {
      const [path, id] = href.slice(live.length).split('#');
      const target = href.startsWith(live) && docs[fileOf(path || '/')];
      check(target ? !id || target.ids.includes(id) : href === `mailto:${business.email}` || allowedTel.has(href), page, `a link that is not to a page or section of this website, our email address or a phone number in business.json: ${href}`);
    }
    check(!/<img|<link|url\(|@import/i.test(mail.html), page, 'loads something from the internet. Many email apps block that, and it can be used for tracking');
    // The list of what to send is on two pages as well. The Services page may do without it
    const asked = [...mail.text.matchAll(/^- (.+)$/gm)].map((m) => alike(m[1]));
    for (const p of ['index.html', 'services.html']) {
      const list = [...(docs[p].bare.match(/class="send\b[\s\S]*?<\/ul>/)?.[0] ?? '').matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => alike(m[1]));
      const onPage = list.filter((x) => !asked.includes(x)); const inEmail = asked.filter((x) => !list.includes(x));
      check((p === 'services.html' && !list.length) || (!onPage.length && !inEmail.length), p, `its list of what to send differs from the one in the automatic email. Only on the page: ${onPage.join(' / ') || 'nothing'}. Only in the email: ${inEmail.join(' / ') || 'nothing'}`);
    }

    const today = first.headers?.['Idempotency-Key'];
    const code = async (email) => (await submit({ email })).first?.headers?.['Idempotency-Key'];
    check(today && await code('name@example.com') === today && await code('name+1@example.com') === today && await code('other@example.com') !== today, page, 'should reach each person only once a day, and name+1@example.com is the same person as name@example.com');
    check((await submit(typed, { url: 'https://example.netlify.app' })).first?.mail.from?.endsWith('<onboarding@resend.dev>'), page, 'a test copy should use the test sender');
    check(!(await submit(typed, { key: '' })).sent.length, page, 'should send nothing until it is switched on');
    for (const email of [undefined, '', 'name', 'name@example', 'a@example.com, b@example.com', 'a@example.com;b@example.com', 'a@example.com\nBcc: b@example.com', 'A <a@example.com>', `${'a'.repeat(250)}@example.com`]) {
      check(!(await submit({ email })).sent.length, page, `should not send to: ${JSON.stringify(email)?.slice(0, 40)}`);
    }
    const trouble = { 'nothing at all': () => { throw new Error('name@example.com'); }, 403: () => Response.json({ name: 'validation_error', message: 'only to name@example.com' }, { status: 403 }), 409: () => Response.json({ name: 'invalid_idempotent_request' }, { status: 409 }), 502: () => new Response('<h1>name@example.com</h1>', { status: 502 }) };
    for (const [what, answer] of Object.entries(trouble)) {
      const { logged: said } = await submit(typed, { answer });
      check(/not sent/.test(said), page, `should say in the log that it was not sent when Resend answers ${what}. It logged: ${said}`);
    }
  }
  // Whatever happens, the request itself is safe, and the log never says who sent it
  const broke = everyLine.find((line) => line.startsWith('IT BROKE'));
  check(!broke, page, `stops instead of saying in the log what went wrong. ${broke}`);
  const leak = /.{0,60}(?:@example|example\.co|zzz-|re_example).{0,60}/i.exec(everyLine.join('\n'))?.[0];
  check(!leak, page, `writes a customer's details or the key from Resend in the log: ${leak}`);
}

// Ask the pages for real, the way a browser would
const { origin, enquiries, stop } = await start({ quiet: true });
const get = (path, init) => fetch(origin + path, { redirect: 'manual', ...init });
for (const page of pages.filter((p) => p !== '404.html')) check((await get(pathOf(page))).status === 200, page, 'does not open');
check((await get('/services/')).headers.get('location') === '/services', 'services.html', '/services/ should lead to /services');
const old = await get('/book-online');
check(old.status === 301 && old.headers.get('location') === '/#contact', '_redirects', '/book-online should lead to the contact section');
const missing = await get('/no-such-page');
check(missing.status === 404 && (await missing.text()).includes('<h1'), '404.html', 'missing pages should show our own 404 page');
check((await get('/_headers')).status === 404, '_headers', 'should not be public');
const home = await get('/');
check(/connect-src 'self'/.test(home.headers.get('content-security-policy')), '_headers', "the form and the 3D need connect-src 'self'");
for (const h of ['content-security-policy', 'x-content-type-options', 'referrer-policy', 'permissions-policy']) check(home.headers.get(h), '_headers', `missing ${h}`);
check(!/unsafe|https?:|\*/.test(home.headers.get('content-security-policy')), '_headers', 'the content security policy allows something it should not');
check(!/noindex|none/i.test(home.headers.get('x-robots-tag') || ''), '_headers', 'hides the site from Google');
const body = (o) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o) });
await get('/thanks', body({ 'form-name': 'contact-request', email: 'name@example.com' }));
await get('/thanks', body({ 'form-name': 'contact-request', email: 'spam@example.com', 'bot-field': 'x' }));
check(enquiries.length === 1 && enquiries[0].email === 'name@example.com', 'form', 'a real enquiry should arrive and a spam one should not');
await stop();

if (problems.length) {
  console.error(`${problems.length} problem${problems.length > 1 ? 's' : ''} to fix (${passed} checks passed):\n`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`All good: ${passed} checks passed on ${pages.length} pages.`);
