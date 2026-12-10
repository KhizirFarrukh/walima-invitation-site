// Tiny static server for development and tests.
//   node tools/serve.mjs [--port 4173] [--lan]
// Serves site/ with correct MIME types (text/calendar for .ics), no caching, the production
// response headers from vercel.json (so tests run under the real Content-Security-Policy),
// and a dev-only endpoint /__test/reminders.ics?minutes=62 for real-phone reminder tests.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildIcs } from './lib/ics.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const args = process.argv.slice(2);
const lan = args.includes('--lan');
const portArg = args.indexOf('--port');
const port = Number(portArg >= 0 ? args[portArg + 1] : process.env.PORT || 4173);
const host = lan ? '0.0.0.0' : '127.0.0.1';

// Production headers (vercel.json). Only the simple sources used there are supported,
// read as regular expressions: "/(.*)" and "/(.*)\\.ics".
const VERCEL = JSON.parse(readFileSync(path.join(ROOT, '..', 'vercel.json'), 'utf8'));
function productionHeaders(pathname) {
  const out = {};
  for (const rule of VERCEL.headers || []) {
    if (new RegExp(`^${rule.source}$`).test(pathname)) for (const h of rule.headers) out[h.key] = h.value;
  }
  return out;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.ics': 'text/calendar; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
};

function testIcs(minutes) {
  const start = new Date(Date.now() + minutes * 60_000);
  start.setSeconds(0, 0);
  return buildIcs({
    uid: `reminder-test-${start.getTime()}@walima-invitation`,
    start: start.toISOString(),
    stamp: new Date().toISOString(),
    summary: 'Reminder test (delete me)',
    description: 'Test event to check that 1-hour and at-start reminders fire on this phone.',
    location: 'Test',
    reminders: ['-P1D', '-PT1H', 'PT0S'],
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname === '/__test/reminders.ics') {
      const minutes = Math.max(2, Math.min(24 * 60, Number(url.searchParams.get('minutes') || 62)));
      res.writeHead(200, {
        'Content-Type': MIME['.ics'],
        'Content-Disposition': 'inline; filename="reminder-test.ics"',
        'Cache-Control': 'no-store',
      });
      res.end(testIcs(minutes));
      return;
    }
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(ROOT, '.' + rel);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end('Forbidden'); return; }
    let s = await stat(file).catch(() => null);
    let target = file;
    if (s?.isDirectory()) { target = path.join(file, 'index.html'); s = await stat(target).catch(() => null); }
    if (!s && !path.extname(target)) { target = `${target}.html`; s = await stat(target).catch(() => null); }
    if (!s) { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
    const body = await readFile(target);
    const type = MIME[path.extname(target).toLowerCase()] || 'application/octet-stream';
    const headers = { ...productionHeaders(url.pathname), 'Content-Type': type, 'Cache-Control': 'no-store' };
    if (type.startsWith('text/calendar')) headers['Content-Disposition'] = `inline; filename="${path.basename(target)}"`;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain' }).end(String(err));
  }
});

server.listen(port, host, () => {
  console.log(`Serving site/ at http://localhost:${port}/`);
  if (lan) {
    for (const list of Object.values(os.networkInterfaces())) {
      for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  on your network: http://${a.address}:${port}/`);
    }
  }
});
