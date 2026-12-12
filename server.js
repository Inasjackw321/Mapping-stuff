import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { makeFetcher } from './src/telegram.js';
import { createStore } from './src/store.js';

const ROOT = resolve(fileURLToPath(new URL('./public/', import.meta.url)));
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const CHANNEL = process.env.CHANNEL || 'shin_persian';
const HOURS = Number(process.env.HOURS) || 24 * 30;
const REFRESH_SECONDS = Math.max(30, Number(process.env.REFRESH_SECONDS) || 60);
const MIRRORS = (process.env.MIRRORS || 'https://telegram.dog,https://t.me').split(',').map((s) => s.trim()).filter(Boolean);

const CACHE_FILE = resolve(fileURLToPath(new URL(`./.cache/${CHANNEL.replace(/[^\w-]/g, '_')}.json`, import.meta.url)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const days = (h) => (h % 24 ? `${h} hours` : `${h / 24} day${h === 24 ? '' : 's'}`);

// Posts are saved to .cache/ so a restart doesn't have to read the whole
// history from Telegram again.
function fileCache(file) {
  let writing = Promise.resolve();
  return {
    load() {
      try {
        return JSON.parse(readFileSync(file, 'utf8'));
      } catch {
        return [];
      }
    },
    save(posts) {
      const body = JSON.stringify(posts);
      writing = writing
        .then(async () => {
          mkdirSync(dirname(file), { recursive: true });
          await writeFile(`${file}.tmp`, body);
          await rename(`${file}.tmp`, file);
        })
        .catch((err) => console.error(`Couldn't save posts to ${file} (${err.message}). Next start will read them from Telegram again.`));
    },
  };
}

const store = createStore({ fetchPage: makeFetcher({ channel: CHANNEL, mirrors: MIRRORS }), hours: HOURS, cache: fileCache(CACHE_FILE) });
let firstLoad = store.refresh();
setInterval(() => store.refresh(), REFRESH_SECONDS * 1000).unref?.();

// Once the latest reports are in, read back through older posts until the
// whole period is loaded, a few pages at a time.
async function fillHistory() {
  if (store.snapshot().history.complete) return;
  console.log(`Loading older reports in the background, back ${days(HOURS)}…`);
  for (;;) {
    try {
      if (await store.backfill()) {
        console.log(`All ${days(HOURS)} of reports loaded.`);
        return;
      }
    } catch (err) {
      console.error(`Couldn't read older posts (${err.message}). Trying again in a minute.`);
      await sleep(60000);
    }
  }
}
firstLoad.then(fillHistory);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.geojson': 'application/geo+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function send(res, status, body, type = 'text/plain; charset=utf-8', extra = {}) {
  res.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff', ...extra });
  res.end(body);
}

async function serveStatic(res, pathname) {
  const rel = normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, '');
  const file = resolve(join(ROOT, rel || 'index.html'));
  if (!file.startsWith(ROOT)) return send(res, 403, 'Forbidden');
  try {
    const data = await readFile(file);
    send(res, 200, data, TYPES[extname(file)] || 'application/octet-stream', { 'cache-control': 'no-cache' });
  } catch {
    send(res, 404, 'Not found');
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');

  if (url.pathname === '/api/events') {
    if (firstLoad) {
      await firstLoad;
      firstLoad = null;
    }
    const snap = store.snapshot();
    const body = JSON.stringify({
      channel: CHANNEL,
      channelUrl: `${MIRRORS[0]}/${CHANNEL}`,
      windowHours: HOURS,
      refreshSeconds: REFRESH_SECONDS,
      generatedAt: new Date().toISOString(),
      ...snap,
    });
    const headers = { 'cache-control': 'no-store', vary: 'accept-encoding' };
    if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      return send(res, 200, gzipSync(body), 'application/json; charset=utf-8', { ...headers, 'content-encoding': 'gzip' });
    }
    return send(res, 200, body, 'application/json; charset=utf-8', headers);
  }
  return serveStatic(res, url.pathname === '/' ? '/index.html' : url.pathname);
});

server.on('error', (err) => {
  if (err.code !== 'EADDRINUSE') throw err;
  console.error(`Port ${PORT} is already in use, so this copy of the map can't start.`);
  console.error('The map (maybe an older copy) is probably already running in another window.');
  console.error('Close that window or press Ctrl+C in it, then run npm start again.');
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`Iran reports map: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(`Reading t.me/${CHANNEL} via ${MIRRORS.join(', ')} every ${REFRESH_SECONDS}s, keeping ${days(HOURS)}.`);
});
