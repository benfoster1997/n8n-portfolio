// Local preview that behaves like Netlify, with nothing to install:  npm start
//
// Copies the parts of Netlify this site relies on: extensionless addresses, _redirects,
// _headers, the 404 page, compression, and a pretend form inbox. Anything you see working
// here should work once it is live. Two things it can't prove: that Netlify's own form detection is
// switched on, and that its spam filter lets a request through. So send a real test enquiry after
// go-live, and after any change to how the form is sent (see GO-LIVE.md).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('../site/', import.meta.url));

const types = {
  '.html': 'text/html; charset=UTF-8', '.css': 'text/css; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=UTF-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.woff2': 'font/woff2',
};
const compressible = /^(text\/|application\/(javascript|json|xml|manifest)|image\/svg)/;

const lines = (name) => readFileSync(join(root, name), 'utf8').split('\n')
  .map((l) => l.trimEnd()).filter((l) => l.trim() && !l.trim().startsWith('#'));

export function readRules() {
  const redirects = lines('_redirects').map((l) => {
    const [from, to, status = '301'] = l.trim().split(/\s+/);
    return { from, to, status: parseInt(status, 10) };
  });
  const headers = [];
  for (const l of lines('_headers')) {
    if (!/^\s/.test(l)) headers.push({ path: l.trim(), set: [] });
    else {
      const i = l.indexOf(':');
      headers.at(-1).set.push([l.slice(0, i).trim(), l.slice(i + 1).trim()]);
    }
  }
  return { redirects, headers };
}

const matches = (pattern, path) => (pattern.endsWith('*')
  ? path.startsWith(pattern.slice(0, -1)) : path === pattern);

const isFile = async (p) => { try { return (await stat(p)).isFile(); } catch { return false; } };

/** The file Netlify would serve for a path, or null. */
export async function resolveFile(path) {
  const clean = normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, '');
  const base = join(root, clean);
  if (!base.startsWith(root)) return null;
  for (const p of path.endsWith('/') ? [join(base, 'index.html')] : [base, `${base}.html`]) {
    if (await isFile(p)) return p;
  }
  return null;
}

/** Start the preview. `enquiries` collects what the form sends, so tests can read it. */
export async function start({ port = 0, quiet = false, forms = 'on' } = {}) {
  const enquiries = [];
  const server = createServer(async (req, res) => {
    let url;
    try {
      url = new URL(req.url, 'http://localhost');
      decodeURIComponent(url.pathname);
    } catch { // a mangled address, such as /%
      res.writeHead(400);
      res.end();
      return;
    }
    const { redirects, headers } = readRules();
    const send = (status, body, extra = {}) => {
      for (const rule of headers) {
        if (matches(rule.path, url.pathname)) for (const [k, v] of rule.set) res.setHeader(k, v);
      }
      for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
      if (body && compressible.test(res.getHeader('Content-Type') || '')) {
        const accepts = req.headers['accept-encoding'] || '';
        if (/\bbr\b/.test(accepts)) {
          body = brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } });
          res.setHeader('Content-Encoding', 'br');
        } else if (/\bgzip\b/.test(accepts)) {
          body = gzipSync(body);
          res.setHeader('Content-Encoding', 'gzip');
        }
        res.setHeader('Vary', 'Accept-Encoding');
      }
      if (body) res.setHeader('Content-Length', body.length);
      res.writeHead(status);
      res.end(req.method === 'HEAD' ? undefined : body);
      if (!quiet) console.log(`${status} ${req.method} ${url.pathname}`);
    };
    const page = async (status, file) => send(status, await readFile(file), {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
    });

    if (req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const form = Object.fromEntries(new URLSearchParams(raw));
      if (forms === 'off' || !form['form-name']) return page(404, join(root, '404.html'));
      if (form['bot-field']) { if (!quiet) console.log('Spam trap filled in: dropped, as Netlify would.'); }
      else {
        enquiries.push(form);
        if (!quiet) console.log('Enquiry received:', form);
      }
      return send(303, null, { Location: url.pathname === '/' ? '/thanks' : url.pathname });
    }

    const rule = redirects.find((r) => r.from === url.pathname || `${r.from}/` === url.pathname);
    if (rule) return send(rule.status, null, { Location: rule.to });
    if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
      const bare = url.pathname.slice(0, -1);
      if (await isFile(join(root, `${bare}.html`))) return send(301, null, { Location: bare + url.search });
    }
    const file = await resolveFile(url.pathname);
    // _headers and _redirects are instructions for Netlify, not pages, so it never serves them.
    if (file && !/[/\\]_(headers|redirects)$/.test(file)) return page(200, file);
    return page(404, join(root, '404.html'));
  });
  await new Promise((done) => { server.listen(port, '127.0.0.1', done); });
  const origin = `http://localhost:${server.address().port}`;
  return { origin, enquiries, stop: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }) };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { origin } = await start({ port: Number(process.env.PORT) || 4173 });
  console.log(`Preview: ${origin}   (Ctrl+C to stop)`);
}
